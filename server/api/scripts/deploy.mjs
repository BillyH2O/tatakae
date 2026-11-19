// Deploys the `sync` Neon Function with its secrets read from the repo's `.env.local` (or a file
// passed as the first argument). Only keys with a value are sent; keys left out keep their live value.
// Values are never printed.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const apiDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = resolve(process.argv[2] ?? resolve(apiDir, '../../.env.local'));
if (!existsSync(envFile)) {
  console.error(`Env file not found: ${envFile}`);
  process.exit(1);
}
process.loadEnvFile(envFile);

const PROJECT_ID = 'lucky-flower-26272107';
const BRANCH_ID = 'br-broad-dawn-b538ye1u';
const KEYS = [
  'ADMIN_EMAILS',
  'ADMIN_USER_IDS',
  'LEGAL_CONTACT_EMAIL',
  'LEGAL_PUBLISHER_ADDRESS',
  'LEGAL_PUBLISHER_NAME',
  'RESEND_API_KEY',
  'SUPPORT_EMAIL',
  'SUPPORT_FROM_EMAIL',
];

const sent = KEYS.filter((k) => process.env[k]?.trim());
const args = ['functions', 'deploy', 'sync', '--project-id', PROJECT_ID, '--branch', BRANCH_ID, '--src', 'src/index.ts'];
for (const k of sent) args.push('--env', `${k}=${process.env[k].trim()}`);

console.log(`Deploying sync from ${envFile}`);
console.log(`Env sent: ${sent.join(', ') || '(none)'}`);
console.log(`Env kept as is: ${KEYS.filter((k) => !sent.includes(k)).join(', ') || '(none)'}`);

// Run the CLI's JS entry with node (no shell), so values with spaces or `<>` pass through intact.
const npmGlobal = spawnSync('npm', ['root', '-g'], { encoding: 'utf8', shell: process.platform === 'win32' });
const cli = resolve(npmGlobal.stdout.trim(), 'neon/dist/cli.js');
if (!existsSync(cli)) {
  console.error(`Neon CLI not found at ${cli}. Install it with: npm i -g neon`);
  process.exit(1);
}
const res = spawnSync(process.execPath, [cli, ...args], { cwd: apiDir, stdio: 'inherit' });
process.exit(res.status ?? 1);
