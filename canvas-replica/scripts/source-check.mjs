// Re-fetch the pimg / imglarger source files recorded in spec/*.md and report hash changes,
// plus any bundle the live page now loads that the spec does not record (pimg renames bundles on every build).
import fs from 'node:fs';
import crypto from 'node:crypto';

const UA = { headers: { 'user-agent': 'Mozilla/5.0' } };
const files = fs.readdirSync('spec').filter((f) => f.endsWith('.md')).map((f) => fs.readFileSync('spec/' + f, 'utf8')).join('\n');
const rows = [...files.matchAll(/`(https:\/\/[^`\s]+\.(?:js|css))`[^\n|]*\|\s*`([0-9a-f]{64})`/g)];
const seen = new Map(rows.map((m) => [m[1], m[2]]));
let changed = 0;

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try { return await fetch(url, UA); } catch (e) { if (i === 2) return { ok: false, status: 'UNREACHABLE ' + (e.cause?.code || e.message) }; await new Promise((r) => setTimeout(r, 2000)); }
  }
}

for (const [url, want] of seen) {
  const res = await get(url);
  if (!res.ok) { console.log(`MISSING ${res.status} ${url}  (the site probably shipped a new build — re-capture)`); changed++; continue; }
  const got = crypto.createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex');
  if (got !== want) { console.log(`CHANGED ${url}\n  spec ${want}\n  now  ${got}`); changed++; }
  else console.log(`same    ${url}`);
}

const home = await get('https://pimg.app/');
const html = home.ok ? await home.text() : '';
if (!home.ok) { console.log(`MISSING ${home.status} https://pimg.app/ (could not check for new bundles)`); changed++; }
for (const m of new Set(html.match(/\/tc8i\/[\w.-]+\.(?:js|css)/g) || [])) {
  const url = 'https://pimg.app' + m;
  if (!seen.has(url)) { console.log(`NEW     ${url}  (loaded by pimg.app but not in the spec)`); changed++; }
}
process.exit(changed ? 1 : 0);
