// Vercel uses managed Turso when configured; the persistent-service gateway remains supported.
import { readFileSync } from 'node:fs';
import { staticContent } from '../growth/static.mjs';
import { renderSitemap, siteOrigin } from '../growth/engine.mjs';
export const config = { maxDuration: 60 };
let managed;
const unavailable =
  'The intake service is temporarily unavailable. Receipt is not confirmed; retry with the same request ID.';
export default async function service(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const fail = (status, error) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    if (status === 503) res.setHeader('Retry-After', '30');
    return res.end(JSON.stringify({ error }));
  };
  const routed = new URL(req.url, 'https://local.invalid');
  const routeValues = routed.searchParams.getAll('_route');
  const route = routeValues[0] || '';
  // The workspace's own routes: sign-in, the account and its partner code.
  const workspace = /^\/api\/account(?:\/(?:code|session|threads|partner|sign-out))?$/.test(route);
  if (
    routeValues.length !== 1 ||
    (!workspace &&
      !/^\/(?:api\/(?:opportunities|thread|apply|content|events|clicks|operations-tick|admin\/[a-z0-9\/-]+)|health|feed\.xml|sitemap\.xml|knowledge(?:\/[a-z0-9-]{1,100})?)$/.test(
        route,
      ))
  )
    return fail(404, 'Not found.');
  if (!['GET', 'HEAD', 'POST', 'PATCH'].includes(req.method))
    return fail(405, 'Method not allowed.');
  const sitemap = route === '/sitemap.xml';
  const knowledge = route === '/knowledge';
  const language = routed.searchParams.get('lang') === 'ru' ? 'ru' : 'en';
  if ((sitemap || knowledge) && !['GET', 'HEAD'].includes(req.method))
    return fail(405, 'Method not allowed.');
  const fallbackSitemap = () => {
    const origin = siteOrigin(process.env.PUBLIC_SITE_URL || 'https://www.vladdos.com');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.statusCode = 200;
    return res.end(
      req.method === 'HEAD' ? undefined : renderSitemap(origin, staticContent().articles),
    );
  };
  const fallbackKnowledge = () => {
    let html;
    try {
      html = readFileSync(
        new URL(`../dist/__pages/${language}/knowledge/index.html`, import.meta.url),
      );
    } catch {
      return fail(503, 'The guide library is temporarily unavailable.');
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Language', language);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.statusCode = 200;
    return res.end(req.method === 'HEAD' ? undefined : html);
  };
  const editorialFallback = sitemap ? fallbackSitemap : knowledge ? fallbackKnowledge : undefined;
  routed.searchParams.delete('_route');
  if (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN) {
    if (
      !process.env.TURSO_DATABASE_URL.startsWith('libsql://') &&
      !process.env.TURSO_DATABASE_URL.startsWith('https://')
    )
      return editorialFallback
        ? editorialFallback()
        : fail(503, 'Managed database URL is invalid.');
    try {
      managed ||= (await import('../operations/managed.mjs')).createManagedService();
      return await managed(req, res, route, routed.searchParams);
    } catch (error) {
      console.error('managed_backend_unavailable', { code: error.code || 'initialization' });
      if (!res.headersSent)
        return editorialFallback
          ? editorialFallback()
          : fail(503, 'The managed intake service is unavailable. No receipt is confirmed.');
      res.destroy();
      return;
    }
  }
  const origin = process.env.INTAKE_SERVICE_ORIGIN || '';
  const token = process.env.INTAKE_GATEWAY_TOKEN || '';
  let backend;
  try {
    backend = new URL(origin);
    if (
      backend.protocol !== 'https:' ||
      backend.origin !== origin ||
      token.length < 32 ||
      backend.host === req.headers.host
    )
      throw new Error();
  } catch {
    if (editorialFallback) return editorialFallback();
    // Reviewed public editorial content is independent of the persistent commercial service.
    if (req.method === 'GET' && route === '/api/content') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify(staticContent(routed.searchParams.get('article') || '')));
    }
    return fail(503, 'The intake service is not configured. No enquiry has been saved.');
  }
  if (route === '/api/operations-tick') return fail(404, 'Not found.');
  const target = new URL(route, backend);
  target.search = routed.searchParams.toString();
  const headers = {
    Accept: req.headers.accept || 'application/json',
    'x-intake-gateway-key': token,
  };
  for (const name of [
    'authorization',
    'origin',
    'content-type',
    'dnt',
    'sec-gpc',
    'user-agent',
    // The key a sender's own status page presents; it is never placed in a URL.
    'x-thread-key',
    // The workspace session, presented the same way.
    'x-account-session',
  ])
    if (typeof req.headers[name] === 'string') headers[name] = req.headers[name];
  // Vercel overwrites this header. The backend accepts it only after gateway authentication.
  if (typeof req.headers['x-vercel-forwarded-for'] === 'string')
    headers['x-forwarded-for'] = req.headers['x-vercel-forwarded-for'];
  try {
    let body;
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (Number(req.headers['content-length']) > 12000) return fail(413, 'Request is too large.');
      if (req.body !== undefined)
        body = Buffer.isBuffer(req.body)
          ? req.body
          : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
      else {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          size += data.length;
          if (size > 12000) return fail(413, 'Request is too large.');
          chunks.push(data);
        }
        body = Buffer.concat(chunks);
      }
      if (body.length > 12000) return fail(413, 'Request is too large.');
    }
    const response = await fetch(target, {
      method: req.method,
      headers,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(25000),
    });
    if (
      editorialFallback &&
      (!response.ok ||
        !response.headers.get('content-type')?.includes(sitemap ? 'xml' : 'text/html'))
    ) {
      await response.body?.cancel();
      return editorialFallback();
    }
    // A redirected or HTML login response must never masquerade as intake receipt.
    if (response.status >= 300 && response.status < 400) return fail(503, unavailable);
    if (
      (route.startsWith('/api/') || route === '/health') &&
      !response.headers.get('content-type')?.includes('application/json')
    ) {
      await response.body?.cancel();
      return fail(503, unavailable);
    }
    res.statusCode = response.status;
    if (sitemap) res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    for (const name of [
      'content-type',
      'content-language',
      'content-security-policy',
      'x-content-type-options',
      'referrer-policy',
      'retry-after',
    ]) {
      const value = response.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    if (req.method === 'HEAD') return res.end();
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    return editorialFallback ? editorialFallback() : fail(503, unavailable);
  }
}
