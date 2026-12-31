// out/results*.json → markdown failure list grouped by test (projects that failed + first error line).
// Usage: node scripts/baseline-md.mjs "<title>" > baseline/<date>-<target>.md
import { loadResults } from '../lib/results.mjs';
const P = ['desktop-1440-dpr2', 'phone-390-dpr2', 'phone-390-dpr3', 'landscape-844-dpr2'];
const short = { 'desktop-1440-dpr2': 'D', 'phone-390-dpr2': 'P2', 'phone-390-dpr3': 'P3', 'landscape-844-dpr2': 'L' };
const tests = new Map(); let pass = 0, fail = 0, skip = 0;
for (const { file, title, project, result: x } of loadResults('out')) {
  const st = x.status;
  if (st === 'passed') pass++; else if (st === 'skipped') skip++; else fail++;
  const k = file + '\u0000' + title;
  if (!tests.has(k)) tests.set(k, { file: file.replace('.spec.mjs', ''), title, res: {} });
  const err = (x.error?.message || '').replace(/\x1b\[[0-9;]*m/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  let why = err[0] || '';
  if (/^Error: expect\(/.test(why) || /^expect\(/.test(why)) why = err.slice(0, 4).join(' ');
  if (/timeout/i.test(why)) why = 'timed out (inconclusive)';
  tests.get(k).res[project] = { st, why: why.replace(/^Error:\s*/, '').replace(/\|/g, '/').slice(0, 170) };
}
const out = [];
out.push(`# ${process.argv[2] || 'Baseline'}`, '', `${pass} passed · ${fail} failed · ${skip} skipped (test × project runs). Projects: D = desktop 1440 DPR2, P2 / P3 = phone 390 DPR2 / DPR3, L = landscape 844 DPR2.`, '');
for (const file of ['board', 'text', 'crop', 'menu', 'dock', 'panel', 'merge', 'ai', 'popup', 'dialogs', 'canvas', 'console']) {
  const rows = [...tests.values()].filter((t) => t.file === file && P.some((p) => t.res[p] && !['passed', 'skipped'].includes(t.res[p].st)));
  const all = [...tests.values()].filter((t) => t.file === file);
  out.push(`## ${file} — ${rows.length} of ${all.length} tests fail somewhere`, '', '| Test | Fails on | Reason (first failing project) |', '|---|---|---|');
  for (const t of rows.sort((a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }))) {
    const bad = P.filter((p) => t.res[p] && !['passed', 'skipped'].includes(t.res[p].st));
    out.push(`| ${t.title.replace(/\|/g, '/')} | ${bad.map((p) => short[p]).join(' ')} | ${t.res[bad[0]].why} |`);
  }
  out.push('');
}
console.log(out.join('\n'));
