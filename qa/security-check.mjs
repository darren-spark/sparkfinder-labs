#!/usr/bin/env node
// Security QA for the contact form pipeline. No dependencies.
//
//   node qa/security-check.mjs          static checks on the repo (run before every push)
//   node qa/security-check.mjs --live   also probes the deployed Worker and site
//
// Optional, local only: APPS_SCRIPT_URL=<private /exec URL> with --live also
// confirms the script refuses a post that lacks the shared secret. Never commit
// that URL.
//
// Each check exists because of a real failure. See "Security checks" in README.
import { readFileSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE = process.argv.includes('--live');
const SITE = 'https://sparkfinderlabs.com';
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');

let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok || !detail ? '' : `\n      ${detail}`}`);
  if (!ok) failures++;
}

// ---------- Static checks ----------
const served = [
  ...readdirSync(ROOT).filter((f) => f.endsWith('.html')),
  ...readdirSync(path.join(ROOT, 'js')).map((f) => `js/${f}`),
];
const mainJs = read('js/main.js');
const contact = read('contact.html');
const worker = read('worker/src/index.js');
const gas = read('google-apps-script.js');

// 1. The backend address must never ship to browsers: anyone can post to it.
const leaks = served.filter((f) => /script\.google\.com\/macros/.test(read(f)));
check('No Apps Script URL in any file served to browsers', leaks.length === 0, leaks.join(', '));

// 2. The form must read the server's answer, not assume success.
check("Form does not use fetch mode 'no-cors'", !/no-cors/.test(mainJs));
check('Form checks the response before showing success', /response\.ok\s*&&\s*result/.test(mainJs));

// 3. The form posts to the Worker and sends a Turnstile token.
const endpoint = (mainJs.match(/FORM_ENDPOINT\s*=\s*'([^']+)'/) || [])[1] || '';
check("Form endpoint is this site's own Worker (/api/contact)", endpoint === '/api/contact', endpoint);
check('Form sends a Turnstile token', /turnstileToken/.test(mainJs) && /turnstile\/v0\/api\.js/.test(contact));

// 4. The three inquiry-type lists must match, or real inquiries get rejected.
const list = (src) => {
  const body = (src.match(/INQUIRY_TYPES\s*=\s*\[([\s\S]*?)\]/) || [])[1] || '';
  return [...body.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
};
const select = (contact.match(/<select[^>]*name="inquiry_type"[\s\S]*?<\/select>/) || [''])[0];
const options = [...select.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]).sort();
const same = (a, b) => a.length > 0 && a.join('|') === b.join('|');
check('Inquiry types match: contact.html = Worker', same(options, list(worker)), `${options} vs ${list(worker)}`);
check('Inquiry types match: Worker = Apps Script', same(list(worker), list(gas)), `${list(worker)} vs ${list(gas)}`);

// 5. Server-side defenses are still in the code (a refactor must not drop them).
check('Worker verifies Turnstile server-side', /siteverify/.test(worker));
check('Worker rate limits by visitor', /RATE_LIMITER/.test(worker) && /RATE_LIMITER/.test(read('worker/wrangler.jsonc')));
check('Worker checks the request origin', /ALLOWED_ORIGINS/.test(worker));
check('Apps Script requires the shared secret', /hasValidSecret\(data\.secret\)/.test(gas));
check('Apps Script guards against spreadsheet formulas', /function safeCell/.test(gas));
check('Apps Script caps notification emails', /MAX_EMAILS_PER_HOUR/.test(gas));

// 6. Secrets stay out of the public repo.
let tracked = '';
try { tracked = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' }); } catch { /* not a git checkout */ }
check('No .dev.vars or .env file is tracked by git', !/(^|\/)(\.dev\.vars|\.env)(\n|$)/m.test(tracked));
const sheetIdSet = !/SPREADSHEET_ID\s*=\s*'YOUR_SPREADSHEET_ID'/.test(gas);
check('Apps Script file holds no real sheet ID or secret', !sheetIdSet && !/SHARED_SECRET\s*=\s*'/.test(gas));

// 7. The README must not claim protections the code does not have.
const readme = read('README.md');
const falseClaims = ['Static sites have no server attack vectors', 'sanitizes all inputs', 'Form endpoint is a public URL by design']
  .filter((c) => readme.includes(c));
check('README makes no unverified security claims', falseClaims.length === 0, falseClaims.join(' | '));

// ---------- Live checks ----------
async function probe(url, init) {
  try {
    const res = await fetch(url, init);
    let json = null;
    try { json = await res.clone().json(); } catch { /* not JSON */ }
    return { status: res.status, json, text: json ? '' : await res.text() };
  } catch (error) {
    return { status: 0, json: null, text: String(error) };
  }
}

if (LIVE) {
  console.log('\nLive checks');
  const body = JSON.stringify({ name: 'QA probe', email: 'qa@example.com', company: '', inquiry_type: options[0] || 'x', message: 'QA probe', website: '', turnstileToken: '' });
  const json = { 'Content-Type': 'application/json' };

  let r = await probe(SITE + endpoint, { method: 'GET' });
  check('Worker refuses GET (405)', r.status === 405, `got ${r.status}`);

  r = await probe(SITE + endpoint, { method: 'POST', headers: json, body });
  check('Worker refuses a post with no Origin, as a script would send (403)', r.status === 403, `got ${r.status}`);

  r = await probe(SITE + endpoint, { method: 'POST', headers: { ...json, Origin: 'https://evil.example' }, body });
  check('Worker refuses a post from another site (403)', r.status === 403, `got ${r.status}`);

  r = await probe(SITE + endpoint, { method: 'POST', headers: { ...json, Origin: SITE }, body });
  check('Worker refuses a post without a Turnstile token (403)', r.status === 403 && r.json?.code === 'turnstile', `got ${r.status} ${JSON.stringify(r.json)}`);

  const liveJs = await probe(`${SITE}/js/main.js?qa=${Date.now()}`);
  check('Live site posts to its own Worker, not to Apps Script', liveJs.text.includes(`FORM_ENDPOINT = '${endpoint}'`) && !/script\.google\.com|workers\.dev/.test(liveJs.text), `status ${liveJs.status}`);

  const liveContact = await probe(`${SITE}/contact.html?qa=${Date.now()}`);
  check('Live contact page loads Turnstile', /turnstile\/v0\/api\.js/.test(liveContact.text), `status ${liveContact.status}`);

  if (process.env.APPS_SCRIPT_URL) {
    r = await probe(process.env.APPS_SCRIPT_URL, { method: 'POST', headers: json, body, redirect: 'follow' });
    check('Apps Script refuses a post without the shared secret', r.json?.status === 'error', `got ${r.status} ${JSON.stringify(r.json)}`);
  } else {
    console.log('SKIP  Apps Script direct-post check (set APPS_SCRIPT_URL locally to run it)');
  }
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
