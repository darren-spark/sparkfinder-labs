/**
 * SparkFinder Labs - site Worker
 *
 * One Worker serves the whole site. Static pages come from dist/ (built by
 * worker/build.mjs) and never run this code. Only /api/* and addresses with
 * no matching file reach it:
 *
 *   POST /api/contact  ->  the contact form gateway in ./index.js
 *
 * Config: wrangler.site.jsonc
 */
import contact from './index.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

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
    // bare domain needs pointing at the home page. A request only gets here
    // when no file matched it.
    if (pathname === '/' && (request.method === 'GET' || request.method === 'HEAD')) {
      return env.ASSETS.fetch(new Request(new URL('/index.html', request.url), request));
    }
    return env.ASSETS.fetch(request);
  },
};
