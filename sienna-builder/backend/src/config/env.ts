import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { cleanEnv, port, str } from 'envalid';

// Load .env relative to this source file (be/src/config -> be/.env), NOT
// process.cwd(), so the app boots the same way regardless of its launch
// directory. This MUST run here (before cleanEnv) and not in server.ts: esbuild
// hoists `import { env }` above top-level code, so a loader placed in server.ts
// would run AFTER cleanEnv had already locked env vars to their defaults. A
// warning is emitted when .env is absent so a misconfigured launch is obvious
// instead of silent.
const envPath = resolve(__dirname, '../../.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf-8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    // Strip a single pair of matching surrounding quotes (e.g. CORS_ORIGIN="..."),
    // otherwise the literal quotes are kept and break equality comparisons.
    if (
      val.length >= 2 &&
      ((val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'")))
    ) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) process.env[key] = val;
  }
} else {
  // console (not Pino) on purpose: the logger module isn't configured yet, and
  // host-provided env vars are honored either way.
  console.warn(
    `[config] No .env found at ${envPath}; relying on host environment variables.`
  );
}

export const env = cleanEnv(process.env, {
  PORT: port({ default: 3001 }),
  MONGODB_URI: str({ default: 'mongodb://localhost:27017/sienna-builder' }),
  LOG_LEVEL: str({ default: 'info' }),
  CORS_ORIGIN: str({ default: 'http://localhost:5173' }),
  NODE_ENV: str({
    choices: ['development', 'production', 'test'],
    default: 'development',
  }),
});
