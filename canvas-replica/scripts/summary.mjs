// Print a pass/fail table per file × project from out/results*.json (for hand-off comments).
import fs from 'node:fs';
const rows = [];
for (const f of fs.readdirSync('out').filter((f) => /^results.*\.json$/.test(f))) {
  const r = JSON.parse(fs.readFileSync('out/' + f, 'utf8'));
  (function walk(ss, file) { for (const s of ss || []) { for (const sp of s.specs || []) for (const t of sp.tests) { const x = t.results.at(-1) || {}; rows.push({ file: s.file || file, title: sp.title, p: t.projectName, st: x.status, err: (x.error?.message || '').replace(/\x1b\[[0-9;]*m/g, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 2).join(' / ') }); } walk(s.suites, s.file || file); } })(r.suites);
}
const key = (r) => r.file + ' ' + r.p;
const agg = {};
for (const r of rows) { const k = key(r); agg[k] ||= { pass: 0, fail: 0, skip: 0 }; agg[k][r.st === 'passed' ? 'pass' : r.st === 'skipped' ? 'skip' : 'fail']++; }
console.log(JSON.stringify(agg, null, 1));
if (process.argv[2] === 'fails') for (const r of rows.filter((r) => r.st !== 'passed' && r.st !== 'skipped').sort((a, b) => (a.file + a.title).localeCompare(b.file + b.title))) console.log(`${r.p}\t${r.title}\t${r.err.slice(0, 200)}`);
