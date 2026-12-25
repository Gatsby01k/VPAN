import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createGrowth, cleanAttribution } from './growth/engine.mjs';
import { staticRoutes } from './growth/catalog.mjs';
import { renderHead } from './growth/seo.mjs';
import { staticContent } from './growth/static.mjs';
import mozambique from './shared/mozambique.json' with { type: 'json' };
import { createDesk } from './operations/desk.mjs';
import { createDeskAccess } from './operations/desk-access.mjs';
import { createAccounts } from './operations/accounts.mjs';
import { createMailer } from './operations/mailer.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.resolve(HERE, 'dist');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};
const STATUSES = new Set(['new', 'review', 'qualified', 'discussion', 'agreed', 'closed']);
const ROLES = new Set(['affiliate', 'team', 'provider', 'merchant', 'regional']);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const safeText = (value, max = 180) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';
const fail = (message, status) => Object.assign(new Error(message), { status });
function reply(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}
function secureCompare(a, b) {
  if (!a || !b) return false;
  return crypto.timingSafeEqual(
    crypto.createHash('sha256').update(a).digest(),
    crypto.createHash('sha256').update(b).digest(),
  );
}
async function jsonBody(req) {
  if (req.body !== undefined) {
    let body = req.body;
    if (Buffer.byteLength(typeof body === 'string' ? body : JSON.stringify(body)) > 12000)
      throw fail('Request is too large', 413);
    if (typeof body === 'string' || Buffer.isBuffer(body)) {
      try {
        body = JSON.parse(String(body));
      } catch {
        throw fail('Invalid JSON', 400);
      }
    }
    if (!body || typeof body !== 'object' || Array.isArray(body))
      throw fail('Expected a JSON object', 400);
    return body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 12000) throw fail('Request is too large', 413);
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw fail('Invalid JSON', 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw fail('Expected a JSON object', 400);
  return body;
}
export function openDatabase(dbPath, { database } = {}) {
  if (!database) fs.mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 });
  const db = database || new DatabaseSync(dbPath);
  db.exec(`PRAGMA foreign_keys=ON; ${database ? '' : 'PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;'}
    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, reference TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, role TEXT NOT NULL, markets TEXT NOT NULL,
      name TEXT NOT NULL, company TEXT, email TEXT NOT NULL, telegram TEXT,
      size TEXT, methods TEXT, volume TEXT, experience TEXT, message TEXT,
      category TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new'
    );
    CREATE INDEX IF NOT EXISTS idx_applications_created ON applications(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, application_id TEXT NOT NULL,
      at TEXT NOT NULL, from_status TEXT, to_status TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS request_limits (request_key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);`);
  // Keep applications created by the previous version when upgrading a persistent volume.
  if (
    !db
      .prepare('PRAGMA table_info(applications)')
      .all()
      .some((column) => column.name === 'category')
  ) {
    db.exec("ALTER TABLE applications ADD COLUMN category TEXT NOT NULL DEFAULT ''");
  }
  if (
    !db
      .prepare('PRAGMA table_info(applications)')
      .all()
      .some((column) => column.name === 'attribution')
  )
    db.exec("ALTER TABLE applications ADD COLUMN attribution TEXT NOT NULL DEFAULT '{}'");
  for (const filename of database ? [] : [dbPath, dbPath + '-wal', dbPath + '-shm'])
    if (fs.existsSync(filename)) fs.chmodSync(filename, 0o600);
  return db;
}
function serveFile(req, res, urlPath, language = 'en') {
  let filename;
  try {
    filename = decodeURIComponent(urlPath);
  } catch {
    return reply(res, 400, { error: 'Bad path' });
  }
  if (filename.includes('\0') || filename.includes('\\'))
    return reply(res, 400, { error: 'Bad path' });
  let candidate = path.resolve(PUBLIC, '.' + filename);
  if (!(candidate === PUBLIC || candidate.startsWith(PUBLIC + path.sep)))
    return reply(res, 403, { error: 'Forbidden' });
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory())
    candidate = path.join(candidate, 'index.html');
  let status = 200;
  const errorPage =
    candidate === path.join(PUBLIC, '404', 'index.html') ||
    candidate === path.join(PUBLIC, '404.html');
  if (errorPage || !fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
    if (!errorPage && (path.extname(filename) || filename.startsWith('/assets/')))
      return reply(res, 404, { error: 'Not found' });
    candidate = path.join(PUBLIC, '__pages', language, '404', 'index.html');
    status = 404;
    if (!fs.existsSync(candidate))
      return reply(res, 503, { error: 'Build the website with npm run build first.' });
  }
  const ext = path.extname(candidate);
  if (!TYPES[ext]) return reply(res, 404, { error: 'Not found' });
  // Only content-hashed bundles are immutable; original artwork can change between releases.
  const immutable =
    filename.startsWith('/assets/') && /-[\w-]{8,}\.(?:js|mjs|css|woff2?)$/.test(filename);
  res.writeHead(status, {
    'Content-Type': TYPES[ext],
    ...(status === 404 ? { 'Content-Language': language } : {}),
    'Cache-Control': immutable
      ? 'public, max-age=31536000, immutable'
      : ext === '.html'
        ? 'no-cache'
        : 'public, max-age=3600',
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(candidate)
    .on('error', () => res.destroy())
    .pipe(res);
}
export function createApp({
  dbPath = path.resolve(HERE, process.env.DB_PATH || './data/partners.sqlite'),
  adminToken = process.env.ADMIN_TOKEN || '',
  allowedOrigin = process.env.ALLOWED_ORIGIN || '',
  trustProxy = process.env.TRUST_PROXY === '1',
  publicSiteUrl = process.env.PUBLIC_SITE_URL || '',
  growthEnabled = false,
  growthOptions = {},
  deskOptions = {},
  gatewayToken = process.env.INTAKE_GATEWAY_TOKEN || '',
  accountSecret = process.env.ACCOUNT_SECRET || '',
  accountOptions = {},
  database,
  managed = false,
  additionalOrigins = [],
  initialize = true,
} = {}) {
  if (process.env.NODE_ENV === 'production') {
    if (adminToken.length < 32 || /replace-with|example|change-me/i.test(adminToken))
      throw new Error('Configure a strong ADMIN_TOKEN before starting production.');
    if (!/^https:\/\//.test(publicSiteUrl) || allowedOrigin !== publicSiteUrl)
      throw new Error('Configure matching PUBLIC_SITE_URL and ALLOWED_ORIGIN HTTPS origins.');
    if (gatewayToken && gatewayToken.length < 32)
      throw new Error('INTAKE_GATEWAY_TOKEN must contain at least 32 characters.');
  }
  const db = initialize ? openDatabase(dbPath, { database }) : database;
  const acceptedOrigins = new Set([allowedOrigin, ...additionalOrigins]);
  const growth = createGrowth(db, {
    initialize,
    publicSiteUrl,
    enabled: growthEnabled,
    aiKey: process.env.AI_GATEWAY_API_KEY || '',
    aiModel: process.env.AI_GATEWAY_MODEL || '',
    aiAutoPublish: process.env.GROWTH_AI_AUTOPUBLISH === '1',
    gscFile: process.env.GSC_SERVICE_ACCOUNT_FILE || '',
    gscProperty: process.env.GSC_PROPERTY || '',
    ...growthOptions,
  });
  const desk = createDesk(db, {
    initialize,
    background: !managed,
    notificationUrl: process.env.NOTIFICATION_WEBHOOK_URL || '',
    notificationSecret: process.env.NOTIFICATION_WEBHOOK_SECRET || '',
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || '',
    telegramBotUsername: process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, '') || '',
    publicSiteUrl: publicSiteUrl || 'https://www.vladdos.com',
    aiKey: process.env.AI_GATEWAY_API_KEY || '',
    aiModel: process.env.AI_GATEWAY_MODEL || '',
    ...deskOptions,
  });
  const access = createDeskAccess(db, {
    initialize,
    key: adminToken,
    telegram: desk.telegram,
    site: publicSiteUrl || 'https://www.vladdos.com',
  });
  const credentialOf = (req) => String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const isOperator = (credential) =>
    secureCompare(credential, adminToken) || access.allows(credential);
  // Sign-in codes go out by email only where a provider is configured; a development server
  // prints them to its console instead.
  const accounts = createAccounts(db, {
    initialize,
    thread: desk.thread,
    commercial: desk.commercial,
    secret: accountSecret || adminToken,
    publicSiteUrl: publicSiteUrl || 'https://www.vladdos.com',
    mail: createMailer({ console: !managed && process.env.NODE_ENV !== 'production' }),
    ...accountOptions,
  });
  const attempts = new Map();
  const eventAttempts = new Map();
  function durableLimit(kind, address, maximum, windowMs = 3600000) {
    if (!managed) return;
    const bucket = Math.floor(Date.now() / windowMs),
      expiry = (bucket + 1) * windowMs;
    const key = crypto
      .createHash('sha256')
      .update(adminToken + ':' + kind + ':' + address + ':' + bucket)
      .digest('hex');
    let row;
    try {
      db.prepare(
        'INSERT INTO request_limits(request_key,count,expires_at) VALUES(?,1,?) ON CONFLICT(request_key) DO UPDATE SET count=count+1',
      ).run(key, expiry);
      row = db.prepare('SELECT count FROM request_limits WHERE request_key=?').get(key);
      db.prepare('DELETE FROM request_limits WHERE expires_at<?').run(Date.now() - 3600000);
    } catch (error) {
      error.operation = 'request-rate-limit';
      throw error;
    }
    if (row.count > maximum) throw fail('Too many requests. Please try again later.', 429);
  }
  // An hourly allowance per address: in memory on a long-running server, durable when managed.
  function throttle(kind, address, maximum) {
    durableLimit(kind, address, maximum);
    const key = kind + ':' + address;
    let rate = attempts.get(key);
    if (!rate || rate.until < Date.now()) rate = { count: 0, until: Date.now() + 3600000 };
    attempts.set(key, rate);
    if (rate.count >= maximum) throw fail('Too many requests. Please try again later.', 429);
    rate.count++;
  }
  let renderer;
  // Rendered by the app, absent from the sitemap and never indexed.
  const privatePages = new Set(['/admin', '/thread', '/workspace']);
  async function publicPage(req, res, url) {
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    let data;
    try {
      data = growth.publicData(
        pathname.startsWith('/knowledge/') ? pathname.slice('/knowledge/'.length) : '',
      );
    } catch (error) {
      if (pathname !== '/knowledge') throw error;
      data = staticContent('', growth.origin);
    }
    const article = data.articles.find((g) => '/knowledge/' + g.slug === pathname);
    const locale = url.searchParams.get('lang');
    const language =
      locale === 'pt' && pathname === mozambique.path ? 'pt' : locale === 'ru' ? 'ru' : 'en';
    if (!staticRoutes.includes(pathname) && !article && !privatePages.has(pathname))
      return serveFile(req, res, url.pathname, language);
    if (pathname !== url.pathname && pathname !== '/admin') {
      res.writeHead(308, { Location: pathname + url.search });
      return res.end();
    }
    const shellPath = path.join(PUBLIC, 'shell.html');
    if (!fs.existsSync(shellPath)) return serveFile(req, res, url.pathname, language);
    // Reload an updated SSR bundle when the local preview is rebuilt.
    const entry = path.join(HERE, 'dist-server/entry-server.mjs');
    const revision = fs.statSync(entry).mtimeMs;
    if (!renderer || renderer.revision !== revision) {
      const manifestPath = path.join(HERE, 'dist-server/client-manifest.json');
      renderer = {
        revision,
        module: await import('./dist-server/entry-server.mjs?rev=' + revision),
        manifest: fs.existsSync(manifestPath)
          ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
          : {},
      };
    }
    let html = fs
      .readFileSync(shellPath, 'utf8')
      .replace('<!--app-html-->', () =>
        renderer.module.renderPage(url.pathname + url.search, { ...data, language }),
      );
    html = renderHead(html, {
      language,
      seo: renderer.module.pageSeo(pathname, language, data),
      bootstrap: data,
      ...renderer.module.pageFiles(pathname, renderer.manifest),
    });
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Language': language,
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : html);
  }
  const handler = async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname;
    const gatewayVerified =
      gatewayToken &&
      secureCompare(String(req.headers['x-intake-gateway-key'] || ''), gatewayToken);
    if (gatewayToken && pathname.startsWith('/api/') && !gatewayVerified)
      return reply(res, 403, { error: 'Use the configured website gateway.' });
    const legacy = {
      '/affiliates': '/join',
      '/teams': '/join',
      '/payment-partners': '/join',
      '/merchants': '/find-a-partner',
      '/apply': ['affiliate', 'team', 'provider', 'regional'].includes(url.searchParams.get('role'))
        ? '/join'
        : '/find-a-partner',
    };
    if ((req.method === 'GET' || req.method === 'HEAD') && legacy[pathname]) {
      res.writeHead(308, { Location: legacy[pathname] + url.search });
      return res.end();
    }
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' mailto:",
    );
    if (['GET', 'HEAD'].includes(req.method) && pathname === '/health') {
      db.prepare('SELECT 1').get();
      if (req.method === 'HEAD') {
        res.writeHead(200, { 'Cache-Control': 'no-store' });
        return res.end();
      }
      return reply(res, 200, {
        status: 'ok',
        intake: 'durable',
        taxonomyVersion: 1,
        notifications: desk.notificationConfigured ? 'configured' : 'unconfigured',
      });
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/sitemap.xml') {
      const xml = growth.sitemap();
      if (!xml)
        return reply(res, 503, {
          error: 'Configure PUBLIC_SITE_URL to serve the production sitemap.',
        });
      res.writeHead(200, {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=300',
      });
      return res.end(req.method === 'HEAD' ? undefined : xml);
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/robots.txt') {
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      });
      return res.end(
        req.method === 'HEAD'
          ? undefined
          : 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /thread\nDisallow: /api/\nDisallow: /shell.html\n' +
              (growth.origin ? 'Sitemap: ' + growth.origin + '/sitemap.xml\n' : ''),
      );
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/feed.xml') {
      if (!growth.origin)
        return reply(res, 503, {
          error: 'Configure PUBLIC_SITE_URL to serve the production feed.',
        });
      const { escapeHtml } = await import('./growth/engine.mjs');
      const items = growth
        .articles()
        .slice(0, 30)
        .map(
          (g) =>
            `<item><title>${escapeHtml(g.title)}</title><link>${growth.origin}/knowledge/${g.slug}</link><guid isPermaLink="true">${growth.origin}/knowledge/${g.slug}</guid><description>${escapeHtml(g.summary)}</description><pubDate>${new Date(g.publishedAt).toUTCString()}</pubDate></item>`,
        )
        .join('');
      res.writeHead(200, {
        'Content-Type': 'application/rss+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      });
      return res.end(
        req.method === 'HEAD'
          ? undefined
          : `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>VlaDDoS Network — Partner field notes</title><link>${growth.origin}/knowledge</link><description>Payment partner preparation guides and checklists.</description>${items}</channel></rss>`,
      );
    }
    // The build shell is an internal rendering artifact, not a public duplicate homepage.
    if (pathname === '/__pages' || pathname.startsWith('/__pages/'))
      return reply(res, 404, { error: 'Not found' });
    if (pathname === '/shell.html') return reply(res, 404, { error: 'Not found' });
    const address = () => {
      const forwarded = req.headers['x-forwarded-for'];
      return (
        ((trustProxy || gatewayVerified) && typeof forwarded === 'string'
          ? forwarded.split(',')[0].trim()
          : '') ||
        req.socket.remoteAddress ||
        'unknown'
      );
    };
    // A requester's own thread. The key travels in a header, never in the address.
    if (pathname === '/api/thread') {
      if (req.method !== 'GET') return reply(res, 405, { error: 'Method not allowed.' });
      const key = 'thread:' + address();
      let rate = attempts.get(key);
      if (!rate || rate.until < Date.now()) rate = { count: 0, until: Date.now() + 3600000 };
      attempts.set(key, rate);
      if (rate.count >= 240)
        return reply(res, 429, { error: 'Too many requests. Please try again later.' });
      rate.count++;
      return reply(res, 200, desk.thread(String(req.headers['x-thread-key'] || '')));
    }
    // The workspace: sign-in by a code from an email, the threads an account holds and its
    // partner code. The session travels in a header, never in a cookie or the address.
    if (pathname === '/api/account' || pathname.startsWith('/api/account/')) {
      if (
        !['GET', 'HEAD'].includes(req.method) &&
        allowedOrigin &&
        req.headers.origin &&
        !acceptedOrigins.has(req.headers.origin)
      )
        return reply(res, 403, { error: 'This request origin is not allowed.' });
      const session = String(req.headers['x-account-session'] || '');
      const route = pathname.slice('/api/account'.length);
      try {
        if (route === '' && req.method === 'GET')
          return reply(res, 200, accounts.workspace(session));
        if (req.method !== 'POST') return reply(res, 405, { error: 'Method not allowed.' });
        if (route === '/code') {
          throttle('account-code', address(), 20);
          return reply(res, 200, await accounts.sendCode(await jsonBody(req)));
        }
        if (route === '/session') {
          throttle('account-session', address(), 60);
          return reply(res, 201, accounts.signIn(await jsonBody(req)));
        }
        if (route === '/threads')
          return reply(res, 200, accounts.link(session, await jsonBody(req)));
        if (route === '/partner')
          return reply(res, 201, accounts.partner(session, await jsonBody(req)));
        if (route === '/sign-out') return reply(res, 200, accounts.signOut(session));
        return reply(res, 404, { error: 'Not found' });
      } catch (error) {
        if (!error.status || (error.status >= 500 && !error.code)) throw error;
        return reply(res, error.status, {
          error: error.message,
          ...(error.code ? { code: error.code } : {}),
          ...(error.left !== undefined ? { left: error.left } : {}),
          ...(error.wait !== undefined ? { wait: error.wait } : {}),
        });
      }
    }
    if (pathname === '/api/opportunities' || pathname.startsWith('/api/admin/desk')) {
      if (
        !['GET', 'HEAD'].includes(req.method) &&
        allowedOrigin &&
        req.headers.origin &&
        !acceptedOrigins.has(req.headers.origin)
      )
        return reply(res, 403, { error: 'This request origin is not allowed.' });
      if (pathname.startsWith('/api/admin/desk')) {
        // Two doors need no key: one sends a code to the paired Telegram chat, the other takes it.
        if (req.method === 'POST' && pathname === '/api/admin/desk/enter/code') {
          // Fewer than the chat takes from everyone, so one stranger cannot use them all up.
          throttle('desk-code', address(), 8);
          return reply(res, 200, await access.sendCode(await jsonBody(req)));
        }
        if (req.method === 'POST' && pathname === '/api/admin/desk/enter') {
          throttle('desk-enter', address(), 30);
          return reply(res, 201, access.open(await jsonBody(req)));
        }
        const credential = credentialOf(req);
        if (!isOperator(credential)) return reply(res, 401, { error: 'Unauthorized' });
        if (req.method === 'POST' && pathname === '/api/admin/desk/leave')
          return reply(res, 200, access.close(credential, (await jsonBody(req)).others === true));
        if (req.method === 'GET' && pathname === '/api/admin/desk')
          return reply(res, 200, { ...desk.report(), otherSessions: access.others(credential) });
        const commercialItem = pathname.match(
          /^\/api\/admin\/desk\/commercial\/(claims|prospects|drafts)\/([a-f0-9-]{36})$/i,
        );
        if (commercialItem && req.method === 'PATCH') {
          const action = {
            claims: 'updateClaim',
            prospects: 'updateProspect',
            drafts: 'updateDraft',
          }[commercialItem[1]];
          return reply(res, 200, desk.commercial[action](commercialItem[2], await jsonBody(req)));
        }
        const commercialAction = pathname.match(
          /^\/api\/admin\/desk\/commercial\/(affiliates|claims|allocations|activations|payouts|costs|prospects|drafts|convert|schedules|recoveries|research|deliveries)$/,
        );
        if (commercialAction && req.method === 'POST') {
          const action = {
            affiliates: 'affiliate',
            claims: 'claim',
            allocations: 'allocation',
            activations: 'activate',
            payouts: 'payout',
            costs: 'cost',
            prospects: 'prospect',
            drafts: 'draft',
            convert: 'convert',
            schedules: 'schedule',
            recoveries: 'recover',
            research: 'research',
            deliveries: 'deliver',
          }[commercialAction[1]];
          return reply(res, 201, await desk.commercial[action](await jsonBody(req), desk.submit));
        }
        const item = pathname.match(
          /^\/api\/admin\/desk\/opportunities\/([a-f0-9-]{36})(\/notes)?$/i,
        );
        if (item) {
          if (req.method === 'GET' && !item[2]) return reply(res, 200, desk.detail(item[1]));
          if (req.method === 'PATCH' && !item[2])
            return reply(res, 200, desk.patch(item[1], await jsonBody(req)));
          if (req.method === 'POST' && item[2])
            return reply(res, 201, desk.note(item[1], await jsonBody(req)));
        }
        const revenueMatch = pathname.match(/^\/api\/admin\/desk\/revenue\/([a-f0-9-]{36})$/i);
        if (revenueMatch && req.method === 'PATCH')
          return reply(res, 200, desk.updateRevenue(revenueMatch[1], await jsonBody(req)));
        const intro = pathname.match(/^\/api\/admin\/desk\/introductions\/([a-f0-9-]{36})$/i);
        if (intro && req.method === 'PATCH')
          return reply(res, 200, desk.updateIntroduction(intro[1], await jsonBody(req)));
        if (req.method === 'POST') {
          const body = await jsonBody(req);
          if (pathname === '/api/admin/desk/introductions')
            return reply(res, 201, desk.introduce(body));
          if (pathname === '/api/admin/desk/agreements')
            return reply(res, 201, desk.agreement(body));
          if (pathname === '/api/admin/desk/revenue') return reply(res, 201, desk.revenue(body));
          if (pathname === '/api/admin/desk/merge') return reply(res, 200, desk.merge(body));
          if (pathname === '/api/admin/desk/notifications/telegram/start')
            return reply(res, 200, await desk.telegram.start());
          if (pathname === '/api/admin/desk/notifications/telegram/confirm')
            return reply(res, 200, await desk.telegram.confirm(body.code));
          if (pathname === '/api/admin/desk/notifications/telegram/test')
            return reply(res, 200, await desk.testAlert());
          if (pathname === '/api/admin/desk/notifications/retry') {
            await desk.retryAlerts();
            return reply(res, 200, desk.report().notifications);
          }
        }
        return reply(res, 405, { error: 'Method not allowed.' });
      }
      if (req.method !== 'POST') return reply(res, 405, { error: 'Method not allowed.' });
      const addr = address();
      const key = 'network:' + addr;
      let rate = attempts.get(key);
      if (!rate || rate.until < Date.now()) rate = { count: 0, until: Date.now() + 3600000 };
      attempts.set(key, rate);
      const body = await jsonBody(req);
      if (!desk.received(body.requestId)) durableLimit('opportunity', addr, 12);
      if (rate.count >= 12 && !desk.received(body.requestId))
        return reply(res, 429, { error: 'Too many requests. Please try again later.' });
      rate.count++;
      if (attempts.size > 5000)
        for (const [k, v] of attempts) if (v.until < Date.now()) attempts.delete(k);
      const result = desk.submit(body);
      return reply(res, result.replay ? 200 : 201, {
        reference: result.reference,
        status: 'received',
        ...(result.thread ? { thread: true } : {}),
      });
    }
    if (pathname.startsWith('/api/')) {
      if (
        pathname.startsWith('/api/admin/') &&
        !['GET', 'HEAD'].includes(req.method) &&
        allowedOrigin &&
        req.headers.origin &&
        !acceptedOrigins.has(req.headers.origin)
      )
        return reply(res, 403, { error: 'This request origin is not allowed.' });
      if (req.method === 'GET' && pathname === '/api/content')
        return reply(res, 200, growth.publicData(safeText(url.searchParams.get('article'), 100)));
      // A page opened, and a link out of the site pressed.
      if (req.method === 'POST' && (pathname === '/api/events' || pathname === '/api/clicks')) {
        // A reader who asks not to be tracked is not counted at all, in either.
        if (req.headers.dnt === '1' || req.headers['sec-gpc'] === '1')
          return reply(res, 200, { ok: true });
        if (
          (allowedOrigin && req.headers.origin && !acceptedOrigins.has(req.headers.origin)) ||
          /bot|crawler|spider/i.test(String(req.headers['user-agent'] || ''))
        )
          return reply(res, 200, { ok: true });
        const ip = address();
        const record = eventAttempts.get(ip) || { count: 0, until: Date.now() + 60000 };
        if (Date.now() > record.until) {
          record.count = 0;
          record.until = Date.now() + 60000;
        }
        record.count++;
        eventAttempts.set(ip, record);
        if (eventAttempts.size > 5000)
          for (const [key, value] of eventAttempts)
            if (value.until < Date.now()) eventAttempts.delete(key);
        if (record.count > 90) return reply(res, 429, { error: 'Too many events' });
        durableLimit('events', ip, 90, 60000);
        const body = await jsonBody(req);
        const attribution = cleanAttribution(body.attribution);
        if (pathname === '/api/clicks')
          growth.click(
            {
              path: safeText(body.path, 180),
              url: safeText(body.url, 500),
              program: safeText(body.program, 40),
              place: safeText(body.place, 40),
            },
            attribution,
          );
        else {
          growth.view(safeText(body.path, 180), attribution);
          // The first page of a visit names the partner whose link opened it.
          const partner = body.visit === true && desk.commercial.partnerCode(attribution.ref);
          if (partner) growth.referral(partner);
        }
        return reply(res, 200, { ok: true });
      }
      if (req.method === 'POST' && pathname === '/api/apply') {
        if (allowedOrigin && req.headers.origin && !acceptedOrigins.has(req.headers.origin))
          return reply(res, 403, { error: 'This request origin is not allowed.' });
        const body = await jsonBody(req);
        if (safeText(body.site, 80))
          return reply(res, 422, { error: 'Unable to accept this request.' });
        const requestKey = safeText(body.requestId, 75);
        if (!UUID.test(requestKey)) return reply(res, 400, { error: 'Invalid request ID.' });
        const existing = db
          .prepare('SELECT * FROM applications WHERE request_key = ?')
          .get(requestKey);
        if (typeof body.message === 'string' && body.message.trim().length > 1500)
          return reply(res, 422, { error: 'The introduction is limited to 1500 characters.' });
        if (existing) {
          const submitted = {
            role: safeText(body.role, 40),
            name: safeText(body.name),
            email: safeText(body.email).toLowerCase(),
            markets: [
              ...new Set(
                (Array.isArray(body.markets) ? body.markets : [])
                  .map((value) => safeText(value, 60))
                  .filter(Boolean),
              ),
            ].join(', '),
            company: safeText(body.company),
            telegram: safeText(body.telegram),
            size: safeText(body.size),
            methods: safeText(body.methods),
            volume: safeText(body.volume),
            experience: safeText(body.experience),
            message: safeText(body.message, 1500),
            category: safeText(body.category, 80),
          };
          if (Object.entries(submitted).some(([field, value]) => (existing[field] || '') !== value))
            return reply(res, 409, {
              error: 'This request ID was already used for different application details.',
            });
          return reply(res, 200, { reference: existing.reference });
        }
        const forwarded = req.headers['x-forwarded-for'];
        const addr =
          ((trustProxy || gatewayVerified) && typeof forwarded === 'string'
            ? forwarded.split(',')[0].trim()
            : '') ||
          req.socket.remoteAddress ||
          'unknown';
        durableLimit('legacy-application', addr, 8);
        let record = attempts.get(addr) || { count: 0, until: Date.now() + 3600000 };
        if (Date.now() > record.until) record = { count: 0, until: Date.now() + 3600000 };
        record.count++;
        attempts.set(addr, record);
        if (attempts.size > 5000)
          for (const [ip, value] of attempts) if (Date.now() > value.until) attempts.delete(ip);
        if (record.count > 8)
          return reply(res, 429, { error: 'Too many applications. Please try later.' });
        const role = safeText(body.role, 40),
          name = safeText(body.name),
          email = safeText(body.email).toLowerCase(),
          telegram = safeText(body.telegram);
        const rawMarkets = Array.isArray(body.markets) ? body.markets : [];
        const markets = [
          ...new Set(rawMarkets.map((value) => safeText(value, 60)).filter(Boolean)),
        ];
        if (
          !ROLES.has(role) ||
          name.length < 2 ||
          !markets.length ||
          rawMarkets.length > 10 ||
          markets.join('').length > 250 ||
          (email ? !/^\S+@\S+\.\S+$/.test(email) : !/^@[A-Za-z][A-Za-z0-9_]{4,31}$/.test(telegram))
        ) {
          return reply(res, 422, {
            error: 'Please complete the required fields with valid information.',
          });
        }
        const now = new Date().toISOString(),
          id = crypto.randomUUID();
        const reference =
          'VN-' +
          new Date().getUTCFullYear() +
          '-' +
          crypto.randomBytes(4).toString('hex').toUpperCase();
        db.prepare(
          `INSERT INTO applications (id, request_key, reference, created_at, updated_at, role, markets, name, company, email, telegram, size, methods, volume, experience, message, category, status, attribution)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ).run(
          id,
          requestKey,
          reference,
          now,
          now,
          role,
          markets.join(', '),
          name,
          safeText(body.company),
          email,
          safeText(body.telegram),
          safeText(body.size),
          safeText(body.methods),
          safeText(body.volume),
          safeText(body.experience),
          safeText(body.message, 1500),
          safeText(body.category, 80),
          'new',
          JSON.stringify(cleanAttribution(body.attribution)),
        );
        desk.legacyReceived(id);
        return reply(res, 201, { reference });
      }
      if (pathname.startsWith('/api/admin/')) {
        if (!isOperator(credentialOf(req))) return reply(res, 401, { error: 'Unauthorized' });
        if (req.method === 'GET' && pathname === '/api/admin/applications') {
          const items = db
            .prepare(
              'SELECT id, reference, created_at, role, markets, name, company, email, telegram, size, methods, volume, experience, message, category, status, attribution FROM applications ORDER BY created_at DESC LIMIT 500',
            )
            .all();
          return reply(res, 200, { items });
        }
        if (req.method === 'GET' && pathname === '/api/admin/growth') {
          const days = Number(url.searchParams.get('days'));
          return reply(res, 200, {
            ...growth.report(),
            traffic: growth.traffic([7, 30, 90].includes(days) ? days : 30),
          });
        }
        if (req.method === 'POST' && pathname === '/api/admin/growth/run') {
          // Return immediately; the durable run and its outcome appear in the operations report.
          void growth.run(true);
          return reply(res, 202, { accepted: true });
        }
        if (req.method === 'PATCH' && pathname === '/api/admin/growth') {
          const body = await jsonBody(req);
          if (typeof body.paused !== 'boolean')
            return reply(res, 422, { error: 'Expected a pause setting' });
          growth.pause(body.paused);
          return reply(res, 200, { ok: true });
        }
        const contentMatch = pathname.match(/^\/api\/admin\/growth\/articles\/([a-z0-9-]{1,100})$/);
        if (req.method === 'PATCH' && contentMatch) {
          const body = await jsonBody(req);
          const row = db
            .prepare('SELECT status FROM growth_articles WHERE slug=?')
            .get(contentMatch[1]);
          if (!row) return reply(res, 404, { error: 'Article not found' });
          if (body.status === 'published') {
            try {
              growth.publish(contentMatch[1], 'operator');
            } catch (error) {
              return reply(res, 422, { error: error.message });
            }
          } else if (body.status === 'archived')
            db.prepare('UPDATE growth_articles SET status=? WHERE slug=?').run(
              'archived',
              contentMatch[1],
            );
          else return reply(res, 422, { error: 'Unknown publication state' });
          return reply(res, 200, { ok: true });
        }
        const match = pathname.match(/^\/api\/admin\/applications\/([a-f0-9-]{36})$/i);
        if (req.method === 'PATCH' && match) {
          const body = await jsonBody(req),
            next = safeText(body.status, 40);
          if (!STATUSES.has(next)) return reply(res, 422, { error: 'Unknown status' });
          const current = db.prepare('SELECT status FROM applications WHERE id = ?').get(match[1]);
          if (!current) return reply(res, 404, { error: 'Application not found' });
          db.exec('BEGIN IMMEDIATE');
          try {
            const now = new Date().toISOString();
            db.prepare('UPDATE applications SET status = ?, updated_at = ? WHERE id = ?').run(
              next,
              now,
              match[1],
            );
            db.prepare(
              'INSERT INTO audit_log(application_id, at, from_status, to_status) VALUES (?,?,?,?)',
            ).run(match[1], now, current.status, next);
            desk.syncLegacyStatus(match[1], next);
            db.exec('COMMIT');
          } catch (error) {
            db.exec('ROLLBACK');
            throw error;
          }
          return reply(res, 200, { ok: true });
        }
      }
      return reply(res, 404, { error: 'Not found' });
    }
    if (req.method === 'GET' || req.method === 'HEAD') return publicPage(req, res, url);
    return reply(res, 405, { error: 'Method not allowed' });
  };
  const server = http.createServer((req, res) => {
    Promise.resolve(handler(req, res)).catch((error) => {
      if (!error.status || error.status >= 500)
        console.error('network_request_failed', {
          route: String(req.url || '').split('?')[0],
          code: error.code || error.name || 'unknown',
          operation: error.operation || 'request',
          detail: String(error.message || '')
            .replace(/[A-Za-z0-9_-]{32,}/g, '[redacted]')
            .slice(0, 300),
        });
      if (!res.headersSent)
        reply(res, error.status || 500, { error: error.status ? error.message : 'Server error' });
      else res.destroy();
    });
  });
  if (!managed) growth.start();
  server.flushNotifications = () => desk.flush();
  server.runOperations = async () => {
    await desk.flush();
    await growth.run(true);
  };
  let cleanup;
  server.shutdown = () =>
    (cleanup ||= Promise.all([growth.stop(), desk.stop()]).finally(() => db.close()));
  server.on('close', () => void server.shutdown());
  return server;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const envFile = path.join(HERE, '.env');
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  const port = Number(process.env.PORT || 3000),
    host = process.env.HOST || '0.0.0.0';
  const server = createApp({ growthEnabled: process.env.GROWTH_ENABLED !== '0' });
  server.listen(port, host, () =>
    process.stdout.write(`VlaDDoS Network running on http://${host}:${port}\n`),
  );
  ['SIGTERM', 'SIGINT'].forEach((signal) => process.on(signal, () => server.close()));
}
