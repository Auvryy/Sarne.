import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto
    .scryptSync(password, salt, SCRYPT_KEYLEN, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
    })
    .toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--username' && argv[i + 1]) {
      out.username = argv[i + 1];
      i += 1;
    } else if (arg === '--password' && argv[i + 1]) {
      console.warn('Warning: --password may expose your password in shell history/process list. Prefer --password-stdin or interactive prompt.');
      out.password = argv[i + 1];
      i += 1;
    } else if (arg === '--password-stdin') {
      out.passwordStdin = true;
    } else if (arg === '--env-file' && argv[i + 1]) {
      out.envFile = argv[i + 1];
      i += 1;
    } else if (arg === '--trust-proxy') {
      out.trustProxy = 'true';
    } else if (arg === '--production') {
      out.nodeEnv = 'production';
    }
  }
  return out;
}

function ask(rl, promptText) {
  return new Promise((resolve) => rl.question(promptText, resolve));
}

function readStdinText() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => {
      resolve(data.replace(/\r?\n$/, ''));
    });
    process.stdin.resume();
  });
}

function askHidden(promptText) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question(promptText, (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }

    process.stdout.write(promptText);
    const stdin = process.stdin;
    const prevRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let buffer = '';
    let inEscape = false;
    const cleanup = () => {
      stdin.setRawMode(prevRaw);
      stdin.pause();
      stdin.removeListener('data', onData);
    };
    const onData = (chunk) => {
      const str = String(chunk);
      for (const ch of str) {
        if (inEscape) {
          if (/[A-Za-z~]/.test(ch)) inEscape = false;
          continue;
        }
        if (ch === '\u001b') {
          inEscape = true;
          continue;
        }
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          cleanup();
          process.stdout.write('\n');
          resolve(buffer);
          return;
        }
        if (ch === '\u0003') {
          cleanup();
          process.stdout.write('\n');
          process.exit(130);
        }
        if (ch === '\u007f' || ch === '\b') {
          if (buffer.length > 0) {
            buffer = buffer.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        if (ch >= ' ') {
          buffer += ch;
          process.stdout.write('*');
        }
      }
    };
    stdin.on('data', onData);
  });
}

function upsertEnv(existing, updates) {
  const lines = existing ? existing.split(/\r?\n/) : [];
  const seen = new Set();

  const updated = lines.map((line) => {
    const match = line.match(/^([A-Z0-9_]+)=/);
    if (match && Object.prototype.hasOwnProperty.call(updates, match[1])) {
      seen.add(match[1]);
      return `${match[1]}=${updates[match[1]]}`;
    }
    return line;
  });

  if (updated.length > 0 && updated[updated.length - 1] !== '') {
    updated.push('');
  }

  for (const [key, value] of Object.entries(updates)) {
    if (!seen.has(key)) {
      updated.push(`${key}=${value}`);
    }
  }

  return `${updated.join('\n').replace(/\n+$/, '')}\n`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const envPath = path.resolve(process.cwd(), args.envFile || '.env');

  let username = args.username?.trim();
  let password = args.password;

  if (!password && args.passwordStdin) {
    password = await readStdinText();
  }

  if (!username || !password) {
    console.log('\nSarne Admin Studio Setup\n------------------------');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    if (!username) {
      const entered = (await ask(rl, 'Admin username [sarne]: ')).trim();
      username = entered || 'sarne';
    }
    rl.close();

    if (!password) {
      password = await askHidden('Admin password (min 12 chars): ');
      const confirm = await askHidden('Confirm password: ');
      if (password !== confirm) {
        console.error('\nPasswords do not match. Aborted.');
        process.exit(1);
      }
    }
  }

  if (username.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    console.error('Username must be at least 3 characters (letters, numbers, ., _, -).');
    process.exit(1);
  }

  if (password.length < 12) {
    console.error('Password must be at least 12 characters long.');
    process.exit(1);
  }

  const passwordHash = hashPassword(password);
  const sessionSecret = crypto.randomBytes(32).toString('hex');

  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const updates = {
    ADMIN_USERNAME: username,
    ADMIN_PASSWORD_HASH: `'${passwordHash}'`,
    SESSION_SECRET: sessionSecret,
  };

  const hasActiveKey = (key) => new RegExp(`^[ \\t]*${key}=`, 'm').test(existing);
  if (!hasActiveKey('HOST')) updates.HOST = '127.0.0.1';
  if (!hasActiveKey('PORT')) updates.PORT = '4321';
  if (args.nodeEnv) updates.NODE_ENV = args.nodeEnv;
  else if (!hasActiveKey('NODE_ENV')) updates.NODE_ENV = 'development';
  if (args.trustProxy) updates.TRUST_PROXY = args.trustProxy;
  else if (!hasActiveKey('TRUST_PROXY')) updates.TRUST_PROXY = 'false';
  if (!hasActiveKey('DATA_DIR')) updates.DATA_DIR = './data';

  fs.mkdirSync(path.dirname(envPath), { recursive: true });
  const tmpPath = `${envPath}.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`;
  fs.writeFileSync(tmpPath, upsertEnv(existing, updates), { mode: 0o600 });
  fs.chmodSync(tmpPath, 0o600);
  fs.renameSync(tmpPath, envPath);

  console.log(`\n✓ Saved hardened credentials to ${path.basename(envPath)} (mode 0600).`);
  console.log(`  Admin username: ${username}`);
  console.log('  Password hash:  scrypt (salted, 64-byte key)');
  console.log('  Session secret: 256-bit random HMAC key\n');
  console.log('Keep .env private (it is gitignored). Start the app and visit /admin/login.');
}

main().catch((err) => {
  console.error('Setup failed:', err);
  process.exit(1);
});
