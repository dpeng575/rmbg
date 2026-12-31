// One command: DRAFT_URL='<preview link>/combine-images' npm run check [-- <playwright args>]
// Runs every test, then writes out/report.html (pass/fail + pimg|draft side-by-side images).
import { spawnSync } from 'node:child_process';

if (!process.env.DRAFT_URL) {
  console.error('DRAFT_URL is required, e.g.\n  DRAFT_URL="https://gefeisites.dpeng575.workers.dev/_preview/<token>/combine-images" npm run check');
  process.exit(2);
}
const r = spawnSync('npx', ['playwright', 'test', ...process.argv.slice(2)], { stdio: 'inherit', env: process.env });
spawnSync('node', ['scripts/build-report.mjs'], { stdio: 'inherit', env: process.env });
spawnSync('node', ['scripts/bundle-report.mjs'], { stdio: 'inherit', env: process.env });
process.exit(r.status ?? 1);
