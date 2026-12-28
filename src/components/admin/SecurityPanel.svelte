<script lang="ts">
  import type { AuditLogEntry } from '../../lib/server/security';
  import { adminFetch, formatApiError, formatShortDate, safeJson } from '../../lib/adminClient';

  interface SessionSummary {
    id: string;
    username: string;
    ip: string;
    userAgent: string;
    createdAt: string;
    lastSeenAt: string;
    expiresAt: string;
    current: boolean;
  }

  interface Props {
    initialSessions: SessionSummary[];
    initialLogs: AuditLogEntry[];
    productionMode: boolean;
    trustProxyEnabled: boolean;
  }

  let { initialSessions, initialLogs, productionMode, trustProxyEnabled }: Props = $props();

  let sessions = $state<SessionSummary[]>(initialSessions);
  let logs = $state<AuditLogEntry[]>(initialLogs);
  let revoking = $state(false);
  let message = $state('');
  let error = $state('');

  const protections = [
    { label: 'Password hashing', detail: 'Salted scrypt (N=16384, r=8, p=1) + timingSafeEqual' },
    { label: 'Session cookies', detail: 'HMAC-signed, SHA-256 indexed in SQLite, HttpOnly, SameSite=Lax' },
    { label: 'CSRF & Origin guard', detail: 'Per-session X-CSRF-Token + strict same-origin verification' },
    { label: 'Brute-force limiter', detail: '5 failed attempts / 15 min per IP + global cap → 429 + Retry-After' },
    { label: 'Upload validation', detail: 'Magic-byte sniffing (JPEG/PNG/WebP/GIF/AVIF 10 MB, MP4/WebM 50 MB, SVG blocked)' },
    { label: 'XSS & headers', detail: 'sanitize-html Markdown pipeline, CSP, nosniff, DENY framing' },
  ];

  function summarizeUserAgent(ua: string): string {
    if (!ua) return 'Unknown device';
    let browser = 'Browser';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
    else if (/Firefox\//i.test(ua)) browser = 'Firefox';
    else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
    else if (/Chromium\//i.test(ua)) browser = 'Chromium';
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
    else if (/curl\//i.test(ua)) browser = 'curl';

    let os = '';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/Mobile/i.test(ua)) os = 'Mobile';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    return os ? `${browser} · ${os}` : browser;
  }

  async function refresh() {
    try {
      const res = await adminFetch('/api/admin/security');
      const data = await safeJson<{ sessions: SessionSummary[]; auditLogs: AuditLogEntry[] }>(res);
      if (!res.ok) {
        error = formatApiError(res, 'Could not refresh security status', data);
        return;
      }
      if (Array.isArray(data.sessions)) sessions = data.sessions;
      if (Array.isArray(data.auditLogs)) logs = data.auditLogs;
    } catch {
      error = 'Network error while refreshing security status.';
    }
  }

  async function revokeOthers() {
    revoking = true;
    message = '';
    error = '';
    try {
      const res = await adminFetch('/api/admin/security/revoke-others', {
        method: 'POST',
      });
      const data = await safeJson<{ revokedCount: number }>(res);
      if (!res.ok) {
        error = formatApiError(res, 'Could not revoke sessions', data);
        return;
      }
      message = `Revoked ${data.revokedCount ?? 0} other active session(s).`;
      await refresh();
    } catch {
      error = 'Network error while revoking sessions.';
    } finally {
      revoking = false;
    }
  }
</script>

<div class="max-w-[1080px] mx-auto px-4 sm:px-8 py-6 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-8 sm:space-y-10">
  <div class="pb-6 sm:pb-7 border-b border-[#E7E5E4] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
    <div>
      <p class="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#68686E]">Protection</p>
      <h1 class="mt-2 font-serif text-[34px] sm:text-[46px] font-normal leading-none tracking-[-0.025em] text-[#18181B]">
        Security
      </h1>
    </div>

    <div class="flex flex-wrap items-center gap-2 text-[12px]">
      <span class="px-3 py-1 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#18181B]">
        Mode: <strong>{productionMode ? 'production' : 'local'}</strong>
      </span>
      <span class="px-3 py-1 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#18181B]">
        Proxy trust: <strong>{trustProxyEnabled ? 'enabled' : 'off'}</strong>
      </span>
    </div>
  </div>

  <!-- Protections matrix -->
  <section>
    <h2 class="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68686E] mb-4">
      Active Controls
    </h2>
    <div class="rounded-2xl border border-[#E7E5E4] overflow-hidden bg-[#FFFFFF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      {#each protections as item, idx}
        <div
          class={`p-4 border-[#E7E5E4] ${
            idx < protections.length - 1 ? 'border-b' : ''
          } ${
            idx >= protections.length - 2 ? 'sm:border-b-0' : 'sm:border-b'
          } ${
            idx % 2 === 0 ? 'sm:border-r' : 'sm:border-r-0'
          } ${
            idx >= protections.length - 3 ? 'lg:border-b-0' : 'lg:border-b'
          } ${
            idx % 3 !== 2 ? 'lg:border-r' : 'lg:border-r-0'
          }`}
        >
          <p class="text-[13px] font-semibold text-[#18181B]">{item.label}</p>
          <p class="text-[12px] text-[#68686E] mt-1 leading-relaxed">{item.detail}</p>
        </div>
      {/each}
    </div>
  </section>

  <!-- Active sessions -->
  <section>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <h2 class="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">
        Active Sessions ({sessions.length})
      </h2>
      {#if sessions.length > 1}
        <button
          type="button"
          disabled={revoking}
          onclick={revokeOthers}
          class="h-10 sm:h-8 px-4 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] sm:text-[12px] font-medium text-[#18181B] hover:border-[#C5543E] hover:text-[#C5543E] transition-colors cursor-pointer"
        >
          {revoking ? 'Revoking...' : 'Revoke all other sessions'}
        </button>
      {/if}
    </div>

    {#if error}
      <div role="alert" class="mb-4 rounded-xl border border-[#C5543E]/35 bg-[#C5543E]/6 px-4 py-2 text-[13px] text-[#8F3524]">
        {error}
      </div>
    {/if}
    {#if message}
      <div class="mb-4 rounded-xl bg-[#18181B] text-[#FDFDFC] px-4 py-2 text-[13px] w-fit">
        {message}
      </div>
    {/if}

    <!-- Mobile stacked cards -->
    <div class="md:hidden divide-y divide-[#E7E5E4] rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF]">
      {#each sessions as s (s.id)}
        <div class="p-4 space-y-1.5 text-[13px]">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-mono text-[12px] text-[#18181B]">{s.id}</span>
              {#if s.current}
                <span class="px-2 py-0.5 rounded-full bg-[#18181B] text-[#FDFDFC] text-[10px] font-medium">
                  Current
                </span>
              {/if}
            </div>
            <span class="text-[12px] text-[#68686E] tabular-nums">{formatShortDate(s.lastSeenAt)}</span>
          </div>
          <p class="text-[12px] text-[#52525B]" title={s.userAgent}>{summarizeUserAgent(s.userAgent)} · {s.ip}</p>
        </div>
      {/each}
    </div>

    <!-- Tablet / desktop table -->
    <div class="hidden md:block rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] overflow-x-auto">
      <table class="w-full text-left text-[13px]">
        <thead class="border-b border-[#E7E5E4] text-[11px] uppercase tracking-[0.08em] text-[#68686E]">
          <tr>
            <th class="px-4 py-3 font-semibold">Session</th>
            <th class="px-4 py-3 font-semibold">IP</th>
            <th class="px-4 py-3 font-semibold">Device / Agent</th>
            <th class="px-4 py-3 font-semibold">Last seen</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[#E7E5E4]">
          {#each sessions as s (s.id)}
            <tr>
              <td class="px-4 py-3 whitespace-nowrap">
                <span class="font-mono text-[12px] text-[#18181B]">{s.id}</span>
                {#if s.current}
                  <span class="ml-2 px-2 py-0.5 rounded-full bg-[#18181B] text-[#FDFDFC] text-[10px] font-medium">
                    Current
                  </span>
                {/if}
              </td>
              <td class="px-4 py-3 whitespace-nowrap text-[#52525B]">{s.ip}</td>
              <td class="px-4 py-3 max-w-[300px] truncate text-[#52525B]" title={s.userAgent}>{summarizeUserAgent(s.userAgent)}</td>
              <td class="px-4 py-3 whitespace-nowrap text-[#68686E] tabular-nums">{formatShortDate(s.lastSeenAt)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- Audit Log -->
  <section>
    <h2 class="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68686E] mb-4">
      Recent Audit Log
    </h2>

    <!-- Mobile stacked cards -->
    <div class="md:hidden divide-y divide-[#E7E5E4] rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF]">
      {#if logs.length === 0}
        <p class="px-4 py-8 text-center text-[13px] text-[#68686E]">No audit events recorded yet.</p>
      {:else}
        {#each logs as log (log.id)}
          <div class="p-4 space-y-1 text-[13px]">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-mono text-[12px] text-[#18181B] break-all">{log.event}</span>
              <span class="text-[12px] text-[#68686E] tabular-nums">{formatShortDate(log.createdAt)}</span>
            </div>
            <p class="text-[12px] text-[#52525B]">{log.actor} · {log.ip}</p>
            {#if log.detail}
              <p class="text-[12px] text-[#68686E] break-words leading-relaxed">{log.detail}</p>
            {/if}
          </div>
        {/each}
      {/if}
    </div>

    <!-- Tablet / desktop table -->
    <div class="hidden md:block rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] overflow-x-auto">
      <table class="w-full text-left text-[13px]">
        <thead class="border-b border-[#E7E5E4] text-[11px] uppercase tracking-[0.08em] text-[#68686E]">
          <tr>
            <th class="px-4 py-3 font-semibold">Time</th>
            <th class="px-4 py-3 font-semibold">Event</th>
            <th class="px-4 py-3 font-semibold">Actor</th>
            <th class="px-4 py-3 font-semibold">IP</th>
            <th class="px-4 py-3 font-semibold">Detail</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[#E7E5E4]">
          {#if logs.length === 0}
            <tr>
              <td colspan="5" class="px-4 py-8 text-center text-[#68686E]">No audit events recorded yet.</td>
            </tr>
          {:else}
            {#each logs as log (log.id)}
              <tr>
                <td class="px-4 py-2.5 whitespace-nowrap text-[#68686E] tabular-nums">{formatShortDate(log.createdAt)}</td>
                <td class="px-4 py-2.5 whitespace-nowrap font-mono text-[12px] text-[#18181B]">{log.event}</td>
                <td class="px-4 py-2.5 whitespace-nowrap text-[#52525B]">{log.actor}</td>
                <td class="px-4 py-2.5 whitespace-nowrap text-[#68686E]">{log.ip}</td>
                <td class="px-4 py-2.5 text-[#52525B]">{log.detail}</td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </section>
</div>
