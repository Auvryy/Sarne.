import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PORT = 4399;
const BASE = `http://127.0.0.1:${PORT}`;
const TEST_USER = 'sarne-qa';
const TEST_PASS = 'Sup3rS3cur3!TestPass#2026';

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63f8cfc0f01f00050001ff89993d1d0000000049454e44ae426082',
  'hex'
);

function createScryptHash(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 })
    .toString('hex');
  return `scrypt$${salt}$${hash}`;
}

async function waitForServer(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // Wait for boot
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server did not become ready in time.');
}

async function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sarne-sec-test-'));
  const sessionSecret = crypto.randomBytes(32).toString('hex');
  const passwordHash = createScryptHash(TEST_PASS);

  const server = spawn(process.execPath, ['./dist/server/entry.mjs'], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(PORT),
      NODE_ENV: 'development',
      TRUST_PROXY: 'true',
      DATA_DIR: tmpDir,
      ADMIN_USERNAME: TEST_USER,
      ADMIN_PASSWORD_HASH: passwordHash,
      SESSION_SECRET: sessionSecret,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderrBuf = '';
  server.stderr.on('data', (chunk) => {
    stderrBuf += String(chunk);
  });

  try {
    await waitForServer(`${BASE}/`);

    // 1. Security headers check on public & login pages
    const homeRes = await fetch(`${BASE}/`);
    assert.equal(homeRes.status, 200, 'Home should return 200');
    assert.ok(homeRes.headers.get('content-security-policy'), 'Missing CSP header');
    assert.equal(homeRes.headers.get('x-content-type-options'), 'nosniff', 'Missing nosniff');
    assert.equal(homeRes.headers.get('x-frame-options'), 'DENY', 'Missing X-Frame-Options DENY');
    assert.ok(homeRes.headers.get('referrer-policy'), 'Missing Referrer-Policy');
    assert.ok(homeRes.headers.get('permissions-policy'), 'Missing Permissions-Policy');
    console.log('✓ 1. Security headers present on public pages');

    // 2. Unauthenticated protection
    const adminRedirect = await fetch(`${BASE}/admin`, { redirect: 'manual' });
    assert.equal(adminRedirect.status, 302, 'Unauthenticated /admin must redirect');
    assert.ok(
      (adminRedirect.headers.get('location') || '').startsWith('/admin/login'),
      'Redirect target should be /admin/login'
    );
    const adminApiUnauth = await fetch(`${BASE}/api/admin/stories`);
    assert.equal(adminApiUnauth.status, 401, 'Unauthenticated /api/admin/stories must return 401');
    console.log('✓ 2. Unauthenticated /admin and /api/admin/* properly blocked');

    // 3. Brute-force rate limiter (5 bad logins -> 6th returns 429)
    for (let i = 1; i <= 5; i += 1) {
      const bad = await fetch(`${BASE}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: BASE,
          'X-Forwarded-For': '203.0.113.10',
        },
        body: JSON.stringify({ username: TEST_USER, password: 'wrong-password' }),
      });
      if (i < 5) {
        assert.equal(bad.status, 401, `Attempt ${i} should return 401`);
      } else {
        assert.equal(bad.status, 429, '5th failed login should trigger rate limit 429');
        assert.ok(bad.headers.get('retry-after'), '429 must include Retry-After header');
      }
    }
    const blocked = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        'X-Forwarded-For': '203.0.113.10',
      },
      body: JSON.stringify({ username: TEST_USER, password: TEST_PASS }),
    });
    assert.equal(blocked.status, 429, 'Blocked IP must stay 429 even with correct password');
    console.log('✓ 3. Brute-force login rate limiter triggers 429 with Retry-After');

    // 4. Valid login from fresh IP sets HttpOnly + SameSite=Lax session cookie
    const loginRes = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        'X-Forwarded-For': '203.0.113.20',
      },
      body: JSON.stringify({ username: TEST_USER, password: TEST_PASS }),
    });
    assert.equal(loginRes.status, 200, 'Valid login must return 200');
    const setCookie = loginRes.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('HttpOnly'), 'Session cookie must be HttpOnly');
    assert.ok(setCookie.includes('SameSite=Lax'), 'Session cookie must be SameSite=Lax');
    const cookiePair = setCookie.split(';')[0];
    const { csrfToken } = await loginRes.json();
    assert.ok(csrfToken && csrfToken.length >= 32, 'Login must return CSRF token');
    console.log('✓ 4. Valid login sets HttpOnly SameSite=Lax cookie and CSRF token');

    // 5. CSRF & Origin enforcement
    const noCsrf = await fetch(`${BASE}/api/admin/stories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        Cookie: cookiePair,
      },
      body: JSON.stringify({ title: 'Should fail' }),
    });
    assert.equal(noCsrf.status, 403, 'Mutation without CSRF token must return 403');

    const badOrigin = await fetch(`${BASE}/api/admin/stories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ title: 'Should fail' }),
    });
    assert.equal(badOrigin.status, 403, 'Cross-origin mutation must return 403');
    console.log('✓ 5. CSRF token and Origin checks reject forged mutations with 403');

    // 6. Draft isolation & XSS sanitization
    const draftPayload = {
      title: 'Security XSS Verification',
      topic: 'Design',
      status: 'draft',
      publishedAt: '2026-10-15',
      excerpt: 'Testing draft isolation and XSS filtering.',
      bodyMarkdown: 'Hello clean world <script>alert(1)</script><img src="x" onerror="alert(2)">',
      coverImage: '/images/projects/formue-workbench.png',
      coverAlt: 'Formue workbench screenshot',
      featured: false,
      postcard: {
        location: 'Laguna, Philippines',
        stampLabel: 'TEST',
        stampPalette: 'alpine',
        greeting: 'Hey there,',
        note: 'Safe note.',
        signature: '— Andy',
      },
    };

    const createRes = await fetch(`${BASE}/api/admin/stories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify(draftPayload),
    });
    assert.equal(createRes.status, 201, 'Create draft must return 201');
    const { story: created } = await createRes.json();

    const unauthDraft = await fetch(`${BASE}/stories/${created.slug}`);
    assert.equal(unauthDraft.status, 404, 'Draft must be 404 to unauthenticated visitors');

    // Publish story
    const pubRes = await fetch(`${BASE}/api/admin/stories/${created.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ ...draftPayload, status: 'published' }),
    });
    assert.equal(pubRes.status, 200, 'Publishing story must return 200');

    const liveHtml = await (await fetch(`${BASE}/stories/${created.slug}`)).text();
    assert.ok(liveHtml.includes('Hello clean world'), 'Published story text must render');
    assert.ok(!liveHtml.includes('<script>alert(1)</script>'), 'Script tag must be stripped');
    assert.ok(!liveHtml.includes('onerror='), 'Inline event handler must be stripped');
    console.log('✓ 6. Draft isolation (404) and XSS HTML sanitization verified');

    // 7. Magic-byte upload validation + path traversal check
    const fakeForm = new FormData();
    fakeForm.append(
      'file',
      new Blob(['<svg><script>alert(1)</script></svg>'], { type: 'image/png' }),
      'evil.png'
    );
    const badUpload = await fetch(`${BASE}/api/admin/upload`, {
      method: 'POST',
      headers: {
        Origin: BASE,
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
      body: fakeForm,
    });
    assert.equal(badUpload.status, 415, 'Fake PNG containing SVG must be rejected with 415');

    const realForm = new FormData();
    realForm.append('file', new Blob([TINY_PNG], { type: 'image/png' }), 'tiny.png');
    const goodUpload = await fetch(`${BASE}/api/admin/upload`, {
      method: 'POST',
      headers: {
        Origin: BASE,
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
      body: realForm,
    });
    assert.equal(goodUpload.status, 201, 'Real PNG upload must return 201');
    const { media } = await goodUpload.json();

    const servedImg = await fetch(`${BASE}${media.url}`);
    assert.equal(servedImg.status, 200, 'Uploaded PNG should serve cleanly');
    assert.equal(servedImg.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(servedImg.headers.get('content-security-policy'), "default-src 'none'; sandbox");

    const traversal = await fetch(`${BASE}/uploads/..%2F..%2F.env`);
    assert.ok(traversal.status === 400 || traversal.status === 404, 'Path traversal must be rejected');
    console.log('✓ 7. Magic-byte upload validation, safe serving, and traversal defense verified');

    // 9. Full-text public search returns published body matches & never leaks drafts
    const secretDraftPayload = {
      ...draftPayload,
      title: 'Hidden Draft Verification',
      status: 'draft',
      bodyMarkdown: 'Top secret draft phrase zxqv_draft_only_991.',
    };
    const secretDraftRes = await fetch(`${BASE}/api/admin/stories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify(secretDraftPayload),
    });
    assert.equal(secretDraftRes.status, 201, 'Secret draft creation must succeed');

    const bodySearch = await (await fetch(`${BASE}/api/search?q=Bubblewrap`)).json();
    assert.ok(
      Array.isArray(bodySearch.results) && bodySearch.results.length >= 1,
      'Full-text search must match essay body words'
    );
    assert.ok(
      bodySearch.results.some((r) => typeof r.snippet === 'string' && r.snippet.length > 0),
      'Full-text body search must return snippet'
    );

    const draftSearch = await (await fetch(`${BASE}/api/search?q=zxqv_draft_only_991`)).json();
    assert.equal(draftSearch.results.length, 0, 'Public search must NEVER leak draft stories');
    console.log('✓ 9. Full-text search matches published body text and hides drafts');

    // 10. Backdating date + time persists cleanly
    const backdateRes = await fetch(`${BASE}/api/admin/stories/${created.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ ...draftPayload, status: 'published', publishedAt: '2024-05-10T08:15' }),
    });
    assert.equal(backdateRes.status, 200, 'Backdated story update must succeed');
    const backdated = (await backdateRes.json()).story;
    assert.equal(backdated.publishedAt, '2024-05-10T08:15', 'Exact date and time must persist');
    console.log('✓ 10. Backdating exact date and time verified');

    // 11. GIF & MP4 magic-byte uploads, HTTP Range streaming, and safe Markdown video rendering
    const TINY_GIF = Buffer.from(
      '47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b',
      'hex'
    );
    const gifForm = new FormData();
    gifForm.append('file', new Blob([TINY_GIF], { type: 'image/gif' }), 'anim.gif');
    const gifRes = await fetch(`${BASE}/api/admin/upload`, {
      method: 'POST',
      headers: { Origin: BASE, Cookie: cookiePair, 'X-CSRF-Token': csrfToken },
      body: gifForm,
    });
    assert.equal(gifRes.status, 201, 'Real GIF upload must return 201');
    const gifMedia = (await gifRes.json()).media;
    assert.equal(gifMedia.kind, 'gif', 'GIF must be tagged kind=gif');

    const TINY_MP4 = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from('ftypisom', 'ascii'),
      Buffer.from([0x00, 0x00, 0x02, 0x00]),
      Buffer.from('isomiso2mp41', 'ascii'),
      Buffer.alloc(16, 0x00),
    ]);
    const mp4Form = new FormData();
    mp4Form.append('file', new Blob([TINY_MP4], { type: 'video/mp4' }), 'demo.mp4');
    const mp4Res = await fetch(`${BASE}/api/admin/upload`, {
      method: 'POST',
      headers: { Origin: BASE, Cookie: cookiePair, 'X-CSRF-Token': csrfToken },
      body: mp4Form,
    });
    assert.equal(mp4Res.status, 201, 'Real MP4 upload must return 201');
    const mp4Media = (await mp4Res.json()).media;
    assert.equal(mp4Media.kind, 'video', 'MP4 must be tagged kind=video');

    const rangeRes = await fetch(`${BASE}${mp4Media.url}`, {
      headers: { Range: 'bytes=0-15' },
    });
    assert.equal(rangeRes.status, 206, 'MP4 Range request must return 206 Partial Content');
    assert.equal(rangeRes.headers.get('accept-ranges'), 'bytes');
    assert.ok((rangeRes.headers.get('content-range') || '').startsWith('bytes 0-15/'));
    assert.equal(rangeRes.headers.get('x-content-type-options'), 'nosniff');

    const fakeMp4Form = new FormData();
    fakeMp4Form.append(
      'file',
      new Blob(['<script>alert(1)</script>'], { type: 'video/mp4' }),
      'evil.mp4'
    );
    const badMp4 = await fetch(`${BASE}/api/admin/upload`, {
      method: 'POST',
      headers: { Origin: BASE, Cookie: cookiePair, 'X-CSRF-Token': csrfToken },
      body: fakeMp4Form,
    });
    assert.equal(badMp4.status, 415, 'Fake MP4 containing script must be rejected with 415');

    const videoPreviewRes = await fetch(`${BASE}/api/admin/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        markdown: `![Clip](${mp4Media.url})\n\n<video src="${mp4Media.url}" onerror="alert(9)"></video>`,
      }),
    });
    assert.equal(videoPreviewRes.status, 200, 'Video preview must succeed');
    const videoPreviewHtml = (await videoPreviewRes.json()).html;
    assert.ok(videoPreviewHtml.includes('<video') && videoPreviewHtml.includes('controls'), 'Video must render with controls');
    assert.ok(!videoPreviewHtml.includes('onerror='), 'Video onerror must be stripped');
    console.log('✓ 11. GIF/MP4 uploads, HTTP Range 206 streaming, and safe video rendering verified');

    // 8. Logout revokes session server-side
    const logoutRes = await fetch(`${BASE}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Origin: BASE,
        Cookie: cookiePair,
        'X-CSRF-Token': csrfToken,
      },
    });
    assert.equal(logoutRes.status, 200, 'Logout must return 200');

    const afterLogout = await fetch(`${BASE}/api/admin/stories`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(afterLogout.status, 401, 'Revoked session cookie must return 401');
    console.log('✓ 8. Logout revokes session server-side');

    console.log('\nAll 11 security, media, search, and backdating checks PASSED.');
  } finally {
    server.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (stderrBuf.trim()) {
      // Only print non-empty stderr for debugging if needed
    }
  }
}

run().catch((err) => {
  console.error('\nSECURITY TEST FAILED:', err);
  process.exit(1);
});
