/**
 * SparkFinder Labs - site Worker
 *
 * One Worker serves the whole site from dist/ (built by worker/build.mjs).
 * Pages and /api/* run this code; css, js and images are served directly.
 *
 *   POST /api/contact  ->  the contact form gateway in ./index.js
 *
 * Config: wrangler.site.jsonc
 */
import contact from './index.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    // One address for the site: www goes to the bare domain.
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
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
