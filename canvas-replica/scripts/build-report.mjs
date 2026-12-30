// out/results.json (Playwright JSON reporter) → out/report.html
import fs from 'node:fs';
import path from 'node:path';
import { IGNORED } from '../lib/console.mjs';

const OUT = path.resolve('out');
// every out/results*.json (one per run; chunked runs write results-<chunk>.json)
const results = fs.readdirSync(OUT).filter((f) => /^results.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const strip = (s) => String(s ?? '').replace(/\x1b\[[0-9;]*m/g, '');

const rows = [];
(function walk(suites, file) {
  for (const s of suites || []) {
    const f = s.file || file;
    for (const spec of s.specs || []) for (const t of spec.tests || []) {
      const r = t.results[t.results.length - 1] || {};
      rows.push({
        file: f, title: spec.title, project: t.projectName,
        status: r.status === 'passed' ? 'pass' : r.status === 'skipped' ? 'skip' : 'fail',
        error: strip(r.error?.message || '').split('\n').slice(0, 8).join('\n'),
        console: [...(t.annotations || []), ...(r.annotations || [])].filter((a) => a.type === 'console-errors').map((a) => a.description).join('\n'),
        skip: (t.annotations || []).filter((a) => a.type === 'skip').map((a) => a.description).join('; '),
        images: (r.attachments || []).filter((a) => a.contentType === 'image/png' && a.path).map((a) => ({ name: a.name, rel: path.relative(OUT, a.path) })),
      });
    }
    walk(s.suites, f);
  }
})(results.flatMap((r) => r.suites));

const count = (st) => rows.filter((r) => r.status === st).length;
const projects = [...new Set(rows.map((r) => r.project))];
const byProject = projects.map((p) => {
  const rs = rows.filter((r) => r.project === p);
  return `<tr><td>${esc(p)}</td><td class=pass>${rs.filter((r) => r.status === 'pass').length}</td><td class=fail>${rs.filter((r) => r.status === 'fail').length}</td><td>${rs.filter((r) => r.status === 'skip').length}</td></tr>`;
}).join('');

const order = { fail: 0, pass: 1, skip: 2 };
rows.sort((a, b) => order[a.status] - order[b.status] || a.file.localeCompare(b.file) || a.title.localeCompare(b.title) || a.project.localeCompare(b.project));

const body = rows.map((r) => `
<tr class="${r.status}">
  <td class=st>${r.status.toUpperCase()}</td><td>${esc(r.file)}</td><td>${esc(r.title)}</td><td>${esc(r.project)}</td>
  <td>${r.error ? `<pre>${esc(r.error)}</pre>` : ''}${r.skip ? `<i>${esc(r.skip)}</i>` : ''}${r.console ? `<details><summary>console errors seen</summary><pre class=con>${esc(r.console)}</pre></details>` : ''}
  ${r.images.map((i) => `<figure><a href="${esc(i.rel)}" target=_blank><img loading=lazy src="${esc(i.rel)}"></a><figcaption>${esc(i.name)}</figcaption></figure>`).join('')}</td>
</tr>`).join('');

fs.writeFileSync(path.join(OUT, 'report.html'), `<!doctype html><meta charset=utf-8><title>Canvas replica report</title>
<style>body{font:14px system-ui;margin:24px;color:#111}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e5e7eb;padding:6px 8px;vertical-align:top;text-align:left}
.pass .st,td.pass{color:#15803d;font-weight:600}.fail .st,td.fail{color:#b91c1c;font-weight:600}.skip .st{color:#6b7280}
pre.con{background:#fffbeb}pre{white-space:pre-wrap;font-size:12px;background:#fef2f2;padding:6px;margin:0 0 6px}img{max-width:720px;border:1px solid #ddd}figure{margin:6px 0}figcaption{font-size:12px;color:#555}
.legend span{display:inline-block;padding:2px 8px;color:#fff;margin-right:8px}</style>
<h1>Canvas replica — regression report</h1>
<p>Draft: <code>${esc(process.env.DRAFT_URL || '(unset)')}</code><br>pimg: <code>${esc(process.env.PIMG_URL || 'https://pimg.app/')}</code><br>Generated ${new Date().toISOString()}</p>
<p><b>${count('pass')}</b> passed · <b>${count('fail')}</b> failed · ${count('skip')} skipped</p>
<table style="width:auto"><tr><th>Project</th><th>Pass</th><th>Fail</th><th>Skip</th></tr>${byProject}</table>
<p class=legend>Side-by-side images: <span style="background:#ec4899">left = pimg / imglarger</span><span style="background:#2563eb">right = draft</span></p>
<p>Console errors: every test records them (expand "console errors seen"); the hard gate is <code>tests/console.spec.mjs</code>. ${rows.filter((r) => r.console).length} test runs saw console errors.</p>
<p style="color:#555">Console-error gate ignores: ${IGNORED.map((r) => esc(r.source)).join(', ')}</p>
<table><tr><th></th><th>File</th><th>Test</th><th>Project</th><th>Detail</th></tr>${body}</table>`);
console.log(`report: ${path.join(OUT, 'report.html')}  (${count('pass')} pass / ${count('fail')} fail / ${count('skip')} skip)`);
