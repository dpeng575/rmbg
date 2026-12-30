// Zero-console-error gate. Third-party analytics noise is ignored, and the ignore list is printed in the report.
export const IGNORED = [/googletagmanager|google-analytics|gtag|doubleclick|clarity\.ms|cloudflareinsights|cdn-cgi\/rum|pvuv\.ai/i];

export function watchConsole(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const loc = m.location()?.url || '';
    const text = m.text() + (loc ? ` @ ${loc}` : '');
    if (IGNORED.some((re) => re.test(text))) return;
    errors.push('console: ' + text);
  });
  page.on('requestfailed', (r) => {
    const u = r.url();
    // ERR_ABORTED = the browser cancelled the request (navigation / page close), not a failure the user sees
    if (/ERR_ABORTED/.test(r.failure()?.errorText || '')) return;
    if (IGNORED.some((re) => re.test(u))) return;
    errors.push(`requestfailed: ${r.failure()?.errorText} ${u}`);
  });
  page.on('response', (r) => {
    if (r.status() < 400) return;
    const u = r.url();
    if (IGNORED.some((re) => re.test(u))) return;
    errors.push(`http ${r.status()}: ${u}`);
  });
  return errors;
}

/**
 * Per-test console record. Functional tests call this instead of failing on console noise, so one
 * page-load error cannot mask every functional result. The errors are attached to the test and listed
 * in the report; the hard zero-error gate is tests/console.spec.mjs (and REG-085).
 * CONSOLE_GATE=strict makes every test fail on console errors again.
 */
import { test as _pwTest } from '@playwright/test';
export function recordConsole(errors) {
  const list = [...new Set(errors || [])];
  if (list.length) {
    const info = _pwTest.info();
    info.annotations.push({ type: 'console-errors', description: list.join('\n') });
  }
  return process.env.CONSOLE_GATE === 'strict' ? list : [];
}
