import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { createApp, openDatabase } from '../server.mjs';
import { createDesk, validateOpportunity } from '../operations/desk.mjs';
import taxonomy from '../shared/taxonomy.json' with { type: 'json' };
import providerCatalog from '../shared/provider-fit-catalog.json' with { type: 'json' };
import paymentRails from '../shared/payment-rails.json' with { type: 'json' };
import { compareProviders, providerEvidence } from '../src/providerFit.ts';
const token = 'network-test-operator-key-2026';
const headers = { 'Content-Type': 'application/json', Origin: 'https://network.example' };
const auth = { ...headers, Authorization: 'Bearer ' + token };
const body = (side = 'offer', more = {}) => ({
  requestId: crypto.randomUUID(),
  side,
  industry: 'payments',
  countries: ['mozambique'],
  capabilities: ['local-methods', 'settlement'],
  methods: ['M-Pesa', 'e-Mola', 'Bank transfers'],
  settlementCurrencies: ['MZN'],
  companyType: 'local-partner',
  targetType: 'psp',
  company: 'Local partner',
  contact: crypto.randomUUID() + '@example.com',
  message: 'Mozambique local payment methods. Seeking international PSP relationships.',
  consent: true,
  ...more,
});
async function fixture(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'vladdos-network-'));
  const dbPath = path.join(dir, 'partners.sqlite');
  const server = createApp({
    dbPath,
    adminToken: token,
    allowedOrigin: 'https://network.example',
    publicSiteUrl: 'https://network.example',
    ...options,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = async (url, method = 'GET', payload, priv = true) => {
    const response = await fetch(base + url, {
      method,
      headers: priv ? auth : headers,
      body: payload ? JSON.stringify(payload) : undefined,
    });
    let data;
    try {
      data = await response.json();
    } catch {
      data = {};
    }
    return { status: response.status, data };
  };
  return { base, dbPath, request };
}
const send = (f, payload) => f.request('/api/opportunities', 'POST', payload, false);
const report = async (f) => (await f.request('/api/admin/desk')).data;
const qualify = (f, id, extra = {}) =>
  f.request('/api/admin/desk/opportunities/' + id, 'PATCH', {
    status: 'qualified',
    verification: 'verified',
    evidence: 'Entity documents and operating responsibility reviewed; sharing permission on file.',
    share_consent: true,
    ...extra,
  });
test('Mozambique compares public providers in three languages and accepts a Portuguese brief', async (t) => {
  const fixtureSite = await fixture(t);
  for (const language of ['en', 'ru', 'pt']) {
    const route = '/markets/mozambique' + (language === 'en' ? '' : '?lang=' + language);
    const response = await fetch(fixtureSite.base + route);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${language}"`));
    assert.ok(html.includes(`rel="canonical" href="https://network.example${route}"`));
    assert.match(html, /hreflang="pt-MZ"/);
    assert.match(html, /ClicPay.*PaySuite.*ePay/s);
    assert.match(html, /id="mozambique-brief"/);
  }
  const pt = fs.readFileSync(path.join('dist', '__pages/pt/markets/mozambique/index.html'), 'utf8');
  assert.match(pt.replace(/<!-- -->|<\/?em>/g, ''), /Compare três fornecedores de pagamentos/);
  const sitemap = await (await fetch(fixtureSite.base + '/sitemap.xml')).text();
  assert.match(sitemap, /mozambique\?lang=pt<\/loc><lastmod>2026-12-05<\/lastmod>/);
  const response = await send(
    fixtureSite,
    body('need', {
      language: 'pt',
      attribution: { entry: 'mozambique-brief', landing: '/markets/mozambique' },
    }),
  );
  assert.equal(response.status, 201);
  const entry = (await report(fixtureSite)).opportunities[0];
  assert.equal(entry.profile.language, 'pt');
  assert.equal(entry.attribution.entry, 'mozambique-brief');
});
test('one taxonomy keeps industries, participant types, countries, capabilities and local methods distinct', () => {
  assert.equal(new Set(taxonomy.countries.map((c) => c.id)).size, taxonomy.countries.length);
  for (const c of taxonomy.countries) assert.ok(taxonomy.regions.some((r) => r.id === c.region));
  const p = validateOpportunity(body('offer', { companyType: '' }));
  assert.equal(p.companyType, 'local-partner');
  assert.deepEqual(p.settlementCurrencies, ['MZN']);
  assert.equal(p.targetType, 'psp');
  assert.throws(() => validateOpportunity(body('offer', { countries: ['M-Pesa'] })), /catalogue/);
  assert.throws(() => validateOpportunity(body('offer', { methods: ['UPI'] })), /catalogue/);
  assert.throws(() => validateOpportunity(body('offer', { consent: false })), /privacy/);
});
test('Mozambique supply persists, retries are idempotent, contact deduplication is conservative, and the public API stays private', async (t) => {
  const f = await fixture(t);
  const payload = body();
  const first = await send(f, payload);
  assert.equal(first.status, 201);
  assert.match(first.data.reference, /^VN-\d{4}-[A-F0-9]{10}$/);
  assert.equal((await send(f, payload)).data.reference, first.data.reference);
  assert.equal((await send(f, { ...payload, message: 'Changed' })).status, 409);
  await send(f, { ...payload, requestId: crypto.randomUUID(), message: 'A second scoped offer' });
  let data = await report(f);
  assert.equal(data.opportunities.length, 2);
  assert.equal(data.companies.length, 1);
  assert.equal(data.opportunities[0].verification, 'unverified');
  assert.deepEqual(data.opportunities[0].profile.methods, ['Bank transfers', 'M-Pesa', 'e-Mola']);
  assert.equal((await f.request('/api/admin/desk', 'GET', undefined, false)).status, 401);
  const pub = await (await fetch(f.base + '/api/content')).text();
  assert.ok(!pub.includes(payload.contact));
  assert.ok(!pub.includes(first.data.reference));
  const bad = await fetch(f.base + '/api/opportunities', {
    method: 'POST',
    headers: { ...headers, Origin: 'https://other.example' },
    body: JSON.stringify(body()),
  });
  assert.equal(bad.status, 403);
  const db = new DatabaseSync(f.dbPath);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM notification_outbox').get().n, 2);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM opportunities').get().n, 2);
  db.close();
});
test('matching uses actual qualified opposite sides and requires bilateral permission; expiry and closed records are excluded', async (t) => {
  const f = await fixture(t);
  await send(f, body());
  await send(f, body('need', { companyType: 'psp', targetType: 'local-partner' }));
  let r = await report(f);
  const supply = r.opportunities.find((o) => o.side === 'offer'),
    demand = r.opportunities.find((o) => o.side === 'need');
  let d = (await f.request('/api/admin/desk/opportunities/' + demand.id)).data;
  assert.equal(d.candidates.length, 0);
  assert.equal((await qualify(f, supply.id)).status, 200);
  assert.equal((await qualify(f, demand.id, { share_consent: false })).status, 200);
  d = (await f.request('/api/admin/desk/opportunities/' + demand.id)).data;
  assert.equal(d.candidates.length, 1);
  const intro = {
    demandId: demand.id,
    supplyId: supply.id,
    evidence: 'Scope and bilateral permissions confirmed in the correspondence.',
  };
  assert.equal((await f.request('/api/admin/desk/introductions', 'POST', intro)).status, 422);
  await qualify(f, demand.id);
  const result = await f.request('/api/admin/desk/introductions', 'POST', intro);
  assert.equal(result.status, 201);
  assert.equal(
    (await f.request('/api/admin/desk/introductions', 'POST', intro)).data.id,
    result.data.id,
  );
  await qualify(f, supply.id, { expires_at: '2020-01-01' });
  assert.equal(
    (await f.request('/api/admin/desk/opportunities/' + demand.id)).data.candidates.length,
    0,
  );
  await qualify(f, supply.id, { expires_at: '', status: 'closed' });
  assert.equal(
    (await f.request('/api/admin/desk/opportunities/' + demand.id)).data.candidates.length,
    0,
  );
});
test('agreement attribution, dates and evidenced revenue remain separate from proposed introductions and forecasts', async (t) => {
  const f = await fixture(t);
  await send(f, body());
  await send(f, body('need', { companyType: 'psp', targetType: 'local-partner' }));
  const r = await report(f),
    s = r.opportunities.find((o) => o.side === 'offer'),
    d = r.opportunities.find((o) => o.side === 'need');
  await qualify(f, s.id);
  await qualify(f, d.id);
  const intro = (
    await f.request('/api/admin/desk/introductions', 'POST', {
      demandId: d.id,
      supplyId: s.id,
      evidence: 'Permissions confirmed by both parties before introduction.',
    })
  ).data;
  const agreement = {
    introductionId: intro.id,
    model: 'revenue-share',
    terms: 'Contracted eligible net fees; payer PSP; monthly statements; exclusions as signed.',
    attribution: 'Introducer and new account accepted by PSP in signed schedule.',
    currency: 'USD',
    rateBps: 100,
    startsOn: '2026-01-01',
    endsOn: '2026-12-31',
    evidence: 'Signed agreement REF-TEST-2026 (fixture only)',
  };
  assert.equal((await f.request('/api/admin/desk/agreements', 'POST', agreement)).status, 422);
  await f.request('/api/admin/desk/introductions/' + intro.id, 'PATCH', {
    status: 'introduced',
    evidence: 'Bilateral introduction completed and acknowledged, fixture only.',
  });
  const a = await f.request('/api/admin/desk/agreements', 'POST', agreement);
  assert.equal(a.status, 201);
  const amount = {
    agreementId: a.data.id,
    period: '2026-10',
    amountMinor: 12345,
    currency: 'USD',
    status: 'due',
    evidence: 'Statement fixture 2026-10-001',
  };
  const entry = await f.request('/api/admin/desk/revenue', 'POST', amount);
  assert.equal(entry.status, 201);
  assert.equal((await f.request('/api/admin/desk/revenue', 'POST', amount)).data.id, entry.data.id);
  assert.equal(
    (await f.request('/api/admin/desk/revenue', 'POST', { ...amount, currency: 'EUR' })).status,
    422,
  );
  assert.equal(
    (await f.request('/api/admin/desk/revenue', 'POST', { ...amount, period: '2027-01' })).status,
    422,
  );
  assert.equal(
    (await f.request('/api/admin/desk/revenue', 'POST', { ...amount, amountMinor: 1.5 })).status,
    422,
  );
  await f.request('/api/admin/desk/revenue/' + entry.data.id, 'PATCH', {
    status: 'received',
    evidence: 'Bank receipt fixture 2026-10-001',
  });
  assert.equal((await f.request('/api/admin/desk/revenue', 'POST', amount)).data.id, entry.data.id);
  assert.equal(
    (await f.request('/api/admin/desk/revenue', 'POST', { ...amount, amountMinor: 100 })).status,
    409,
  );
  const totals = (await report(f)).totals;
  assert.deepEqual(totals, [{ currency: 'USD', status: 'received', amount_minor: 12345 }]);
});
test('qualification and history commit atomically; failed audit leaves verification unchanged', async (t) => {
  const f = await fixture(t);
  await send(f, body());
  const item = (await report(f)).opportunities[0];
  const db = new DatabaseSync(f.dbPath);
  db.exec(
    "CREATE TRIGGER fail_desk_event BEFORE INSERT ON desk_events BEGIN SELECT RAISE(FAIL,'test audit failure'); END;",
  );
  assert.equal((await qualify(f, item.id)).status, 500);
  const after = (await report(f)).opportunities[0];
  assert.equal(after.verification, 'unverified');
  assert.equal(after.status, 'new');
  db.close();
});
test('additive migration preserves original applications and imports them as unclassified, unverified records', async (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'vladdos-migrate-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const dbPath = path.join(dir, 'data.sqlite');
  let db = openDatabase(dbPath);
  db.prepare(
    'INSERT INTO applications(id,request_key,reference,created_at,updated_at,role,markets,name,email) VALUES(?,?,?,?,?,?,?,?,?)',
  ).run(
    'legacy-id',
    'legacy-key',
    'PAN-LEGACY-42',
    '2026-01-01',
    '2026-01-01',
    'provider',
    'Ghana',
    'Existing contact',
    'old@example.com',
  );
  const before = db.prepare('SELECT * FROM applications').all();
  let desk = createDesk(db);
  assert.equal(desk.report().opportunities[0].side, 'unclassified');
  assert.equal(desk.report().opportunities[0].verification, 'unverified');
  await desk.stop();
  db.close();
  db = openDatabase(dbPath);
  desk = createDesk(db);
  assert.equal(desk.report().opportunities.length, 1);
  assert.deepEqual(db.prepare('SELECT * FROM applications').all(), before);
  await desk.stop();
  db.close();
});
test('notification failures persist and recover with no contact data in webhook payloads', async (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'vladdos-outbox-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const db = openDatabase(path.join(dir, 'data.sqlite'));
  let calls = [];
  let fail = true;
  const options = {
    notificationUrl: 'https://receiver.example/hook',
    notificationSecret: 'fixture-secret',
    send: async (url, init) => {
      calls.push(init);
      if (fail) throw new Error('Temporary failure');
      return { ok: true };
    },
  };
  let desk = createDesk(db, options);
  const p = body();
  desk.submit(p);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(desk.report().notifications.failed, 1);
  await desk.stop();
  fail = false;
  db.exec("UPDATE notification_outbox SET next_at='2000-01-01',lease_until=''");
  desk = createDesk(db, options);
  await desk.flush();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(desk.report().notifications.pending, 0);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].headers['Idempotency-Key'], calls[1].headers['Idempotency-Key']);
  assert.ok(!calls[0].body.includes(p.contact));
  await desk.stop();
  db.close();
});
test('bilingual SSR, market deep links, permanent legacy redirects and privacy controls are indexable and coherent', async (t) => {
  const f = await fixture(t);
  for (const route of [
    '/',
    '/network',
    '/industries',
    '/markets/mozambique',
    '/find-a-partner',
    '/join',
  ]) {
    const r = await fetch(f.base + route + '?lang=ru');
    const html = await r.text();
    assert.equal(r.status, 200);
    assert.match(html, /<html lang="ru"/);
    assert.match(html, /hreflang="en"/);
    assert.match(html, /VlaDDoS Network/);
    assert.doesNotMatch(html, /Private Affiliate Network|PAN —/);
  }
  const legacy = await fetch(f.base + '/apply?role=provider&market=ghana&lang=ru', {
    redirect: 'manual',
  });
  assert.equal(legacy.status, 308);
  assert.equal(legacy.headers.get('location'), '/join?role=provider&market=ghana&lang=ru');
  const admin = await fetch(f.base + '/admin');
  assert.match(await admin.text(), /noindex/);
  assert.match(admin.headers.get('content-security-policy'), /frame-ancestors 'none'/);
});
test('market filters and brief prefills preserve the prerendered markup before hydration', async () => {
  const { renderPage } = await import('../dist-server/entry-server.mjs');
  for (const [route, scope] of [
    ['/markets', 'region=asia&q=Thailand'],
    ['/payment-provider-rfp', 'country=brazil'],
    [
      '/find-a-partner',
      'companyType=merchant&industry=commerce&country=brazil&capabilities=collections',
    ],
    ['/join', 'role=provider&market=ghana&capabilities=settlement'],
  ]) {
    for (const lang of ['en', 'ru']) {
      const url = `${route}?lang=${lang}`;
      assert.equal(renderPage(`${url}&${scope}`), renderPage(url), url);
    }
  }
});
test('Vercel gateway fails closed without a durable service and only forwards allowlisted paths', async () => {
  const { default: gateway } = await import('../api/service.mjs');
  const oldOrigin = process.env.INTAKE_SERVICE_ORIGIN,
    oldToken = process.env.INTAKE_GATEWAY_TOKEN,
    originalFetch = globalThis.fetch;
  const run = async (req) => {
    const result = { statusCode: 200, headers: {}, body: '' };
    await gateway(req, {
      set statusCode(v) {
        result.statusCode = v;
      },
      setHeader(k, v) {
        result.headers[k] = v;
      },
      end(b = '') {
        result.body = String(b);
      },
    });
    return result;
  };
  try {
    delete process.env.INTAKE_SERVICE_ORIGIN;
    let r = await run({
      url: '/api/service?_route=/api/opportunities',
      method: 'POST',
      headers: {},
      body: {},
    });
    assert.equal(r.statusCode, 503);
    assert.match(r.body, /No enquiry has been saved/);
    const library = { url: '/api/service?_route=/knowledge&lang=ru', headers: {} };
    r = await run({ ...library, method: 'GET' });
    assert.equal(r.statusCode, 200);
    assert.equal(r.headers['Content-Language'], 'ru');
    assert.match(r.body, /href="\/knowledge\/payment-partner-evaluation\?lang=ru"/);
    r = await run({ ...library, method: 'HEAD' });
    assert.equal(r.statusCode, 200);
    assert.equal(r.body, '');
    process.env.INTAKE_SERVICE_ORIGIN = 'https://backend.example';
    process.env.INTAKE_GATEWAY_TOKEN = 'gateway-test-secret-at-least-32-characters';
    r = await run({
      url: '/api/service?_route=https://attacker.example',
      method: 'GET',
      headers: {},
    });
    assert.equal(r.statusCode, 404);
    let sent;
    globalThis.fetch = async (url, init) => {
      sent = { url: String(url), ...init };
      return new Response(JSON.stringify({ reference: 'VN-2026-AAAAAAAAAA' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    r = await run({
      url: '/api/service?_route=/api/opportunities',
      method: 'POST',
      headers: { origin: 'https://network.example', 'x-vercel-forwarded-for': '192.0.2.1' },
      body: { side: 'offer' },
    });
    assert.equal(r.statusCode, 201);
    assert.equal(r.headers['Cache-Control'], 'no-store');
    assert.equal(sent.url, 'https://backend.example/api/opportunities');
    assert.equal(
      sent.headers['x-intake-gateway-key'],
      'gateway-test-secret-at-least-32-characters',
    );
    assert.equal(sent.headers['x-forwarded-for'], '192.0.2.1');
    globalThis.fetch = async (url) => {
      assert.equal(String(url), 'https://backend.example/knowledge?lang=ru');
      return new Response(
        '<a href="/knowledge/mpesa-daraja-integration-brief?lang=ru">M-Pesa</a>',
        {
          headers: { 'Content-Type': 'text/html', 'Content-Language': 'ru' },
        },
      );
    };
    r = await run({ ...library, method: 'GET' });
    assert.match(r.body, /mpesa-daraja-integration-brief/);
    globalThis.fetch = async () => {
      throw new Error('Unreachable');
    };
    r = await run({ ...library, method: 'GET' });
    assert.equal(r.statusCode, 200);
    assert.match(r.body, /href="\/knowledge\/payment-partner-evaluation\?lang=ru"/);
    r = await run({ url: '/api/service?_route=/health', method: 'GET', headers: {} });
    assert.equal(r.statusCode, 503);
    assert.match(r.body, /Receipt is not confirmed/);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldOrigin === undefined) delete process.env.INTAKE_SERVICE_ORIGIN;
    else process.env.INTAKE_SERVICE_ORIGIN = oldOrigin;
    if (oldToken === undefined) delete process.env.INTAKE_GATEWAY_TOKEN;
    else process.env.INTAKE_GATEWAY_TOKEN = oldToken;
  }
});
test('scope refinement invalidates verification and sharing permission until the new scope is reviewed', async (t) => {
  const f = await fixture(t);
  await send(f, body());
  const item = (await report(f)).opportunities[0];
  await qualify(f, item.id);
  const result = await f.request('/api/admin/desk/opportunities/' + item.id, 'PATCH', {
    profile: {
      side: 'offer',
      industry: 'payments',
      countries: ['kenya'],
      capabilities: ['local-methods'],
      companyType: 'local-partner',
      targetType: 'psp',
    },
  });
  assert.equal(result.status, 200);
  assert.equal(result.data.status, 'review');
  assert.equal(result.data.verification, 'unverified');
  assert.equal(result.data.share_consent, 0);
  assert.deepEqual(result.data.profile.countries, ['kenya']);
});

test('legacy brief URLs and drafts retain countries, sector and relevant methods during the brand migration', async () => {
  const { scopeFromParams, scopeFromLegacy } = await import('../src/network.ts');
  const scope = scopeFromParams(
    new URLSearchParams('markets=ghana,india&category=Exchange&methods=Mobile+Money,UPI,M-Pesa'),
  );
  assert.deepEqual(scope.countries, ['ghana', 'india']);
  assert.equal(scope.industry, 'exchange');
  assert.deepEqual(scope.methods, ['Mobile Money', 'UPI']);
  assert.deepEqual(
    scopeFromLegacy({
      markets: ['Ghana', 'India'],
      category: 'Exchange',
      methods: 'Mobile Money, UPI',
    }),
    scope,
  );
  const homeBrief = scopeFromParams(
    new URLSearchParams('industry=payments&markets=mozambique&capabilities=local-methods,invalid'),
  );
  assert.equal(homeBrief.industry, 'payments');
  assert.deepEqual(homeBrief.countries, ['mozambique']);
  assert.deepEqual(homeBrief.capabilities, ['local-methods']);
});

test('static hosting keeps EN/RU documents behind public routes so filesystem precedence cannot shadow language selection', () => {
  const dist = path.resolve('dist');
  assert.equal(
    fs.existsSync(path.join(dist, 'index.html')),
    false,
    'root index would shadow the RU rewrite',
  );
  for (const route of ['', 'join', 'markets/mozambique', 'payment-provider-rfp']) {
    assert.equal(
      fs.existsSync(path.join(dist, route, 'index.html')),
      false,
      'public route must be resolved through the language rewrite',
    );
    const en = fs.readFileSync(path.join(dist, '__pages/en', route, 'index.html'), 'utf8');
    const ru = fs.readFileSync(path.join(dist, '__pages/ru', route, 'index.html'), 'utf8');
    assert.match(en, /<html lang="en"/);
    assert.match(ru, /<html lang="ru"/);
    assert.match(ru, /hreflang="en"/);
    assert.match(ru, /href="https:\/\/www.vladdos.com/);
  }
});

test('the localized RFP is linked, indexable and delivers the worksheet in the initial document', async (t) => {
  const { base } = await fixture(t);
  const [page, market, library, sitemap] = await Promise.all([
    fetch(base + '/payment-provider-rfp?country=brazil&lang=ru'),
    fetch(base + '/markets/brazil?lang=ru'),
    fetch(base + '/knowledge'),
    fetch(base + '/sitemap.xml'),
  ]);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Шаблон RFP для платёжного провайдера/);
  assert.match(html, /Пример сравнения двух предложений по\sPix/);
  assert.match(html, /rel="canonical" href="https:\/\/[^"/?]+\/payment-provider-rfp\?lang=ru"/);
  const worksheet = html.match(
    /href="data:text\/plain;charset=utf-8,([^"]+)" download="psp-rfp-template-ru.txt"/,
  );
  assert.ok(worksheet);
  assert.match(decodeURIComponent(worksheet[1]), /Объём|Месячный оборот/);
  assert.match(await market.text(), /href="\/payment-provider-rfp\?country=brazil&amp;lang=ru"/);
  assert.match(await library.text(), /href="\/payment-provider-rfp"/);
  const xml = await sitemap.text();
  assert.match(xml, /\/payment-provider-rfp<\/loc>/);
  assert.match(xml, /\/payment-provider-rfp\?lang=ru<\/loc>/);
  assert.doesNotMatch(xml, /\/payment-provider-rfp\?country/);
});

test('public editorial pages prerender provider checks, route planner and partner entries', async (t) => {
  const f = await fixture(t);
  const html = await (await fetch(f.base + '/')).text();
  // The cover is printed before the stage draws it: the boy at his wheel over the cloth.
  assert.match(html, /assets\/film\/cover-group.webp/);
  assert.match(html, /<h1 id="hero-title"/);
  assert.match(html, /Who would you/);
  assert.match(html, /class="vn-letter"/);
  assert.match(html, /href="\/payment-provider-fit"/);
  assert.match(html, /href="\/tools#forge"/);
  assert.match(html, /class="tools-index"/);
  // The home page lists the six tools; the tools themselves stay on their pages.
  assert.equal(html.match(/class="suite-card"/g)?.length, 6);
  assert.doesNotMatch(html, /id="deal"|class="tools-route"/);
  assert.doesNotMatch(html, /home-intention|data-intent=|I NEED|I OFFER/);
  const tools = await (await fetch(f.base + '/tools')).text();
  assert.match(tools, /href="\/payment-provider-fit\/india-upi"/);
  assert.match(tools, /href="\/payment-provider-fit\/kenya-mpesa"/);
  // The route planner is open on the page, under the same list of six that opens it.
  assert.equal(tools.match(/class="suite-card"/g)?.length, 6);
  // A drawn plate is heavy: the page comes with the first, and the list asks for the others.
  const plates = tools.match(/<div class="tools-plate">[\s\S]*?<\/div>/)?.[0] ?? '';
  assert.equal(plates.match(/<img /g)?.length, 6);
  assert.equal(plates.match(/ src="/g)?.length, 1);
  assert.match(tools, /href="#forge"/);
  assert.match(tools, /<div id="exchange" class="tools-route">/);
  assert.match(tools, /id="forge"/);
  assert.match(tools, /Example route/);
  assert.match(tools, /Trace the funds to the account/);
  assert.match(html, /\/join/);
  assert.doesNotMatch(html, /Private Affiliate Network|PAN \//);
  const footer = html.match(/<footer class="counter-footer[\s\S]*?<\/footer>/)?.[0] ?? '';
  assert.match(footer, /href="mailto:hello@vladdos\.com"/);
  assert.doesNotMatch(footer, /v1addos/i);
  const markets = await (await fetch(f.base + '/markets')).text();
  assert.match(markets, /class="pg-region-tabs"/);
  assert.match(markets, /class="pg-market" href="\/markets\/brazil"/);
  assert.match(markets, /aria-label="Search countries"/);
  assert.match(markets, /\/markets\/mozambique/);
  const about = await (await fetch(f.base + '/about')).text();
  assert.match(about, /class="pg-statement"/);
  assert.match(about, /class="pg-principles"/);
  assert.match(about, /assets\/pages\/about\.webp/);
  const contact = await (await fetch(f.base + '/contact')).text();
  assert.match(contact, /href="mailto:hello@vladdos.com"/);
  assert.match(contact, /assets\/editorial\/contact.webp/);
});

test('pages arrive styled, preload the faces of their language and share a 1.91:1 card', async (t) => {
  const { base } = await fixture(t);
  const read = (lang, route) =>
    fs.readFileSync(path.join('dist', '__pages', lang, route, 'index.html'), 'utf8');
  const stylesheets = (html) =>
    [...html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g)].map((match) => match[1]);
  // A page whose code loads on demand links its own stylesheet, in static and server HTML alike.
  for (const html of [read('en', 'tools'), await (await fetch(base + '/tools?lang=ru')).text()])
    assert.ok(stylesheets(html).some((href) => /\/assets\/Tools-[\w-]+\.css$/.test(href)));
  assert.ok(!stylesheets(read('en', '')).some((href) => href.includes('/Tools-')));
  // Its code is named in the same head, and every script waits behind the words and the cover.
  const scripts = (html) =>
    [...html.matchAll(/<(?:script type="module"|link rel="modulepreload")[^>]*>/g)]
      .concat([...html.matchAll(/<(?:script|link) fetchpriority="low"[^>]*>/g)])
      .map(([tag]) => tag);
  for (const [route, chunk] of [
    ['tools', /\/assets\/Tools-[\w-]+\.js/],
    ['markets/brazil', /\/assets\/Country-[\w-]+\.js/],
  ])
    assert.ok(
      scripts(read('ru', route)).some((tag) => chunk.test(tag)),
      `${route} names its code`,
    );
  for (const tag of scripts(read('en', 'tools'))) assert.match(tag, /fetchpriority="low"/);
  assert.equal(
    fs.existsSync(path.join('dist', '.vite')),
    false,
    'the build manifest stays private',
  );
  // Each language preloads the faces its cover is set in, and only those.
  const fonts = (html) =>
    [...html.matchAll(/<link rel="preload" as="font"[^>]*href="([^"]+)"/g)]
      .map((match) => match[1])
      .join(' ');
  assert.match(fonts(read('en', '')), /bodoni-moda-latin-wght-normal/);
  assert.doesNotMatch(fonts(read('en', '')), /cormorant/);
  assert.match(fonts(read('ru', '')), /cormorant-garamond-cyrillic-600-normal/);
  assert.match(fonts(read('ru', '')), /cormorant-garamond-latin-600-normal/);
  assert.match(fonts(read('ru', '')), /manrope-cyrillic/);
  assert.doesNotMatch(fonts(read('ru', '')), /bodoni/);
  assert.doesNotMatch(read('ru', '') + read('en', ''), /data-font-lang/);
  // Phones get a lighter cover plate; wider screens keep the full one.
  const home = read('en', '');
  assert.match(home, /<source media="\(max-width: 740px\)" srcSet="[^"]*cover-tall-s\.webp"/);
  const plates = [...home.matchAll(/<link rel="preload"[^>]*as="image"[^>]*>/g)].map(
    ([tag]) => tag,
  );
  assert.ok(plates.length > 0);
  // Every plate is asked for only by the window that prints it.
  for (const tag of plates) assert.match(tag, /media="\((?:max-width: 740px|min-width: 741px)\)/);
  assert.equal(plates.filter((tag) => tag.includes('media="(max-width: 740px)"')).length, 1);
  assert.ok(
    fs.statSync('public/assets/film/cover-tall-s.webp').size <
      fs.statSync('public/assets/film/cover-tall.webp').size,
  );
  // Link previews use a card of the shape they crop to, with its size and a description. A page with
  // a drawn cover shares a card cut from that plate; the rest share the home card, whose headline is
  // in the reader's language.
  const cards = {
    '': 'share/home',
    network: 'share/network',
    markets: 'share/markets',
    'markets/brazil': 'share/markets',
    about: 'share/about',
    industries: 'share/industries',
    knowledge: 'share/knowledge',
    'knowledge/payment-partner-evaluation': 'share/knowledge',
    'payment-provider-rfp': 'share/rfp',
    'payment-fee-calculator': 'share/fees',
    'payment-provider-fit': 'share/provider-fit',
    contact: 'share/home',
  };
  for (const lang of ['en', 'ru']) {
    for (const [route, card] of Object.entries(cards)) {
      const html = read(lang, route);
      const own = lang === 'ru' && card === 'share/home' ? 'share/home-ru' : card;
      const image = `https://www.vladdos.com/assets/${own}.jpg`;
      assert.ok(html.includes(`<meta property="og:image" content="${image}"/>`), route);
      assert.ok(html.includes(`<meta name="twitter:image" content="${image}"/>`), route);
      assert.match(
        html,
        /<meta property="og:image:width" content="1200"\/><meta property="og:image:height" content="630"\/>/,
      );
      assert.match(html, /<meta property="og:image:alt" content="VlaDDoS Network: [^"]+"\/>/);
    }
  }
  for (const card of new Set([...Object.values(cards), 'share/home-ru'])) {
    assert.ok(fs.existsSync(path.join('dist', 'assets', card + '.jpg')), card);
  }
});

test('every public page keeps its search title and description within what results show', () => {
  const pages = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name === 'index.html') pages.push(file);
    }
  };
  walk(path.join('dist', '__pages'));
  assert.ok(pages.length > 70);
  const decode = (text) =>
    text.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#x27;', "'");
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    if (/<meta\s+name="robots"\s+content="[^"]*noindex/.test(html)) continue;
    const title = decode(html.match(/<title>([^<]*)<\/title>/)[1]);
    const description = decode(html.match(/<meta\s+name="description"\s+content="([^"]*)"/)[1]);
    assert.ok(title.length <= 60, `${file}: ${title.length} characters in "${title}"`);
    assert.ok(description.length <= 160, `${file}: ${description.length} in the description`);
    // A preview card is a JPEG of the shape link previews crop to, never the old notebook plate.
    assert.match(html, /<meta property="og:image" content="[^"]+\.jpg"\/>/, file);
    assert.doesNotMatch(html, /field-notebook-960/, file);
  }
});

test('hosting keeps the bundles for a year and lets the artwork change', () => {
  const hosted = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const caching = hosted.headers
    .filter(({ source }) => source.startsWith('/assets/'))
    .map(({ source, headers }) => ({
      match: new RegExp('^/assets/' + source.slice(source.indexOf('(')) + '$'),
      value: headers.find(({ key }) => key === 'Cache-Control').value,
    }));
  const cache = (file) =>
    caching.filter(({ match }) => match.test('/assets/' + file)).map(({ value }) => value);
  const files = fs.readdirSync(path.join('dist', 'assets')).filter((file) => file.includes('.'));
  assert.ok(files.some((file) => file.endsWith('.mjs')) && files.some((f) => f.endsWith('.css')));
  for (const file of files.filter((name) => /\.(js|mjs|css|woff2)$/.test(name))) {
    // A year is safe only for a name that changes with the file.
    assert.match(file, /-[\w-]{8}\.\w+$/);
    assert.deepEqual(cache(file), ['public, max-age=31536000, immutable']);
  }
  for (const file of ['pages/markets.webp', 'share/network.jpg', 'vladdos-tag.svg'])
    assert.deepEqual(cache(file), ['public, max-age=86400, stale-while-revalidate=604800']);
});

test('hosting sends the security headers on the home page too', () => {
  const hosted = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  // Vercel matches header rules strictly, so "/:path*" skips the bare "/" while "/(.*)" covers it.
  const rule = hosted.headers.find((entry) =>
    entry.headers.some((h) => h.key === 'Content-Security-Policy'),
  );
  assert.equal(rule.source, '/(.*)');
  const keys = rule.headers.map((h) => h.key);
  for (const key of [
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'X-Frame-Options',
    'Permissions-Policy',
  ]) {
    assert.ok(keys.includes(key), key);
  }
});

test('the home page counts the primary sources behind the tools from the data itself', () => {
  const urls = new Set();
  const dates = [];
  const visit = (value, key = '') => {
    if (typeof value === 'string') {
      if (key === 'url' && /^https?:/.test(value)) urls.add(value);
      if ((key === 'reviewed' || key === 'updatedAt') && /^\d{4}-\d\d-\d\d$/.test(value))
        dates.push(value);
    } else if (Array.isArray(value)) value.forEach((item) => visit(item, key));
    else if (value && typeof value === 'object')
      for (const [name, item] of Object.entries(value)) visit(item, name);
  };
  for (const file of [
    'market-context',
    'provider-fit-evidence',
    'crypto-fit',
    'pix-fit',
    'mozambique',
    'payment-rails',
  ])
    visit(JSON.parse(fs.readFileSync(path.join('shared', file + '.json'), 'utf8')));
  const latest = dates.sort().at(-1);
  const text = (lang) =>
    fs
      .readFileSync(path.join('dist', '__pages', lang, 'index.html'), 'utf8')
      .replaceAll('<!-- -->', '');
  assert.ok(urls.size > 0 && latest);
  assert.ok(text('en').includes(`>${urls.size} primary sources</a>`));
  assert.match(text('ru'), new RegExp(`>${urls.size} первоисточник(а|ов)?</a>`));
  for (const lang of ['en', 'ru']) assert.ok(text(lang).includes(`<time dateTime="${latest}">`));
});

test('the home page walks the five stations a request passes, and keeps the prices apart', () => {
  const stations = {
    en: ['Tag tied', 'Brief under the loupe', 'Brief confirmed', 'Introduction', 'Seal set'],
    ru: [
      'Бирка привязана',
      'Бриф под лупой',
      'Бриф подтверждён',
      'Знакомство',
      'Печать поставлена',
    ],
  };
  const prices = {
    en: ['Free', 'Fixed fee, agreed upfront', 'Success fee', 'Revenue share, if agreed'],
    ru: [
      'Бесплатно',
      'Фиксированная цена заранее',
      'Вознаграждение за результат',
      'Revenue share, если договорились',
    ],
  };
  for (const lang of ['en', 'ru']) {
    const html = fs
      .readFileSync(path.join('dist', '__pages', lang, 'index.html'), 'utf8')
      .replaceAll('<!-- -->', '')
      .replaceAll('\u00a0', ' ');
    const list = html.slice(
      html.indexOf('class="intro-stations"'),
      html.indexOf('</ol>', html.indexOf('class="intro-stations"')),
    );
    const ledger = html.slice(
      html.indexOf('class="intro-costs"'),
      html.indexOf('</dl>', html.indexOf('class="intro-costs"')),
    );
    assert.ok(list.length > 0 && ledger.length > 0, `both parts are on the ${lang} home page`);
    stations[lang].forEach((name, i) => {
      assert.ok(list.includes(`<span>${name}</span>`), `${lang}: station ${name}`);
      // The stage draws the portraits from the same files; the hands have a picture for print.
      const picture = i === 3 ? 'workspace/station-4-480.webp' : `film/station-${i + 1}-s.webp`;
      assert.ok(list.includes(`src="/assets/${picture}"`), `${lang}: the drawing of ${name}`);
      assert.ok(fs.existsSync(path.join('public/assets', picture)));
    });
    for (const price of prices[lang]) {
      assert.ok(ledger.includes(`<dt>${price}</dt>`), `${lang}: the ledger lists ${price}`);
      assert.ok(!list.includes(price), `${lang}: no station is priced as ${price}`);
    }
  }
});

test('the home page sums up every provider check as a company from abroad reads it', () => {
  for (const lang of ['en', 'ru']) {
    const html = fs
      .readFileSync(path.join('dist', '__pages', lang, 'index.html'), 'utf8')
      .replaceAll('<!-- -->', '');
    for (const { id, path: page } of providerCatalog.reviews) {
      const review = providerEvidence[id];
      const providers = compareProviders(review, { entity: 'foreign', settlement: 'undecided' });
      const start = html.indexOf(`id="proof-${id}"`);
      assert.ok(start > 0, `${id} has a tag on the ${lang} home page`);
      const tag = html.slice(start, html.indexOf('</article>', start));
      const published = providers.filter(({ fit }) => fit === 'documented').length;
      assert.ok(tag.includes(`<strong>${published}</strong>`), `${id} counts ${published}`);
      for (const { name, fit } of providers)
        assert.match(
          tag,
          new RegExp(`<li data-fit="${fit}"[^>]*><span>${name}</span>`),
          `${id}: ${name} is ${fit}`,
        );
      const sources = new Set(providers.flatMap(({ sources }) => sources.map(({ url }) => url)));
      assert.ok(tag.includes(`>${sources.size} `), `${id} counts its ${sources.size} sources`);
      assert.ok(tag.includes(`<time dateTime="${review.reviewed}">`));
      assert.ok(tag.includes(`href="${page}${lang === 'ru' ? '?lang=ru' : ''}"`));
    }
  }
});

test('one composer replaces the old entry paths and keeps the payment tools discoverable', async (t) => {
  const { base } = await fixture(t);
  for (const lang of ['en', 'ru']) {
    const suffix = lang === 'ru' ? '?lang=ru' : '';
    const html = await (await fetch(base + '/' + suffix)).text();
    const page = await (await fetch(base + '/tools' + suffix)).text();
    const tools = html.match(/<details class="counter-tools">[\s\S]*?<\/details>/)?.[0] ?? '';
    const cover = html.match(/<section class="world-cover"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.match(page, /id="deal"/);
    assert.match(page, /id="checks"/);
    // The cover answers its own question: one sentence, four words to turn, nothing else to pick.
    assert.match(
      cover,
      lang === 'ru'
        ? /Я — .*мерчант.* и ищу .*PSP.* .*в Бразилии.* для .*Pix/
        : /I’m .*a merchant.* looking for .*a PSP.* .*in Brazil.* for .*Pix/,
    );
    assert.equal((cover.match(/<select/g) || []).length, 4);
    assert.equal((cover.match(/<label class="answer-slot"[^>]*>[\s\S]*?<select/g) || []).length, 4);
    assert.match(cover, /class="answer-proof"><a[^>]*href="\/pix-provider-fit/);
    assert.ok(tools.includes(`href="/tools${suffix}#deal"`));
    assert.ok(page.includes(`download="vladdos-example-${lang}.txt"`));
    assert.ok(tools.includes(`href="/tools${suffix}#future"`));
    assert.ok(tools.includes(`href="/tools${suffix}#forge"`));
    assert.match(cover, /<img[^>]*src="\/assets\/film\/cover-group\.webp"/);
    assert.match(cover, /<textarea[^>]*name="message"/);
    assert.doesNotMatch(cover, /data-intent|thread-ticket|vn-examples/);
    assert.ok(tools.includes(`href="/payment-provider-fit${suffix}"`));
    for (const url of ['/join', '/find-a-partner', '/contact', '/markets/mozambique', '/tools']) {
      const content = await (await fetch(base + url + suffix)).text();
      assert.equal((content.match(/<textarea[^>]*name="message"/g) || []).length, 1);
      assert.doesNotMatch(
        content,
        /I NEED|I OFFER|Брифы для|intent-selector|home-intention|class="mz-form"/,
      );
    }
    for (const path of [
      '/payment-provider-fit/india-upi',
      '/pix-provider-fit',
      '/payment-provider-fit/kenya-mpesa',
    ]) {
      assert.ok(page.includes(`href="${path}${suffix}"`));
    }
  }
});

test('the fee audit is indexable in both languages, opens on a worked example and is linked from pricing-related pages', async (t) => {
  const f = await fixture(t);
  const route = '/payment-fee-calculator';
  for (const lang of ['en', 'ru']) {
    const page = await fetch(f.base + route + (lang === 'ru' ? '?lang=ru' : ''));
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, new RegExp('<html lang="' + lang + '"'));
    assert.match(html, /class="audit-console"/);
    assert.match(html, /class="audit-actions"/);
    assert.match(
      html,
      lang === 'ru' ? /Подставить пример в\sполя/ : /Open the example in the fields/,
    );
    // The worked example is priced on the server: fees 3.80% plus cash held makes 4.50%.
    assert.match(
      html,
      lang === 'ru' ? /class="audit-rate"[^>]*>4,50\s%/ : /class="audit-rate"[^>]*>4\.50%/,
    );
    const suffix = lang === 'ru' ? '\\?lang=ru' : '';
    assert.match(html, new RegExp('rel="canonical" href="https://[^"]+' + route + suffix + '"'));
    const staticHtml = fs.readFileSync(
      path.join('dist', '__pages', lang, route, 'index.html'),
      'utf8',
    );
    assert.match(staticHtml, /class="audit-console"/);
  }
  const [sitemap, guide, worksheet] = await Promise.all(
    ['/sitemap.xml', '/knowledge/payment-reconciliation-checklist', '/payment-provider-rfp'].map(
      async (pathname) => (await fetch(f.base + pathname)).text(),
    ),
  );
  assert.match(sitemap, /\/payment-fee-calculator<\/loc>/);
  assert.match(sitemap, /\/payment-fee-calculator\?lang=ru<\/loc>/);
  for (const html of [guide, worksheet]) assert.match(html, /href="\/payment-fee-calculator"/);
});

test('the Brazil Pix check publishes evidence in both languages and accepts a distinct review request', async (t) => {
  const f = await fixture(t);
  const route = '/pix-provider-fit';
  for (const lang of ['en', 'ru']) {
    const query = lang === 'ru' ? '?lang=ru' : '';
    const response = await fetch(f.base + route + query);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, new RegExp('<html lang="' + lang + '"'));
    assert.ok(html.includes('rel="canonical" href="https://network.example' + route + query + '"'));
    for (const document of [
      html,
      fs.readFileSync(path.join('dist', '__pages', lang, route, 'index.html'), 'utf8'),
    ]) {
      assert.match(document, /class="fit-cards"/);
      assert.match(document, /data-fit="local-entity-required"/);
      assert.match(document, /docs\.ebanx\.com/);
      assert.match(document, /docs\.dlocal\.com/);
      assert.match(document, /docs\.adyen\.com/);
    }
  }
  const sitemap = await (await fetch(f.base + '/sitemap.xml')).text();
  assert.match(sitemap, /\/pix-provider-fit<\/loc>/);
  assert.match(sitemap, /\/pix-provider-fit\?lang=ru<\/loc>/);
  const brazil = await (await fetch(f.base + '/markets/brazil')).text();
  assert.match(brazil, /href="\/pix-provider-fit"/);

  const payload = body('need', {
    requestedService: 'psp-fit-review',
    contact: 'pix-applicant@example.test',
    companyType: 'merchant',
    countries: ['brazil'],
    capabilities: ['collections'],
    methods: ['Pix'],
    settlementCurrencies: [],
    message: 'Brazil · Pix. Company incorporated in Germany. Settle outside Brazil.',
    attribution: { entry: 'pix-fit-check', source: 'linkedin', campaign: 'pix_onboarding' },
  });
  const receipt = await send(f, payload);
  assert.equal(receipt.status, 201);
  assert.equal((await send(f, payload)).data.reference, receipt.data.reference);
  const desk = await report(f);
  const [request] = desk.opportunities;
  assert.equal(request.profile.requestedService, 'psp-fit-review');
  assert.equal(request.profile.message, payload.message);
  assert.equal(request.verification, 'unverified');
  assert.equal(desk.agreements.length, 0);
  assert.deepEqual(desk.sourcingLeads, [{ id: request.id, repeated: null, quoteRequested: true }]);
  assert.deepEqual(desk.pixFitPipeline, { briefs: 1, collected: [] });
  assert.deepEqual(desk.providerFitPipeline, { briefs: 1, collected: [] });
});

test('the shared provider check is crawlable and non-Pix quote requests retain their scope', async (t) => {
  const f = await fixture(t);
  const hub = '/payment-provider-fit';
  const india = hub + '/india-upi';
  const kenya = hub + '/kenya-mpesa';
  const sitemap = await (await fetch(f.base + '/sitemap.xml')).text();
  for (const lang of ['en', 'ru']) {
    const query = lang === 'ru' ? '?lang=ru' : '';
    for (const [route, text] of [
      [hub, /Choose a country|Выберите страну/],
      [india, /Cashfree.*Razorpay.*Adyen/s],
      [kenya, /Paystack.*Flutterwave.*dLocal/s],
    ]) {
      const response = await fetch(f.base + route + query);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(
        html.includes('rel="canonical" href="https://network.example' + route + query + '"'),
      );
      assert.match(html, text);
      assert.match(
        fs.readFileSync(path.join('dist', '__pages', lang, route, 'index.html'), 'utf8'),
        text,
      );
      assert.ok(sitemap.includes(route + query + '</loc>'));
    }
  }
  assert.match(
    await (await fetch(f.base + '/markets/india')).text(),
    /href="\/payment-provider-fit\/india-upi"/,
  );
  assert.match(
    await (await fetch(f.base + '/markets/mexico')).text(),
    /href="\/payment-provider-fit\?market=mexico"/,
  );

  const payload = body('need', {
    requestedService: 'psp-fit-review',
    contact: 'upi-applicant@example.test',
    countries: ['india'],
    capabilities: ['collections'],
    methods: ['UPI'],
    settlementCurrencies: [],
    message: 'India · UPI. Foreign entity. Overseas bank account.',
    attribution: { entry: 'provider-fit-check', source: 'website' },
  });
  const receipt = await send(f, payload);
  assert.equal(receipt.status, 201);
  assert.equal((await send(f, payload)).data.reference, receipt.data.reference);
  const desk = await report(f);
  const [request] = desk.opportunities;
  assert.deepEqual(request.profile.countries, ['india']);
  assert.deepEqual(request.profile.methods, ['UPI']);
  assert.equal(request.profile.requestedService, 'psp-fit-review');
  assert.equal(request.attribution.entry, 'provider-fit-check');
  assert.equal(request.verification, 'unverified');
  assert.deepEqual(desk.pixFitPipeline, { briefs: 0, collected: [] });
  assert.deepEqual(desk.providerFitPipeline, { briefs: 1, collected: [] });

  // The crypto check has no market of its own, so its request names one.
  const coins = await send(
    f,
    body('need', {
      requestedService: 'psp-fit-review',
      contact: 'crypto-applicant@example.test',
      countries: ['brazil'],
      capabilities: ['collections'],
      methods: [],
      settlementCurrencies: [],
      message: 'Brazil · Cryptocurrency acceptance. Paid into a wallet.',
      attribution: { entry: 'crypto-fit-check', source: 'website' },
    }),
  );
  assert.equal(coins.status, 201);
  const later = await report(f);
  assert.ok(later.opportunities.some((item) => item.attribution.entry === 'crypto-fit-check'));
  assert.deepEqual(later.providerFitPipeline, { briefs: 2, collected: [] });
});

test('the UPI merchant fee reads the same on the India page and in the UPI check', () => {
  const { fee } = paymentRails.countries.india.rails.find(({ method }) => method === 'UPI');
  const page = (lang, route) =>
    fs
      .readFileSync(path.join('dist', '__pages', lang, route, 'index.html'), 'utf8')
      .replaceAll('\u00a0', ' ');
  for (const lang of ['en', 'ru']) {
    for (const route of ['markets/india', 'payment-provider-fit/india-upi']) {
      const html = page(lang, route);
      const text = html.replace(/<[^>]+>/g, '');
      assert.equal(text.split(fee.terms[lang]).length, 2, `${lang}: ${route} states it once`);
      assert.ok(html.includes(`<time dateTime="${fee.checked}">`), `${lang}: ${route} dates it`);
      for (const { url, press } of fee.sources)
        assert.ok(
          html.includes(`href="${url ?? press}"`),
          `${lang}: ${route} links ${url ?? press}`,
        );
    }
    // The checks of the other methods have no fee to show.
    for (const { id, path: route } of providerCatalog.reviews)
      assert.equal(page(lang, route).includes('fit-fee'), id === 'india-upi', `${lang}: ${id}`);
  }
});

test('a shortlist quote reaches the sourcing queue without advancing its qualification', async (t) => {
  const f = await fixture(t);
  const payload = body('need', {
    requestedService: 'sourcing-quote',
    contact: 'route-fixture@example.test',
    industry: 'commerce',
    companyType: 'merchant',
    countries: ['brazil'],
    capabilities: ['collections'],
    methods: ['Pix'],
    attribution: { entry: 'payment-route' },
  });
  assert.equal((await send(f, payload)).status, 201);
  assert.equal((await send(f, payload)).status, 200);
  const first = await report(f);
  const [opportunity] = first.opportunities;
  assert.equal(first.opportunities.length, 1);
  assert.equal(first.agreements.length, 0);
  assert.deepEqual(first.sourcingLeads, [
    { id: opportunity.id, quoteRequested: true, repeated: null },
  ]);
  assert.equal(opportunity.status, 'new');
  assert.equal(opportunity.verification, 'unverified');
  assert.equal(opportunity.attribution.entry, 'payment-route');
  const url = '/api/admin/desk/opportunities/' + opportunity.id;
  const edited = await f.request(url, 'PATCH', {
    profile: { ...payload, requestedService: undefined },
  });
  assert.equal(edited.data.profile.requestedService, 'sourcing-quote');
  assert.equal((await f.request(url, 'PATCH', { status: 'closed' })).status, 200);
  assert.deepEqual((await report(f)).sourcingLeads, []);
});

test('one mixed message stays intact, has one receipt and needs explicit scope before verification', async (t) => {
  const f = await fixture(t);
  const payload = {
    format: 'message',
    requestId: crypto.randomUUID(),
    consent: true,
    contact: '@example_rep',
    message:
      'Local master agent in Mexico City with a Berlin pilot. Looking for iGaming advertisers, local payment partners and OTC liquidity. ' +
      'Additional context. '.repeat(98).trim(),
    side: 'offer',
    countries: ['kenya'],
    verification: 'verified',
    share_consent: true,
    intake: { route: 'review' },
    requestedService: 'sourcing-quote',
  };
  const response = await send(f, payload);
  assert.equal(response.status, 201);
  assert.deepEqual((await send(f, payload)).data, response.data);
  assert.equal((await send(f, { ...payload, message: 'Something different' })).status, 409);
  const desk = await report(f);
  assert.equal(desk.opportunities.length, 1);
  assert.equal(desk.notifications.pending, 1);
  const o = desk.opportunities[0];
  assert.equal(o.profile.message, payload.message);
  assert.deepEqual(o.profile.countries, ['mexico']);
  assert.deepEqual(o.profile.intake.industries, ['igaming', 'exchange', 'payments']);
  assert.equal(o.profile.intake.direction, 'mixed');
  assert.equal(o.profile.intake.question, 'entity');
  assert.equal(o.profile.intake.route, 'check');
  assert.equal(o.profile.requestedService, undefined);
  assert.equal(o.side, 'unclassified');
  assert.equal(o.verification, 'unverified');
  assert.equal(o.share_consent, 0);
  assert.equal((await qualify(f, o.id)).status, 422);
  assert.equal(
    (
      await f.request('/api/admin/desk/opportunities/' + o.id, 'PATCH', {
        profile: {
          side: 'need',
          industry: 'payments',
          countries: ['mexico'],
          capabilities: ['psp'],
        },
      })
    ).status,
    200,
  );
  const updated = (await report(f)).opportunities[0];
  assert.equal(updated.profile.message, payload.message);
  assert.equal(updated.profile.intake.classified, true);
  assert.equal(updated.verification, 'unverified');
});

test('missing context is marked, and the owner hears of every message', async (t) => {
  const f = await fixture(t);
  const message = (text, more = {}) =>
    send(f, {
      format: 'message',
      contact: 'person@example.com',
      consent: true,
      requestId: crypto.randomUUID(),
      message: text,
      ...more,
    });
  for (const data of [
    { consent: false },
    { contact: 'broken' },
    { site: 'spam' },
    { message: '  ' },
    { message: 'x'.repeat(4501) },
  ])
    assert.equal((await message('We need a PSP in Ghana', data)).status, 422);
  await message('Would like to connect.');
  const desk = await report(f);
  assert.equal(desk.opportunities[0].profile.intake.route, 'context');
  assert.equal(desk.notifications.pending, 1);
  await message('Нужен PSP для выплат в Бразилии через Pix', {
    language: 'ru',
    attribution: { entry: 'payment-atlas' },
  });
  await message('We provide payouts in Kenya via M-Pesa');
  const active = await report(f);
  assert.equal(active.notifications.pending, 3);
  const need = active.opportunities.find((o) => o.side === 'need');
  assert.deepEqual(need.profile.countries, ['brazil']);
  assert.deepEqual(need.profile.methods, ['Pix']);
  assert.equal(need.attribution.entry, 'payment-atlas');
  const offer = active.opportunities.find((o) => o.side === 'offer');
  assert.deepEqual(offer.profile.countries, ['kenya']);
  assert.deepEqual(offer.profile.methods, ['M-Pesa']);
});

test('message hints distinguish neighbouring words, simultaneous methods and numbered requests', async () => {
  const { readMessage, listedRequests } = await import('../shared/message.mjs');
  assert.deepEqual(readMessage('Ищем партнёра в Индонезии. @mexico_ops').countries, ['indonesia']);
  assert.deepEqual(readMessage('Looking for UPI and Pix').countries, ['india', 'brazil']);
  assert.equal(readMessage('We need M-Pesa').intake.question, 'market');
  // A national scheme names its market; one that runs in several countries does not.
  for (const [text, markets] of [
    ['Need QRIS and BI-FAST acceptance', ['indonesia']],
    ['Нужен PSP для PromptPay', ['thailand']],
    ['PayShap payouts', ['south-africa']],
    ['Bre-B or PSE for a marketplace', ['colombia']],
    ['We need Mobile Money and EFT', []],
  ])
    assert.deepEqual(readMessage(text).countries, markets, text);
  assert.equal(readMessage('We provide payouts and need a PSP in Ghana').side, 'unclassified');
  assert.deepEqual(
    listedRequests(
      'Goals\n1. Local distribution\n   in the city\n\n2. Payment partners\n3. Market research\n\nRegards',
    ),
    ['Local distribution in the city', 'Payment partners', 'Market research'],
  );
  assert.deepEqual(listedRequests('26 players and 2.5 purchases per month.'), []);
});
