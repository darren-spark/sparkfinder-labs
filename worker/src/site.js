/**
 * SparkFinder Labs - site Worker
 *
 * One Worker serves the whole site from dist/ (built by worker/build.mjs).
 * Pages and /api/* run this code; css, js and images are served directly.
 *
 *   POST /api/contact  ->  the contact form gateway in ./index.js
 *
 * Config: wrangler.jsonc
 */
import contact from './index.js';

const LIVE_HOST = 'sparkfinderlabs.com';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    // One address for the site: https on the bare domain. Plain http:// and
    // www both redirect there. Local dev (127.0.0.1) is left alone.
    const live = url.hostname === LIVE_HOST || url.hostname === `www.${LIVE_HOST}`;
    if (url.hostname.startsWith('www.') || (live && url.protocol === 'http:')) {
      if (url.hostname.startsWith('www.')) url.hostname = url.hostname.slice(4);
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    // security.txt lives at the standard address; build.mjs writes it to
    // dist/security.txt because asset uploads can skip dot folders.
    if (pathname === '/.well-known/security.txt') {
      return env.ASSETS.fetch(new Request(new URL('/security.txt', request.url), request));
    }

    if (pathname === '/api/contact') {
      return contact.fetch(request, env);
    }
    if (pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ ok: false, error: 'Not found.' }), {
        status: 404,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    // Pages keep their exact file addresses (html_handling is "none"), so the
    // bare domain needs pointing at the home page.
    if (pathname === '/' && (request.method === 'GET' || request.method === 'HEAD')) {
      return env.ASSETS.fetch(new Request(new URL('/index.html', request.url), request));
    }
    return env.ASSETS.fetch(request);
  },
};
