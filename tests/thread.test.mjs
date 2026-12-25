import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createApp } from '../server.mjs';

// "Your thread": a sender's own status page. The key is made in the browser, travels in a
// header, and is the only thing that opens the page.
const token = 'thread-test-operator-key-2026';
const headers = { 'Content-Type': 'application/json', Origin: 'https://network.example' };
const auth = { ...headers, Authorization: 'Bearer ' + token };
const evidence =
  'Entity documents and operating responsibility reviewed; sharing permission on file.';
const key = () => crypto.randomBytes(32).toString('base64url');
const message = (more = {}) => ({
  requestId: crypto.randomUUID(),
  format: 'message',
  message: 'We are launching in Mexico and need a local partner for SPEI payouts.',
  contact: crypto.randomUUID() + '@example.com',
  language: 'en',
  consent: true,
  ...more,
});
const brief = (side, more = {}) => ({
  requestId: crypto.randomUUID(),
  side,
  industry: 'payments',
  countries: ['mozambique'],
  capabilities: ['local-methods', 'settlement'],
  methods: ['M-Pesa', 'e-Mola', 'Bank transfers'],
  settlementCurrencies: ['MZN'],
  companyType: side === 'offer' ? 'local-partner' : 'psp',
  targetType: side === 'offer' ? 'psp' : 'local-partner',
  company: side === 'offer' ? 'Local partner' : 'International PSP',
  contact: crypto.randomUUID() + '@example.com',
  message: 'Mozambique local payment methods. Seeking a counterpart for settlement.',
  consent: true,
  ...more,
});

async function fixture(t) {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'vladdos-thread-'));
  const server = createApp({
    dbPath: path.join(dir, 'partners.sqlite'),
    adminToken: token,
    allowedOrigin: 'https://network.example',
    publicSiteUrl: 'https://network.example',
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (url, init) => {
    const response = await fetch(base + url, init);
    return {
      status: response.status,
      cache: response.headers.get('cache-control'),
      data: await response.json().catch(() => ({})),
    };
  };
  const admin = (url, method = 'GET', payload) =>
    call(url, { method, headers: auth, body: payload ? JSON.stringify(payload) : undefined });
  return {
    base,
    admin,
    post: (payload) =>
      call('/api/opportunities', { method: 'POST', headers, body: JSON.stringify(payload) }),
    thread: (threadKey) =>
      call('/api/thread', { headers: threadKey ? { 'X-Thread-Key': threadKey } : {} }),
    find: async (reference) =>
      (await admin('/api/admin/desk')).data.opportunities.find(
        (item) => item.reference === reference,
      ),
    move: (id, payload) => admin('/api/admin/desk/opportunities/' + id, 'PATCH', payload),
  };
}

test('a sent request opens its own thread, and only its key does', async (t) => {
  const f = await fixture(t);
  const threadKey = key();
  const payload = message({ threadKey });
  const sent = await f.post(payload);
  assert.equal(sent.status, 201);
  assert.equal(sent.data.thread, true);

  const view = await f.thread(threadKey);
  assert.equal(view.status, 200);
  assert.equal(view.cache, 'no-store');
  assert.equal(view.data.reference, sent.data.reference);
  assert.equal(view.data.state, 'open');
  assert.equal(view.data.station, 1);
  assert.deepEqual(
    view.data.stations.map((station) => station.id),
    ['tied', 'read', 'confirmed', 'introduced', 'sealed'],
  );
  assert.equal(view.data.stations[0].at, view.data.receivedAt);
  assert.deepEqual(
    view.data.stations.slice(1).map((station) => station.at),
    [null, null, null, null],
  );
  assert.deepEqual(view.data.brief.countries, ['mexico']);
  assert.deepEqual(view.data.brief.methods, ['SPEI']);
  assert.ok(view.data.brief.capabilities.includes('payouts'));
  // What the page offers beside the brief is chosen from how the request is filed.
  assert.equal(view.data.brief.side, 'need');
  assert.equal(view.data.brief.industry, 'payments');
  assert.equal(view.data.brief.companyType, '');

  // The view carries the request's standing and nothing the sender wrote or the desk noted.
  assert.deepEqual(Object.keys(view.data).sort(), [
    'ask',
    'brief',
    'closedAt',
    'receivedAt',
    'reference',
    'state',
    'station',
    'stations',
  ]);
  const text = JSON.stringify(view.data);
  assert.ok(!text.includes(payload.contact));
  assert.ok(!text.includes('launching'));

  assert.equal((await f.thread(key())).status, 404);
  assert.equal((await f.thread('')).status, 404);
  assert.equal((await f.thread(threadKey.slice(0, 20))).status, 404);
  // The key is read from its header alone, never from the address.
  assert.equal((await fetch(f.base + '/api/thread?key=' + threadKey)).status, 404);
  const write = await fetch(f.base + '/api/thread', {
    method: 'POST',
    headers: { ...headers, 'X-Thread-Key': threadKey },
    body: '{}',
  });
  assert.equal(write.status, 405);
});

test('a retry keeps its key, and a key belongs to one request', async (t) => {
  const f = await fixture(t);
  const threadKey = key();
  const payload = message({ threadKey });
  const first = await f.post(payload);
  assert.equal(first.status, 201);

  const again = await f.post(payload);
  assert.equal(again.status, 200);
  assert.equal(again.data.reference, first.data.reference);
  assert.equal(again.data.thread, true);

  // The same request retried under another key repeats the receipt; the new key opens nothing.
  const other = key();
  const swapped = await f.post({ ...payload, threadKey: other });
  assert.equal(swapped.status, 200);
  assert.equal(swapped.data.reference, first.data.reference);
  assert.equal(swapped.data.thread, undefined);
  assert.equal((await f.thread(other)).status, 404);
  assert.equal((await f.thread(threadKey)).data.reference, first.data.reference);

  const taken = await f.post(message({ threadKey }));
  assert.equal(taken.status, 409);
  const malformed = await f.post(message({ threadKey: 'not-a-key' }));
  assert.equal(malformed.status, 400);

  // A request sent without a key is saved as before and has no thread.
  const plain = await f.post(message());
  assert.equal(plain.status, 201);
  assert.equal(plain.data.thread, undefined);
});

test('the thread stands where the desk has taken the request', async (t) => {
  const f = await fixture(t);
  const threadKey = key();
  const sent = await f.post(message({ threadKey }));
  const { id } = await f.find(sent.data.reference);
  const view = async () => (await f.thread(threadKey)).data;
  const qualified = { verification: 'verified', evidence, share_consent: true };

  assert.equal((await f.move(id, { status: 'review' })).status, 200);
  let now = await view();
  assert.equal(now.station, 2);
  assert.ok(now.stations[1].at);
  assert.equal(now.stations[2].at, null);

  assert.equal((await f.move(id, { status: 'qualified', ...qualified })).status, 200);
  now = await view();
  assert.equal(now.station, 3);
  assert.equal(now.ask, '');

  assert.equal((await f.move(id, { status: 'discussion', ...qualified })).status, 200);
  assert.equal((await view()).station, 4);
  assert.equal((await f.move(id, { status: 'agreed', ...qualified })).status, 200);
  now = await view();
  assert.equal(now.station, 5);
  assert.equal(now.state, 'open');
  assert.ok(now.stations.every((station) => station.at));

  // Closing a request keeps how far it got.
  assert.equal((await f.move(id, { status: 'closed' })).status, 200);
  now = await view();
  assert.equal(now.state, 'closed');
  assert.equal(now.station, 5);
  assert.ok(now.closedAt);

  const early = key();
  const second = await f.post(message({ threadKey: early }));
  const other = await f.find(second.data.reference);
  await f.move(other.id, { status: 'review' });
  await f.move(other.id, { status: 'closed' });
  const stopped = (await f.thread(early)).data;
  assert.equal(stopped.state, 'closed');
  assert.equal(stopped.station, 2);
  assert.equal(stopped.stations[2].at, null);
});

test('an introduction moves both threads, and only once the sides are introduced', async (t) => {
  const f = await fixture(t);
  const keys = { offer: key(), need: key() };
  const ids = {};
  for (const side of ['offer', 'need']) {
    const sent = await f.post(brief(side, { threadKey: keys[side] }));
    assert.equal(sent.status, 201);
    ids[side] = (await f.find(sent.data.reference)).id;
    const moved = await f.move(ids[side], {
      status: 'qualified',
      verification: 'verified',
      evidence,
      share_consent: true,
    });
    assert.equal(moved.status, 200);
  }
  const stations = async () =>
    Promise.all(Object.values(keys).map(async (k) => (await f.thread(k)).data.station));

  const proposed = await f.admin('/api/admin/desk/introductions', 'POST', {
    demandId: ids.need,
    supplyId: ids.offer,
    evidence: 'Scope and bilateral permissions confirmed in the correspondence.',
  });
  assert.equal(proposed.status, 201);
  // A proposal is the desk's own note: neither side has been introduced yet.
  assert.deepEqual(await stations(), [3, 3]);

  const advance = (status) =>
    f.admin('/api/admin/desk/introductions/' + proposed.data.id, 'PATCH', {
      status,
      evidence: 'Both sides confirmed by email on the same day.',
    });
  assert.equal((await advance('introduced')).status, 200);
  assert.deepEqual(await stations(), [4, 4]);
  assert.ok((await f.thread(keys.need)).data.stations[3].at);
  assert.equal((await advance('agreed')).status, 200);
  assert.deepEqual(await stations(), [5, 5]);
});

test('the thread page is served in both languages and kept out of search', async (t) => {
  const f = await fixture(t);
  for (const [query, title] of [
    ['', /Your thread/],
    ['?lang=ru', /Ваша нить/],
  ]) {
    const response = await fetch(f.base + '/thread' + query);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, title);
    assert.match(html, /<meta name="robots" content="[^"]*noindex/);
  }
  assert.match(await (await fetch(f.base + '/robots.txt')).text(), /^Disallow: \/thread$/m);
  assert.ok(!(await (await fetch(f.base + '/sitemap.xml')).text()).includes('/thread'));
  // Hosting keeps the page out of indexes and out of referrers too.
  const hosted = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const rule = hosted.headers.find((entry) => entry.source === '/thread');
  const sentHeaders = Object.fromEntries(rule.headers.map(({ key: name, value }) => [name, value]));
  assert.match(sentHeaders['X-Robots-Tag'], /noindex/);
  assert.equal(sentHeaders['Referrer-Policy'], 'no-referrer');
});

test('the hosted gateway passes a thread key through to the service', async () => {
  const { default: gateway } = await import('../api/service.mjs');
  const saved = {
    origin: process.env.INTAKE_SERVICE_ORIGIN,
    token: process.env.INTAKE_GATEWAY_TOKEN,
    turso: process.env.TURSO_DATABASE_URL,
    fetch: globalThis.fetch,
  };
  const threadKey = key();
  try {
    delete process.env.TURSO_DATABASE_URL;
    process.env.INTAKE_SERVICE_ORIGIN = 'https://backend.example';
    process.env.INTAKE_GATEWAY_TOKEN = 'gateway-test-secret-at-least-32-characters';
    let sent;
    globalThis.fetch = async (url, init) => {
      sent = { url: String(url), ...init };
      return new Response(JSON.stringify({ reference: 'VN-2026-AAAAAAAAAA', station: 1 }), {
        headers: { 'Content-Type': 'application/json' },
      });
    };
    const result = { statusCode: 200, headers: {}, body: '' };
    await gateway(
      {
        url: '/api/service?_route=/api/thread',
        method: 'GET',
        headers: { 'x-thread-key': threadKey, host: 'www.example' },
      },
      {
        set statusCode(value) {
          result.statusCode = value;
        },
        setHeader(name, value) {
          result.headers[name] = value;
        },
        end(body = '') {
          result.body = String(body);
        },
      },
    );
    assert.equal(result.statusCode, 200);
    assert.equal(result.headers['Cache-Control'], 'no-store');
    assert.equal(sent.url, 'https://backend.example/api/thread');
    assert.equal(sent.headers['x-thread-key'], threadKey);
    assert.equal(JSON.parse(result.body).station, 1);
  } finally {
    globalThis.fetch = saved.fetch;
    for (const [name, value] of [
      ['INTAKE_SERVICE_ORIGIN', saved.origin],
      ['INTAKE_GATEWAY_TOKEN', saved.token],
      ['TURSO_DATABASE_URL', saved.turso],
    ]) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
