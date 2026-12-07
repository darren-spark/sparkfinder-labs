// Abuse tests for the contact form at /api/contact.
//
//   1. In one terminal:  npm run dev      (uses .dev.vars)
//   2. In another:       npm test
//
// .dev.vars needs Cloudflare's published Turnstile TEST secret and a mock
// Apps Script URL (this file starts the mock on port 8799):
//   TURNSTILE_SECRET=1x0000000000000000000000000000000AA
//   TURNSTILE_SKIP_HOSTNAME_CHECK=true
//   APPS_SCRIPT_URL=http://127.0.0.1:8799/exec
//   SHARED_SECRET=local-test-secret-0123456789abcdef
import http from 'node:http';

const WORKER = process.env.WORKER_URL || 'http://127.0.0.1:8788/api/contact';
const ORIGIN = 'https://sparkfinderlabs.com';
const SECRET = 'local-test-secret-0123456789abcdef';
const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

const received = [];
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    let data = {};
    try { data = JSON.parse(body); } catch {}
    received.push(data);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ status: data.secret === SECRET ? 'success' : 'error' }));
  });
});
await new Promise((resolve) => mock.listen(8799, '127.0.0.1', resolve));

const good = {
  name: 'Test User',
  email: 'test@example.com',
  company: 'Test Co',
  inquiry_type: 'Something Else',
  message: 'Hello from the local test.',
  website: '',
  turnstileToken: DUMMY_TOKEN,
};

let ipCounter = 0;
async function post(body, { origin = ORIGIN, method = 'POST', ip } = {}) {
  // A fresh fake IP per call keeps the rate limiter out of the other tests.
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip || `198.51.100.${++ipCounter}` };
  if (origin) headers.Origin = origin;
  const response = await fetch(WORKER, {
    method,
    headers,
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
  let json = null;
  try { json = await response.json(); } catch {}
  return { status: response.status, json, headers: response.headers };
}

let failures = 0;
function check(label, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${label}${condition ? '' : `  ${detail}`}`);
  if (!condition) failures++;
}

let r;

r = await post(good);
check('valid submission is delivered', r.status === 200 && r.json?.ok === true, JSON.stringify(r));
check('forwarded with shared secret, without token', received.at(-1)?.secret === SECRET && !('turnstileToken' in (received.at(-1) || {})));
check('CORS header echoes allowed origin', r.headers.get('access-control-allow-origin') === ORIGIN);

let before = received.length;
r = await post(good, { origin: 'https://evil.example' });
check('other origin is refused (403)', r.status === 403 && received.length === before, JSON.stringify(r));

r = await post(good, { origin: null });
check('missing origin is refused (403)', r.status === 403 && received.length === before, JSON.stringify(r));

r = await post({ ...good, turnstileToken: '' });
check('missing Turnstile token is refused (403)', r.status === 403 && received.length === before, JSON.stringify(r));

r = await post({ ...good, website: 'http://spam.example' });
check('honeypot gets a fake success and is not forwarded', r.status === 200 && received.length === before, JSON.stringify(r));

r = await post({ ...good, inquiry_type: 'Buy cheap pills' });
check('unknown inquiry type is refused (400)', r.status === 400 && r.json?.field === 'inquiry_type' && received.length === before);

r = await post({ ...good, email: 'not-an-email' });
check('bad email is refused (400)', r.status === 400 && r.json?.field === 'email');

r = await post({ ...good, message: 'x'.repeat(5001) });
check('over-long message is refused (400)', r.status === 400 && r.json?.field === 'message');

r = await post('{not json');
check('malformed JSON is refused (400)', r.status === 400);

r = await post('x'.repeat(20000));
check('oversized body is refused (400)', r.status === 400);

r = await post(null, { method: 'GET' });
check('GET is refused (405)', r.status === 405);

r = await fetch(WORKER, { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST' } });
check('preflight from the site succeeds (204)', r.status === 204 && r.headers.get('access-control-allow-origin') === ORIGIN);

const statuses = [];
for (let i = 0; i < 8; i++) statuses.push((await post({ ...good, email: 'bad' }, { ip: '203.0.113.77' })).status);
check('6th+ request from one IP in a minute is rate limited (429)', statuses.slice(0, 5).every((s) => s === 400) && statuses.slice(5).every((s) => s === 429), statuses.join(','));

mock.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
