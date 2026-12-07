/**
 * SparkFinder Labs - contact form gateway
 *
 * Browser -> /api/contact (routed here by ./site.js) -> Google Apps Script.
 * The Worker is the only caller that knows the Apps Script URL and the shared
 * secret, so the script cannot be posted to directly.
 *
 * Secrets (set with `wrangler secret put`, never committed):
 *   TURNSTILE_SECRET  Turnstile widget secret key
 *   APPS_SCRIPT_URL   the Apps Script /exec URL
 *   SHARED_SECRET     same value as the script's SHARED_SECRET property
 * Vars (wrangler.jsonc):
 *   ALLOWED_ORIGINS   comma-separated origins allowed to use the form
 * Bindings:
 *   RATE_LIMITER      Workers rate limiting (per visitor IP)
 */

// Must match the <option> values in contact.html and the Apps Script list
const INQUIRY_TYPES = [
  'AI Training',
  'Neurodiversity Talk',
  'Team Workshop',
  'Executive Coaching',
  'Something Else',
];

const LIMITS = { name: 100, email: 254, company: 150, message: 5000 };
const MAX_BODY_BYTES = 16 * 1024;
const EMAIL_PATTERN = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;
const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const GENERIC_FAILURE = 'We could not send your message. Please try again or email us directly.';

export default {
  async fetch(request, env) {
    const allowedOrigins = parseList(env.ALLOWED_ORIGINS);
    const origin = request.headers.get('Origin') || '';
    const originAllowed = allowedOrigins.includes(origin);
    const cors = corsHeaders(originAllowed ? origin : null);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: originAllowed ? 204 : 403, headers: cors });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'Method not allowed.' }, 405, { ...cors, Allow: 'POST, OPTIONS' });
    }
    // Browsers always send Origin on a POST from a page. Scripts that omit or
    // fake it are stopped by Turnstile below; this is the cheap first filter.
    if (!originAllowed) {
      return json({ ok: false, error: 'Forbidden.' }, 403, cors);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (env.RATE_LIMITER) {
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) {
        return json(
          { ok: false, error: 'Too many attempts. Please wait a minute and try again.' },
          429,
          { ...cors, 'Retry-After': '60' },
        );
      }
    }

    const data = await readJson(request);
    if (!data) {
      return json({ ok: false, error: 'Invalid request.' }, 400, cors);
    }

    // Honeypot: hidden from people, so only bots fill it. Pretend it worked.
    if (text(data.website)) {
      return json({ ok: true }, 200, cors);
    }

    const checked = validate(data);
    if (!checked.ok) {
      return json({ ok: false, error: checked.error, field: checked.field }, 400, cors);
    }

    const allowedHosts = allowedOrigins.map(hostOf).filter(Boolean);
    const human = await verifyTurnstile(env, data.turnstileToken, ip, allowedHosts);
    if (!human) {
      return json(
        { ok: false, error: 'Verification failed. Please refresh the page and try again.', code: 'turnstile' },
        403,
        cors,
      );
    }

    const delivered = await forwardToAppsScript(env, checked.submission);
    if (!delivered) {
      return json({ ok: false, error: GENERIC_FAILURE }, 502, cors);
    }
    return json({ ok: true }, 200, cors);
  },
};

// ---------------------------------------------------------------------------

function parseList(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function hostOf(origin) {
  try {
    return new URL(origin).hostname;
  } catch {
    return '';
  }
}

function corsHeaders(origin) {
  const headers = { Vary: 'Origin' };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return headers;
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

async function readJson(request) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_BODY_BYTES) return null;
  let raw;
  try {
    raw = await request.text();
  } catch {
    return null;
  }
  if (!raw || raw.length > MAX_BODY_BYTES) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validate(data) {
  const submission = {
    name: text(data.name),
    email: text(data.email),
    company: text(data.company),
    inquiry_type: text(data.inquiry_type),
    message: text(data.message),
  };
  const fail = (field, error) => ({ ok: false, field, error });

  if (!submission.name) return fail('name', 'Please enter your name.');
  if (submission.name.length > LIMITS.name) return fail('name', 'Please shorten your name.');
  if (!submission.email || submission.email.length > LIMITS.email || !EMAIL_PATTERN.test(submission.email)) {
    return fail('email', 'Please enter a valid email address.');
  }
  if (submission.company.length > LIMITS.company) return fail('company', 'Please shorten the company name.');
  if (!INQUIRY_TYPES.includes(submission.inquiry_type)) {
    return fail('inquiry_type', 'Please select an inquiry type.');
  }
  if (!submission.message) return fail('message', 'Please enter your message.');
  if (submission.message.length > LIMITS.message) {
    return fail('message', `Please keep your message under ${LIMITS.message} characters.`);
  }
  return { ok: true, submission };
}

async function verifyTurnstile(env, token, ip, allowedHosts) {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
    });
    const result = await response.json();
    if (!result.success) return false;
    // A token minted on some other site's widget must not work here.
    if (env.TURNSTILE_SKIP_HOSTNAME_CHECK === 'true') return true;
    return allowedHosts.includes(result.hostname);
  } catch (error) {
    console.error('Turnstile verification error', error);
    return false;
  }
}

async function forwardToAppsScript(env, submission) {
  try {
    // Apps Script answers a POST with a redirect to the result; fetch follows it.
    const response = await fetch(env.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...submission, secret: env.SHARED_SECRET }),
      redirect: 'follow',
    });
    if (!response.ok) {
      console.error('Apps Script responded with HTTP', response.status);
      return false;
    }
    const result = await response.json();
    if (result.status !== 'success') {
      console.error('Apps Script rejected the submission');
      return false;
    }
    return true;
  } catch (error) {
    console.error('Apps Script forward error', error);
    return false;
  }
}
