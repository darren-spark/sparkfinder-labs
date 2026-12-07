// Checks for the site Worker: pages are served with security headers, and
// nothing outside the public file list is reachable.
//
//   1. npm run dev
//   2. npm test            (or SITE_URL=https://... node test/site.mjs)
const SITE = (process.env.SITE_URL || 'http://127.0.0.1:8788').replace(/\/$/, '');

let failures = 0;
function check(label, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${label}${condition ? '' : `  ${detail}`}`);
  if (!condition) failures++;
}
const get = (p, init) => fetch(SITE + p, { redirect: 'manual', ...init });

let r = await get('/');
let body = await r.text();
check('home page is served at /', r.status === 200 && body.includes('SparkFinder'), `HTTP ${r.status}`);

const csp = r.headers.get('content-security-policy') || '';
check('pages carry a Content-Security-Policy', csp.includes("default-src 'self'") && csp.includes("frame-ancestors 'none'"), csp);
check("CSP does not allow arbitrary inline scripts", !/script-src[^;]*'unsafe-inline'/.test(csp), csp);
check('pages cannot be framed', r.headers.get('x-frame-options') === 'DENY');
check('pages send nosniff', r.headers.get('x-content-type-options') === 'nosniff');
check('pages send a Referrer-Policy', !!r.headers.get('referrer-policy'));

for (const page of ['/contact.html', '/ai-training.html', '/speaking.html', '/workshops.html', '/coaching.html']) {
  r = await get(page);
  check(`${page} is served at the same address as before`, r.status === 200, `HTTP ${r.status}`);
}

r = await get('/js/main.js');
body = await r.text();
check('served main.js posts to /api/contact on its own origin', body.includes("FORM_ENDPOINT = '/api/contact'") && !body.includes('workers.dev'));
check('served main.js has no Apps Script address', !/script\.google\.com/.test(body));

for (const hidden of [
  '/google-apps-script.js', '/README.md', '/worker/src/index.js', '/worker/wrangler.jsonc',
  '/worker/.dev.vars', '/.dev.vars', '/.git/config', '/qa/security-check.mjs', '/_headers', '/CNAME',
]) {
  r = await get(hidden);
  check(`${hidden} is not published`, r.status === 404, `HTTP ${r.status}`);
}

r = await get('/.well-known/security.txt');
body = await r.text();
check('security.txt is published', r.status === 200 && /^Contact: /m.test(body) && /^Expires: /m.test(body), `HTTP ${r.status}`);

r = await get('/api/contact');
check('GET /api/contact is refused (405)', r.status === 405, `HTTP ${r.status}`);
r = await get('/api/anything-else');
check('unknown /api path is a JSON 404', r.status === 404 && (r.headers.get('content-type') || '').includes('json'), `HTTP ${r.status}`);
r = await get('/', { method: 'POST', body: '{}' });
check('POST to a page does not reach the form', r.status >= 400, `HTTP ${r.status}`);

// www must redirect to the bare domain (only checkable on the real domain)
if (new URL(SITE).hostname === 'sparkfinderlabs.com') {
  r = await fetch('https://www.sparkfinderlabs.com/contact.html', { redirect: 'manual' });
  check('www redirects to the bare domain', r.status === 301 && r.headers.get('location') === 'https://sparkfinderlabs.com/contact.html', `HTTP ${r.status} ${r.headers.get('location')}`);
}

// http:// must redirect to https:// (only checkable on the real domain)
if (new URL(SITE).hostname === 'sparkfinderlabs.com') {
  r = await fetch('http://sparkfinderlabs.com/contact.html', { redirect: 'manual' });
  check('http redirects to https', r.status === 301 && r.headers.get('location') === 'https://sparkfinderlabs.com/contact.html', `HTTP ${r.status} ${r.headers.get('location')}`);
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
