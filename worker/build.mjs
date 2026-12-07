// Builds dist/, the folder the site Worker serves (see wrangler.jsonc).
//
//   node worker/build.mjs
//
// Only the files listed in PUBLIC are published. Anything else in the repo
// (Worker source, the Apps Script file, QA scripts, README) stays private to
// the Worker even though the repo itself is public.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

const PUBLIC_DIRS = ['css', 'js', 'images'];
const PUBLIC_FILES = ['robots.txt', 'sitemap.xml'];
const pages = readdirSync(ROOT).filter((f) => f.endsWith('.html'));

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);
for (const dir of PUBLIC_DIRS) cpSync(path.join(ROOT, dir), path.join(DIST, dir), { recursive: true });
for (const file of [...PUBLIC_FILES, ...pages]) cpSync(path.join(ROOT, file), path.join(DIST, file));

// The form must post to this site's own origin, never to another host.
const mainJs = readFileSync(path.join(DIST, 'js', 'main.js'), 'utf8');
if (!mainJs.includes("const FORM_ENDPOINT = '/api/contact';")) {
  throw new Error("build: js/main.js must set FORM_ENDPOINT to '/api/contact'");
}

// Inline scripts are allowed by hash, so no other inline script can run.
const hashes = new Set();
for (const page of pages) {
  const html = readFileSync(path.join(ROOT, page), 'utf8');
  for (const match of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    hashes.add(`'sha256-${createHash('sha256').update(match[1]).digest('base64')}'`);
  }
}

const csp = [
  "default-src 'self'",
  `script-src 'self' ${[...hashes].join(' ')} https://challenges.cloudflare.com`,
  'frame-src https://challenges.cloudflare.com',
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

writeFileSync(
  path.join(DIST, '_headers'),
  [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    '  Strict-Transport-Security: max-age=31536000',
    `  Content-Security-Policy: ${csp}`,
    '',
  ].join('\n'),
);

// security.txt (RFC 9116): how to report a security problem. Served at
// /.well-known/security.txt by src/site.js. Every deploy rebuilds this, so the
// Expires date moves forward on its own; it only lapses if the site sits a
// full year without a deploy.
const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
expires.setUTCHours(0, 0, 0, 0);
writeFileSync(
  path.join(DIST, 'security.txt'),
  [
    'Contact: mailto:hello@sparkfinderlabs.com',
    `Expires: ${expires.toISOString()}`,
    'Preferred-Languages: en',
    'Canonical: https://sparkfinderlabs.com/.well-known/security.txt',
    '',
  ].join('\n'),
);

console.log(`Built dist/ with ${pages.length} pages and ${hashes.size} inline script hashes`);
