// Read every out/results*.json and keep one result per (file, test, project): the newest file wins,
// so a re-run of one chunk replaces the older run instead of being counted twice.
import fs from 'node:fs';
import path from 'node:path';

export function loadResults(dir = 'out') {
  const files = fs.readdirSync(dir).filter((f) => /^results.*\.json$/.test(f))
    .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => a.t - b.t);
  const map = new Map();
  for (const { f } of files) {
    const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    (function walk(ss, file) {
      for (const s of ss || []) {
        const fl = s.file || file;
        for (const sp of s.specs || []) for (const t of sp.tests) {
          const x = t.results.at(-1);
          if (!x) continue;
          map.set(`${fl}\u0000${sp.title}\u0000${t.projectName}`, { file: fl, title: sp.title, project: t.projectName, test: t, result: x });
        }
        walk(s.suites, fl);
      }
    })(r.suites);
  }
  return [...map.values()];
}
