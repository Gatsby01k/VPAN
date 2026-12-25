import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import Database from 'libsql';
import { createManagedService } from '../operations/managed.mjs';
import { createDesk } from '../operations/desk.mjs';
import { openDatabase } from '../server.mjs';

test('Vercel request bodies use the same libSQL-backed CRM, reject unauthorised operations and retain work after response', async (t) => {
  const old = process.env.ADMIN_TOKEN;
  process.env.ADMIN_TOKEN = 'managed-fixture-private-operations-key';
  const background = [];
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'vpan-managed-'));
  let connections = 0;
  const service = createManagedService({
    connect: () => {
      connections++;
      return new Database(path.join(dir, 'test.sqlite'));
    },
    keepAlive: (job) => background.push(job),
  });
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      req.body = JSON.parse(Buffer.concat(chunks).toString());
    }
    try {
      await service(req, res, url.pathname, url.searchParams);
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(500);
        res.end(error.message);
      }
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await Promise.all(background);
    await service.close();
    fs.rmSync(dir, { recursive: true, force: true });
    if (old === undefined) delete process.env.ADMIN_TOKEN;
    else process.env.ADMIN_TOKEN = old;
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await (await fetch(base + '/health')).json()).intake, 'durable');
  const payload = {
    requestId: crypto.randomUUID(),
    side: 'need',
    industry: 'commerce',
    companyType: 'merchant',
    countries: ['brazil'],
    capabilities: ['collections'],
    contact: 'managed-qa@example.test',
    company: 'Managed QA fixture',
    consent: true,
  };
  const headers = { 'Content-Type': 'application/json', Origin: 'https://www.vladdos.com' };
  const receipt = await fetch(base + '/api/opportunities', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  assert.equal(receipt.status, 201);
  const saved = await receipt.json();
  assert.match(saved.reference, /^VN-/);
  assert.equal((await fetch(base + '/api/admin/desk')).status, 401);
  const report = await (
    await fetch(base + '/api/admin/desk', {
      headers: { Authorization: 'Bearer ' + process.env.ADMIN_TOKEN },
    })
  ).json();
  assert.equal(report.opportunities[0].reference, saved.reference);
  assert.equal(report.commercial.funnel.received, 1);
  assert.ok(background.length > 0);
  assert.equal((await fetch(base + '/api/operations-tick')).status, 401);
  const repeat = await (
    await fetch(base + '/api/opportunities', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    })
  ).json();
  assert.equal(repeat.reference, saved.reference);
  assert.ok(connections >= 6, 'Each invocation needs a fresh remote connection.');
});

test('libSQL compatibility preserves transaction rollback and immutable commercial attribution', async () => {
  const db = openDatabase(':managed:', { database: new Database(':memory:') }),
    desk = createDesk(db, { background: false });
  try {
    desk.commercial.affiliate({
      code: 'cloud-claim',
      name: 'Cloud referral fixture',
      contact: 'cloud-referrer@example.test',
      evidence: 'Fixture signed relationship evidence',
    });
    db.exec(
      "CREATE TRIGGER fail_cloud_claim BEFORE INSERT ON referral_claims BEGIN SELECT RAISE(ABORT,'cloud rollback fixture'); END",
    );
    assert.throws(
      () =>
        desk.submit({
          requestId: crypto.randomUUID(),
          side: 'need',
          industry: 'commerce',
          companyType: 'merchant',
          countries: ['brazil'],
          capabilities: ['collections'],
          contact: 'cloud-merchant@example.test',
          consent: true,
          attribution: { ref: 'cloud-claim' },
        }),
      /cloud rollback/,
    );
    assert.equal(desk.report().opportunities.length, 0);
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  } finally {
    await desk.stop();
    db.close();
  }
});

test('the workspace signs in and keeps its threads through the managed service', async (t) => {
  const names = ['ADMIN_TOKEN', 'RESEND_API_KEY', 'ACCOUNT_MAIL_FROM', 'ACCOUNT_SECRET'];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  Object.assign(process.env, {
    ADMIN_TOKEN: 'managed-fixture-private-operations-key',
    RESEND_API_KEY: 're_managed_fixture',
    ACCOUNT_MAIL_FROM: 'VlaDDoS Network <codes@example.test>',
    ACCOUNT_SECRET: 'managed-fixture-workspace-sealing-secret',
  });
  // The mail provider is answered here: nothing leaves the machine.
  const letters = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url) !== 'https://api.resend.com/emails') return realFetch(url, options);
    letters.push(JSON.parse(options.body));
    return new Response('{}', { status: 200 });
  };
  const background = [];
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'vpan-managed-workspace-'));
  const service = createManagedService({
    connect: () => new Database(path.join(dir, 'test.sqlite')),
    keepAlive: (job) => background.push(job),
  });
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      // Vercel leaves an empty body, such as a sign-out's, undefined.
      if (chunks.length) req.body = JSON.parse(Buffer.concat(chunks).toString());
    }
    try {
      await service(req, res, url.pathname, url.searchParams);
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(500);
        res.end(error.message);
      }
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await Promise.all(background);
    await service.close();
    globalThis.fetch = realFetch;
    fs.rmSync(dir, { recursive: true, force: true });
    for (const name of names)
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (route, { method = 'GET', body, session } = {}) => {
    const response = await fetch(base + route, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://www.vladdos.com',
        ...(session ? { 'X-Account-Session': session } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json().catch(() => ({})) };
  };

  const threadKey = crypto.randomBytes(32).toString('base64url');
  const sent = await call('/api/opportunities', {
    method: 'POST',
    body: {
      requestId: crypto.randomUUID(),
      format: 'message',
      message: 'We are launching in Kenya and need a PSP for M-Pesa collections.',
      contact: 'managed-sender@example.test',
      language: 'en',
      consent: true,
      threadKey,
    },
  });
  assert.equal(sent.status, 201, JSON.stringify(sent.data));

  // Every step below is a separate invocation with its own connection, as on Vercel.
  const email = 'managed-owner@example.test';
  const asked = await call('/api/account/code', { method: 'POST', body: { email } });
  assert.equal(asked.status, 200, JSON.stringify(asked.data));
  assert.equal(letters.length, 1);
  assert.deepEqual(letters[0].to, [email]);
  const code = /(\d{6})/.exec(letters[0].subject)[1];
  const signed = await call('/api/account/session', { method: 'POST', body: { email, code } });
  assert.equal(signed.status, 201, JSON.stringify(signed.data));
  const session = signed.data.session;

  const linked = await call('/api/account/threads', {
    method: 'POST',
    session,
    body: { keys: [threadKey] },
  });
  assert.equal(linked.status, 200, JSON.stringify(linked.data));
  assert.equal(linked.data.linked, 1);
  const space = await call('/api/account', { session });
  assert.equal(space.status, 200);
  assert.deepEqual(
    space.data.threads.map((item) => [item.key, item.view.reference]),
    [[threadKey, sent.data.reference]],
  );

  // A used code is spent, and signing out ends the session.
  assert.equal(
    (await call('/api/account/session', { method: 'POST', body: { email, code } })).status,
    410,
  );
  assert.equal((await call('/api/account/sign-out', { method: 'POST', session })).status, 200);
  assert.equal((await call('/api/account', { session })).status, 401);
});

test('no query names a column with an SQL keyword, which production would return in capitals', () => {
  // The client of the remote database rewrites every query it sends: "MAX(sent_at) AS last" comes
  // back as LAST, so row.last is missing on the live site and nowhere else.
  const keywords = new Set(
    `abort action after always analyze asc attach before begin by cascade cast column conflict
     current database deferred desc detach do each end exclude exclusive explain fail first
     following for generated groups if ignore immediate indexed initially instead key last match
     materialized no nulls of offset others partition plan pragma preceding query raise range
     recursive reindex release rename replace restrict rollback row rows savepoint temp temporary
     ties trigger unbounded vacuum view virtual with without`.split(/\s+/),
  );
  const root = new URL('../', import.meta.url);
  const files = ['operations', 'growth'].flatMap((folder) =>
    fs.readdirSync(new URL(folder + '/', root)).map((name) => folder + '/' + name),
  );
  const names = ['server.mjs', ...files].flatMap((file) =>
    [...fs.readFileSync(new URL(file, root), 'utf8').matchAll(/\bAS (\w+)/g)].map((match) => [
      file,
      match[1],
    ]),
  );
  assert.ok(
    names.some(([, name]) => name === 'company_name'),
    'no query was read',
  );
  assert.deepEqual(
    names.filter(([, name]) => keywords.has(name.toLowerCase())),
    [],
  );
});
