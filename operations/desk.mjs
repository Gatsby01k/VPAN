import crypto from 'node:crypto';
import taxonomy from '../shared/taxonomy.json' with { type: 'json' };
import { messageLimit, readMessage } from '../shared/message.mjs';
import { createCommercial } from './commercial.mjs';
import { emptyAlert, requestAlert } from './request-alert.mjs';
import { createTelegramAlerts } from './telegram-alerts.mjs';

const error = (message, status = 422) => Object.assign(new Error(message), { status });
const str = (value, max = 180) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const ids = (key) => new Set(taxonomy[key].map((item) => item.id));
const valid = Object.fromEntries(
  ['industries', 'countries', 'capabilities', 'companyTypes'].map((key) => [key, ids(key)]),
);
const methodsByCountry = new Map(
  taxonomy.countries.map((country) => [country.id, country.methods]),
);
const states = new Set([
  'new',
  'review',
  'qualified',
  'discussion',
  'agreed',
  'closed',
  'unsuitable',
]);
const verificationStates = new Set(['unverified', 'in-review', 'verified', 'rejected']);
// A requester opens their own thread with a key their browser made: 32 random bytes in
// base64url. Only its digest is stored, so a database reader cannot open anyone's thread.
const threadKeyPattern = /^[A-Za-z0-9_-]{43}$/;
const threadStations = ['tied', 'read', 'confirmed', 'introduced', 'sealed'];
const stationOfStatus = { review: 2, qualified: 3, discussion: 4, agreed: 5 };
const stationOfIntroduction = { introduced: 4, discussion: 4, agreed: 5, won: 5 };
const tags = (value) =>
  Array.isArray(value)
    ? value.filter((item) => typeof item === 'string' && item.length <= 60).slice(0, 15)
    : [];
const sourcingRequests = new Set(['sourcing-quote', 'psp-fit-review']);
const digest = (value) => crypto.createHash('sha256').update(value).digest('hex');
const now = () => new Date().toISOString();
const notifyReal = `NOT EXISTS (
  SELECT 1 FROM opportunities o
  WHERE o.id=notification_outbox.opportunity_id AND o.owner='deployment-verification'
)`;
// Written down before an alert goes out and replaced by the outcome: whatever interrupts the
// sending, the next attempt knows that this one may have arrived.
const unconfirmed = 'The delivery was not confirmed. The alert may still have arrived.';
const requestRows = `SELECT o.*,c.name AS company_name,
  (SELECT group_concat(contact) FROM network_contacts WHERE company_id=o.company_id) AS contacts
  FROM opportunities o JOIN network_companies c ON c.id=o.company_id`;
const validDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value || '') &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const asJson = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
};
const record = (row) =>
  row ? { ...row, profile: asJson(row.profile), attribution: asJson(row.attribution) } : row;
function list(value, allowed, required = true) {
  if (
    !Array.isArray(value) ||
    value.length > 15 ||
    value.some((item) => typeof item !== 'string' || !allowed.has(item))
  )
    throw error('Select valid options from the current catalogue.');
  const result = [...new Set(value)].sort();
  if (required && !result.length) throw error('Choose at least one option.');
  return result;
}
function contactFor(body) {
  if (typeof body.contact !== 'string' || body.contact.trim().length > 180)
    throw error('Enter a valid business contact.');
  const contact = str(body.contact).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^@[a-z][a-z0-9_]{4,31}$/.test(contact))
    throw error('Enter a valid business email or Telegram username.');
  if (body.consent !== true) throw error('Please agree to the privacy notice.');
  return contact;
}
function messageProfile(body) {
  if (
    typeof body.message !== 'string' ||
    body.message.trim().length < 8 ||
    body.message.length > messageLimit
  )
    throw error('Enter a business message within the length limit.');
  const message = body.message.trim();
  const contact = contactFor(body);
  const hints = readMessage(message);
  return {
    message,
    contact,
    ...hints,
    company: '',
    companyType: '',
    targetType: '',
    settlementCurrencies: [],
    attribution: attributionFor(body),
    language: ['pt', 'ru'].includes(body.language) ? body.language : 'en',
    consentVersion: '2026-12-25',
  };
}
export function validateOpportunity(body) {
  if (!['need', 'offer'].includes(body.side)) throw error('Invalid opportunity direction.');
  if (!valid.industries.has(body.industry)) throw error('Choose an industry.');
  const countries = list(body.countries, valid.countries);
  const capabilities = list(body.capabilities, valid.capabilities);
  const contact = contactFor(body);
  if (typeof body.message === 'string' && body.message.length > 1500)
    throw error('Keep your introduction within 1500 characters.');
  const methods = list(
    body.methods || [],
    new Set(taxonomy.countries.filter((c) => countries.includes(c.id)).flatMap((c) => c.methods)),
    false,
  );
  const companyType = valid.companyTypes.has(body.companyType)
    ? body.companyType
    : body.side === 'offer' &&
        capabilities.some((c) => ['local-methods', 'collections', 'payouts'].includes(c))
      ? 'local-partner'
      : 'strategic';
  const optional = {};
  if (body.side === 'need' && sourcingRequests.has(body.requestedService))
    optional.requestedService = body.requestedService;
  for (const key of ['licensingContext', 'commercialIntent']) {
    if (typeof body[key] === 'string' && body[key].length > 600)
      throw error('Keep operating and commercial context within 600 characters.');
    const value = str(body[key], 600);
    if (value) optional[key] = value;
  }
  if (body.licensingStatus) {
    if (!['licensed', 'agent', 'not-required', 'unsure'].includes(body.licensingStatus))
      throw error('Choose a valid operating role.');
    optional.licensingStatus = body.licensingStatus;
  }
  return {
    side: body.side,
    industry: body.industry,
    countries,
    capabilities,
    methods,
    companyType,
    contact,
    company: str(body.company),
    message: str(body.message, 1500),
    targetType: valid.companyTypes.has(body.targetType) ? body.targetType : '',
    settlementCurrencies: [
      ...new Set(taxonomy.countries.filter((c) => countries.includes(c.id)).map((c) => c.currency)),
    ].filter(
      (c) => Array.isArray(body.settlementCurrencies) && body.settlementCurrencies.includes(c),
    ),
    attribution: attributionFor(body),
    language: ['pt', 'ru'].includes(body.language) ? body.language : 'en',
    consentVersion: '2026-12-25',
    ...optional,
  };
}
function attributionFor(body) {
  return {
    source: str(body.attribution?.source, 100),
    campaign: str(body.attribution?.campaign, 100),
    ref: str(body.attribution?.ref, 100),
    ...([
      'payment-atlas',
      'mozambique-brief',
      'payment-route',
      'payment-fee-check',
      'pix-fit-check',
      'provider-fit-check',
      'crypto-fit-check',
    ].includes(body.attribution?.entry)
      ? { entry: body.attribution.entry }
      : {}),
    ...Object.fromEntries(
      ['medium', 'landing', 'referrer'].flatMap((key) => {
        const value = str(body.attribution?.[key], key === 'landing' ? 180 : 120);
        return value ? [[key, value]] : [];
      }),
    ),
  };
}
function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    try {
      db.exec('ROLLBACK');
    } catch {
      e.rollbackFailed = true;
    }
    e.operation ||= 'desk-transaction';
    throw e;
  }
}
export function migrateDesk(db) {
  transaction(db, () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS network_companies (id TEXT PRIMARY KEY, identity_key TEXT UNIQUE NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS network_contacts (id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES network_companies(id), contact TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS opportunities (
        id TEXT PRIMARY KEY, reference TEXT UNIQUE NOT NULL, request_key TEXT UNIQUE NOT NULL, payload_hash TEXT NOT NULL,
        company_id TEXT NOT NULL REFERENCES network_companies(id), side TEXT NOT NULL, industry TEXT NOT NULL,
        profile TEXT NOT NULL, attribution TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'new',
        verification TEXT NOT NULL DEFAULT 'unverified', evidence TEXT NOT NULL DEFAULT '', share_consent INTEGER NOT NULL DEFAULT 0,
        owner TEXT NOT NULL DEFAULT '', follow_up TEXT NOT NULL DEFAULT '', expires_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, legacy_id TEXT UNIQUE
      );
      CREATE INDEX IF NOT EXISTS idx_opportunity_pipeline ON opportunities(status, side, industry);
      CREATE TABLE IF NOT EXISTS desk_events (id INTEGER PRIMARY KEY AUTOINCREMENT, opportunity_id TEXT NOT NULL REFERENCES opportunities(id), at TEXT NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS introductions (id TEXT PRIMARY KEY, demand_id TEXT NOT NULL REFERENCES opportunities(id), supply_id TEXT NOT NULL REFERENCES opportunities(id), status TEXT NOT NULL DEFAULT 'proposed', evidence TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(demand_id,supply_id));
      CREATE TABLE IF NOT EXISTS agreements (id TEXT PRIMARY KEY, introduction_id TEXT REFERENCES introductions(id), model TEXT NOT NULL, terms TEXT NOT NULL, attribution TEXT NOT NULL, currency TEXT NOT NULL, rate_bps INTEGER, starts_on TEXT NOT NULL, ends_on TEXT NOT NULL, evidence TEXT NOT NULL, created_at TEXT NOT NULL, opportunity_id TEXT REFERENCES opportunities(id), CHECK(introduction_id IS NOT NULL OR (model='sourcing-project' AND opportunity_id IS NOT NULL)));
      CREATE TABLE IF NOT EXISTS revenue_entries (id TEXT PRIMARY KEY, agreement_id TEXT NOT NULL REFERENCES agreements(id), period TEXT NOT NULL, amount_minor INTEGER NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL, evidence TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(agreement_id,period,evidence));
      CREATE TABLE IF NOT EXISTS notification_outbox (id TEXT PRIMARY KEY, opportunity_id TEXT NOT NULL UNIQUE REFERENCES opportunities(id), reference TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_at TEXT NOT NULL, lease_until TEXT NOT NULL DEFAULT '', delivered_at TEXT NOT NULL DEFAULT '', last_error TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS telegram_alerts (id INTEGER PRIMARY KEY CHECK(id=1), token_digest TEXT NOT NULL, chat_id TEXT NOT NULL DEFAULT '', pairing_digest TEXT NOT NULL DEFAULT '', pairing_expires INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS thread_access (opportunity_id TEXT PRIMARY KEY REFERENCES opportunities(id), key_digest TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL);
    `);
    if (
      !db
        .prepare('PRAGMA table_info(revenue_entries)')
        .all()
        .some((c) => c.name === 'statement_ref')
    ) {
      db.exec(
        "ALTER TABLE revenue_entries ADD COLUMN statement_ref TEXT NOT NULL DEFAULT ''; UPDATE revenue_entries SET statement_ref=evidence;",
      );
    }
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS idx_revenue_statement ON revenue_entries(agreement_id,period,statement_ref)',
    );
    if (
      !db
        .prepare('PRAGMA table_info(revenue_entries)')
        .all()
        .some((c) => c.name === 'collected_on')
    )
      db.exec("ALTER TABLE revenue_entries ADD COLUMN collected_on TEXT NOT NULL DEFAULT ''");
    // Additive import only: the original application rows and references remain untouched.
    const rows = db
      .prepare(
        'SELECT * FROM applications WHERE id NOT IN (SELECT legacy_id FROM opportunities WHERE legacy_id IS NOT NULL)',
      )
      .all();
    for (const row of rows) {
      const contact = (row.email || row.telegram || 'legacy:' + row.id).toLowerCase();
      const companyId = company(db, contact, row.company || row.name, row.created_at);
      db.prepare(
        `INSERT INTO opportunities(id,reference,request_key,payload_hash,company_id,side,industry,profile,attribution,status,created_at,updated_at,legacy_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        row.id,
        row.reference,
        'legacy:' + row.request_key,
        '',
        companyId,
        'unclassified',
        '',
        JSON.stringify({
          legacy: true,
          role: row.role,
          markets: row.markets,
          methods: row.methods,
          message: row.message,
          category: row.category,
          name: row.name,
        }),
        row.attribution || '{}',
        row.status,
        row.created_at,
        row.updated_at,
        row.id,
      );
      for (const history of db
        .prepare('SELECT * FROM audit_log WHERE application_id=? ORDER BY id')
        .all(row.id))
        db.prepare('INSERT INTO desk_events(opportunity_id,at,kind,detail) VALUES(?,?,?,?)').run(
          row.id,
          history.at,
          'legacy-status',
          String(history.from_status || 'new') + ' → ' + history.to_status,
        );
    }
  });
}
function migrateSourcingMandates(db) {
  if (
    db
      .prepare('PRAGMA table_info(agreements)')
      .all()
      .some((c) => c.name === 'opportunity_id')
  )
    return;
  // SQLite cannot relax NOT NULL in place. Preserve every existing agreement, its references,
  // custom indexes and triggers in one checked transaction; no introductions are fabricated.
  const definitions = db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE tbl_name='agreements' AND type IN ('index','trigger') AND sql IS NOT NULL",
    )
    .all();
  db.exec('PRAGMA foreign_keys=OFF');
  try {
    transaction(db, () => {
      db.exec(`CREATE TABLE agreements_mandates (
        id TEXT PRIMARY KEY, introduction_id TEXT REFERENCES introductions(id), model TEXT NOT NULL,
        terms TEXT NOT NULL, attribution TEXT NOT NULL, currency TEXT NOT NULL, rate_bps INTEGER,
        starts_on TEXT NOT NULL, ends_on TEXT NOT NULL, evidence TEXT NOT NULL, created_at TEXT NOT NULL,
        opportunity_id TEXT REFERENCES opportunities(id),
        CHECK(introduction_id IS NOT NULL OR (model='sourcing-project' AND opportunity_id IS NOT NULL))
      );
      INSERT INTO agreements_mandates(id,introduction_id,model,terms,attribution,currency,rate_bps,starts_on,ends_on,evidence,created_at)
        SELECT id,introduction_id,model,terms,attribution,currency,rate_bps,starts_on,ends_on,evidence,created_at FROM agreements;
      DROP TABLE agreements;
      ALTER TABLE agreements_mandates RENAME TO agreements;`);
      for (const definition of definitions) db.exec(definition.sql);
      if (db.prepare('PRAGMA foreign_key_check').all().length)
        throw error('Sourcing migration failed foreign-key verification.', 500);
    });
  } finally {
    db.exec('PRAGMA foreign_keys=ON');
  }
}
function company(db, contact, name, at) {
  const known = db.prepare('SELECT company_id FROM network_contacts WHERE contact=?').get(contact);
  if (known) return known.company_id;
  // A shared email domain or company name is not proof of a shared legal entity.
  const key = digest(contact),
    id = crypto.randomUUID();
  db.prepare('INSERT INTO network_companies(id,identity_key,name,created_at) VALUES(?,?,?,?)').run(
    id,
    key,
    name || 'Company not yet supplied',
    at,
  );
  db.prepare('INSERT INTO network_contacts(id,company_id,contact,created_at) VALUES(?,?,?,?)').run(
    crypto.randomUUID(),
    id,
    contact,
    at,
  );
  return id;
}
export function createDesk(
  db,
  {
    notificationUrl = '',
    notificationSecret = '',
    send = fetch,
    telegramBotToken = '',
    telegramBotUsername = '',
    publicSiteUrl = 'https://www.vladdos.com',
    aiKey = '',
    aiModel = '',
    fetcher = fetch,
    background = true,
    initialize = true,
  } = {},
) {
  if (initialize) {
    migrateDesk(db);
    migrateSourcingMandates(db);
  }
  const commercial = createCommercial(db, { aiKey, aiModel, fetcher, initialize });
  let sending = false,
    stopped = false;
  const webhookConfigured = /^https:\/\//.test(notificationUrl) && !!notificationSecret;
  const telegram = createTelegramAlerts(db, {
    token: telegramBotToken,
    username: telegramBotUsername,
    fetcher,
  });
  const event = (id, kind, detail) =>
    db
      .prepare('INSERT INTO desk_events(opportunity_id,at,kind,detail) VALUES(?,?,?,?)')
      .run(id, now(), kind, detail);
  const get = (id) => record(db.prepare('SELECT * FROM opportunities WHERE id=?').get(id));
  function submit(body) {
    if (
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
        body.requestId || '',
      )
    )
      throw error('Invalid request ID.', 400);
    if (str(body.site)) throw error('Unable to accept this request.', 422);
    if (
      body.threadKey !== undefined &&
      (typeof body.threadKey !== 'string' || !threadKeyPattern.test(body.threadKey))
    )
      throw error('Invalid thread key.', 400);
    const keyDigest = body.threadKey ? digest(body.threadKey) : '';
    // True only when this very key opens this very request, so a retry never leaks a thread.
    const opens = (reference) =>
      !!keyDigest &&
      !!db
        .prepare(
          'SELECT 1 FROM thread_access a JOIN opportunities o ON o.id=a.opportunity_id WHERE o.reference=? AND a.key_digest=?',
        )
        .get(reference, keyDigest);
    const profile = body.format === 'message' ? messageProfile(body) : validateOpportunity(body);
    // A retry must survive a change to the classification rules.
    const hash = digest(
      JSON.stringify(
        profile.intake
          ? {
              format: 'message',
              message: profile.message,
              contact: profile.contact,
              language: profile.language,
              attribution: profile.attribution,
            }
          : profile,
      ),
    );
    const saved = db
      .prepare('SELECT reference,payload_hash FROM opportunities WHERE request_key=?')
      .get(body.requestId);
    if (saved) {
      if (saved.payload_hash !== hash)
        throw error('This request ID belongs to different details.', 409);
      return { reference: saved.reference, replay: true, thread: opens(saved.reference) };
    }
    const result = transaction(db, () => {
      const concurrent = db
        .prepare('SELECT reference,payload_hash FROM opportunities WHERE request_key=?')
        .get(body.requestId);
      if (concurrent) {
        if (concurrent.payload_hash !== hash)
          throw error('This request ID belongs to different details.', 409);
        return {
          reference: concurrent.reference,
          replay: true,
          thread: opens(concurrent.reference),
        };
      }
      if (keyDigest && db.prepare('SELECT 1 FROM thread_access WHERE key_digest=?').get(keyDigest))
        throw error('This thread key is already in use.', 409);
      const at = now(),
        id = crypto.randomUUID(),
        reference =
          'VN-' +
          new Date().getUTCFullYear() +
          '-' +
          crypto.randomBytes(5).toString('hex').toUpperCase();
      const companyId = company(db, profile.contact, profile.company, at);
      const { contact: _contact, attribution, ...scope } = profile;
      db.prepare(
        `INSERT INTO opportunities(id,reference,request_key,payload_hash,company_id,side,industry,profile,attribution,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        id,
        reference,
        body.requestId,
        hash,
        companyId,
        profile.side,
        profile.industry,
        JSON.stringify(scope),
        JSON.stringify(attribution),
        at,
        at,
      );
      event(
        id,
        'received',
        profile.intake
          ? 'Message received. Suggested tags are unverified. Queue: ' + profile.intake.route
          : 'Opportunity received. Capabilities are self-declared and unverified.',
      );
      commercial.capture(id, attribution.ref);
      if (keyDigest)
        db.prepare(
          'INSERT INTO thread_access(opportunity_id,key_digest,created_at) VALUES(?,?,?)',
        ).run(id, keyDigest, at);
      db.prepare(
        'INSERT INTO notification_outbox(id,opportunity_id,reference,next_at) VALUES(?,?,?,?)',
      ).run(crypto.randomUUID(), id, reference, at);
      return { reference, replay: false, thread: !!keyDigest };
    });
    if (background) queueMicrotask(() => void flush());
    return result;
  }
  // What a requester may see of their own request: its reference, how far it has moved and the
  // tags read from their own words. Notes, evidence, owners and counterparties stay on the desk.
  function thread(key) {
    const row =
      typeof key === 'string' && threadKeyPattern.test(key)
        ? db
            .prepare(
              'SELECT o.* FROM thread_access a JOIN opportunities o ON o.id=a.opportunity_id WHERE a.key_digest=?',
            )
            .get(digest(key))
        : undefined;
    if (!row) throw error('Thread not found.', 404);
    const item = record(row);
    // When each station was first reached, read from the desk's own history.
    const reached = [item.created_at, '', '', '', ''];
    const mark = (station, at) => {
      for (let i = 1; i < station; i++) reached[i] ||= at;
    };
    for (const entry of db
      .prepare(
        "SELECT at,kind,detail FROM desk_events WHERE opportunity_id=? AND kind IN ('qualification','introduction-status') ORDER BY id",
      )
      .all(item.id)) {
      if (entry.kind === 'qualification') {
        const after = asJson(entry.detail).after || {};
        mark(
          Math.max(
            stationOfStatus[after.status] || 1,
            ['in-review', 'verified'].includes(after.verification) ? 2 : 1,
          ),
          entry.at,
        );
      } else mark(stationOfIntroduction[/→ (\w+) — /.exec(entry.detail)?.[1]] || 1, entry.at);
    }
    const closed = ['closed', 'unsuitable'].includes(item.status);
    // An open thread stands where the request stands now; a closed one keeps how far it got.
    const station = closed
      ? reached.findLastIndex(Boolean) + 1
      : Math.max(
          stationOfStatus[item.status] || 1,
          ['in-review', 'verified'].includes(item.verification) ? 2 : 1,
          ...db
            .prepare('SELECT status FROM introductions WHERE demand_id=? OR supply_id=?')
            .all(item.id, item.id)
            .map((introduction) => stationOfIntroduction[introduction.status] || 1),
        );
    const intake = item.profile.intake;
    return {
      reference: item.reference,
      state: closed ? 'closed' : 'open',
      station,
      stations: threadStations.map((id, i) => ({
        id,
        at: i < station ? reached[i] || item.updated_at : null,
      })),
      receivedAt: item.created_at,
      closedAt: closed ? item.updated_at : null,
      brief: {
        side: item.side,
        industry: item.industry,
        companyType: str(item.profile.companyType, 40),
        countries: tags(item.profile.countries),
        methods: tags(item.profile.methods),
        capabilities: tags(item.profile.capabilities),
      },
      // The one detail the brief still lacks, until the desk has confirmed its scope.
      ask: intake && !intake.classified && !closed ? str(intake.question, 20) : '',
    };
  }
  function candidates(id) {
    const item = get(id);
    if (!item) throw error('Opportunity not found.', 404);
    if (!eligible(item)) return [];
    return db
      .prepare('SELECT * FROM opportunities WHERE side<>? AND industry=? AND company_id<>?')
      .all(item.side, item.industry, item.company_id)
      .map(record)
      .filter((other) => eligible(other) && compatible(item, other))
      .map((other) => ({
        id: other.id,
        reference: other.reference,
        side: other.side,
        industry: other.industry,
        countries: other.profile.countries.filter((c) => item.profile.countries.includes(c)),
        capabilities: other.profile.capabilities.filter((c) =>
          item.profile.capabilities.includes(c),
        ),
        methods: (other.profile.methods || []).filter((m) => item.profile.methods?.includes(m)),
        settlementCurrencies: (other.profile.settlementCurrencies || []).filter((c) =>
          item.profile.settlementCurrencies?.includes(c),
        ),
        notice: 'Candidate for manual review; not a confirmed match.',
      }));
  }
  function compatible(item, other) {
    const demand = item.profile;
    const supply = other.profile;
    return (
      item.company_id !== other.company_id &&
      supply.countries?.some((country) => demand.countries?.includes(country)) &&
      supply.capabilities?.some((capability) => demand.capabilities?.includes(capability)) &&
      (!demand.targetType || demand.targetType === supply.companyType) &&
      (!supply.targetType || supply.targetType === demand.companyType) &&
      (!demand.methods?.length ||
        !supply.methods?.length ||
        demand.methods.some((method) => supply.methods.includes(method))) &&
      (!demand.settlementCurrencies?.length ||
        !supply.settlementCurrencies?.length ||
        demand.settlementCurrencies.some((currency) =>
          supply.settlementCurrencies.includes(currency),
        ))
    );
  }
  function eligible(item, today = now().slice(0, 10)) {
    return (
      ['need', 'offer'].includes(item.side) &&
      ['qualified', 'discussion', 'agreed'].includes(item.status) &&
      item.verification === 'verified' &&
      (!item.expires_at || item.expires_at >= today)
    );
  }
  function sourcingLeads(opportunities, introductions, agreements) {
    const today = now().slice(0, 10);
    const inProgress = new Set([
      ...introductions.filter((intro) => intro.status !== 'lost').map((intro) => intro.demand_id),
      ...agreements.filter((agreement) => agreement.ends_on >= today).map((a) => a.opportunity_id),
    ]);
    const openDemand = opportunities.filter(
      (item) =>
        item.side === 'need' &&
        !['agreed', 'closed'].includes(item.status) &&
        item.owner !== 'deployment-verification' &&
        (!item.expires_at || item.expires_at >= today) &&
        item.profile.countries?.length &&
        item.profile.capabilities?.length &&
        !inProgress.has(item.id),
    );
    if (!openDemand.length) return [];
    const demand = openDemand.filter((item) => eligible(item, today));

    const offersByIndustry = new Map();
    const offers = demand.length
      ? db
          .prepare(
            `SELECT company_id,industry,profile FROM opportunities
       WHERE side='offer' AND verification='verified' AND owner<>'deployment-verification'
         AND status IN ('qualified','discussion','agreed') AND (expires_at='' OR expires_at>=?)`,
          )
          .all(today)
      : [];
    for (const row of offers) {
      if (!offersByIndustry.has(row.industry)) offersByIndustry.set(row.industry, []);
      offersByIndustry.get(row.industry).push({ ...row, profile: asJson(row.profile) });
    }
    const gaps = demand.filter(
      (item) => !offersByIndustry.get(item.industry)?.some((offer) => compatible(item, offer)),
    );
    const groups = new Map();
    const byOpportunity = new Map();
    for (const item of gaps) {
      const routes = [];
      for (const country of item.profile.countries) {
        for (const method of item.profile.methods || []) {
          if (!methodsByCountry.get(country)?.includes(method)) continue;
          const key = JSON.stringify([item.industry, country, method]);
          if (!groups.has(key)) groups.set(key, { country, method, companies: new Set() });
          const group = groups.get(key);
          group.companies.add(item.company_id);
          routes.push(group);
        }
      }
      byOpportunity.set(item.id, routes);
    }
    return openDemand
      .filter(
        (item) => byOpportunity.has(item.id) || sourcingRequests.has(item.profile.requestedService),
      )
      .map(({ id, profile }) => {
        const routes = byOpportunity.get(id) ?? [];
        const repeated = routes.reduce(
          (best, route) => (route.companies.size > (best?.companies.size ?? 1) ? route : best),
          null,
        );
        return {
          id,
          ...(sourcingRequests.has(profile.requestedService) ? { quoteRequested: true } : {}),
          repeated: repeated
            ? {
                country: repeated.country,
                method: repeated.method,
                companies: repeated.companies.size,
              }
            : null,
        };
      })
      .sort(
        (a, b) =>
          Number(Boolean(b.quoteRequested)) - Number(Boolean(a.quoteRequested)) ||
          (b.repeated?.companies ?? 1) - (a.repeated?.companies ?? 1),
      );
  }
  function sourcingPipeline(...entries) {
    const opportunities = `FROM opportunities WHERE owner<>'deployment-verification'
      AND CASE WHEN json_valid(attribution) THEN json_extract(attribution, '$.entry') END
      IN (${entries.map(() => '?').join(',')})`;
    return {
      briefs: db.prepare(`SELECT COUNT(*) AS count ${opportunities}`).get(...entries).count,
      collected: db
        .prepare(
          `WITH attributed AS (SELECT id ${opportunities})
         SELECT r.currency,SUM(r.amount_minor) AS amount_minor FROM revenue_entries r
         JOIN agreements a ON a.id=r.agreement_id
         LEFT JOIN introductions i ON i.id=a.introduction_id
         JOIN attributed ON attributed.id=COALESCE(i.demand_id,a.opportunity_id)
         WHERE r.status='received' GROUP BY r.currency ORDER BY r.currency`,
        )
        .all(...entries),
    };
  }
  function patch(id, body) {
    const item = get(id);
    if (!item) throw error('Opportunity not found.', 404);
    const next = {
      status: body.status ?? item.status,
      verification: body.verification ?? item.verification,
      evidence: str(body.evidence ?? item.evidence, 1500),
      owner: str(body.owner ?? item.owner, 100),
      follow_up: str(body.follow_up ?? item.follow_up, 10),
      expires_at: str(body.expires_at ?? item.expires_at, 10),
      share_consent:
        typeof body.share_consent === 'boolean' ? Number(body.share_consent) : item.share_consent,
    };
    if (!states.has(next.status) || !verificationStates.has(next.verification))
      throw error('Unknown qualification state.');
    for (const key of ['follow_up', 'expires_at'])
      if (next[key] && !validDate(next[key])) throw error('Use a valid date.');
    if ((next.verification === 'verified' || next.share_consent) && next.evidence.length < 10)
      throw error('Record verification and sharing-permission evidence before confirming.');
    if (next.status === 'qualified' && next.verification !== 'verified')
      throw error('Verification is required before qualification.');
    let profile = item.profile,
      side = item.side,
      industry = item.industry;
    if (body.profile) {
      const contact = db
        .prepare('SELECT contact FROM network_contacts WHERE company_id=? LIMIT 1')
        .get(item.company_id)?.contact;
      const checked = validateOpportunity({
        ...body.profile,
        ...(item.profile.intake ? { message: '', language: item.profile.language } : {}),
        requestedService: item.profile.requestedService,
        contact,
        consent: true,
      });
      const { contact: _contact, company: _company, attribution: _attribution, ...scope } = checked;
      profile = { ...scope, legacy: !!item.legacy_id };
      if (item.profile.intake)
        Object.assign(profile, {
          intake: { ...item.profile.intake, classified: true },
          message: item.profile.message,
          consentVersion: item.profile.consentVersion,
        });
      side = checked.side;
      industry = checked.industry;
      next.verification = 'unverified';
      next.status = 'review';
      next.share_consent = 0;
      next.evidence = '';
    }
    if (
      item.profile.intake &&
      side === 'unclassified' &&
      (next.verification === 'verified' ||
        next.share_consent ||
        ['qualified', 'discussion', 'agreed'].includes(next.status))
    )
      throw error('Confirm the business scope before qualification.');
    transaction(db, () => {
      db.prepare('UPDATE opportunities SET profile=?,side=?,industry=? WHERE id=?').run(
        JSON.stringify(profile),
        side,
        industry,
        id,
      );
      db.prepare(
        'UPDATE opportunities SET status=?,verification=?,evidence=?,owner=?,follow_up=?,expires_at=?,share_consent=?,updated_at=? WHERE id=?',
      ).run(
        next.status,
        next.verification,
        next.evidence,
        next.owner,
        next.follow_up,
        next.expires_at,
        next.share_consent,
        now(),
        id,
      );
      if (item.legacy_id) {
        const prior = db.prepare('SELECT status FROM applications WHERE id=?').get(item.legacy_id);
        const compat = next.status === 'unsuitable' ? 'closed' : next.status;
        db.prepare('UPDATE applications SET status=?,updated_at=? WHERE id=?').run(
          compat,
          now(),
          item.legacy_id,
        );
        db.prepare(
          'INSERT INTO audit_log(application_id,at,from_status,to_status) VALUES(?,?,?,?)',
        ).run(item.legacy_id, now(), prior.status, compat);
      }
      event(
        id,
        'qualification',
        JSON.stringify({
          before: {
            status: item.status,
            verification: item.verification,
            share_consent: item.share_consent,
            owner: item.owner,
            follow_up: item.follow_up,
            expires_at: item.expires_at,
            evidence: item.evidence,
            profile: item.profile,
          },
          after: { ...next, profile },
        }),
      );
    });
    return get(id);
  }
  function introduce(body) {
    const demand = get(body.demandId),
      supply = get(body.supplyId);
    if (
      !demand ||
      !supply ||
      demand.side !== 'need' ||
      supply.side !== 'offer' ||
      !candidates(demand.id).some((c) => c.id === supply.id)
    )
      throw error('Select two eligible, compatible, verified opportunities.');
    if (!demand.share_consent || !supply.share_consent)
      throw error('Both parties must permit sharing before an introduction.');
    const evidence = str(body.evidence, 1500);
    if (evidence.length < 10) throw error('Record the scope and permission evidence.');
    const existing = db
      .prepare('SELECT * FROM introductions WHERE demand_id=? AND supply_id=?')
      .get(demand.id, supply.id);
    if (existing) return existing;
    const id = crypto.randomUUID(),
      at = now();
    transaction(db, () => {
      db.prepare(
        'INSERT INTO introductions(id,demand_id,supply_id,evidence,created_at,updated_at) VALUES(?,?,?,?,?,?)',
      ).run(id, demand.id, supply.id, evidence, at, at);
      event(demand.id, 'introduction', 'Proposed introduction ' + id);
      event(supply.id, 'introduction', 'Proposed introduction ' + id);
    });
    return db.prepare('SELECT * FROM introductions WHERE id=?').get(id);
  }
  function agreement(body) {
    if (body.introductionId && body.opportunityId)
      throw error('Choose either an introduction or a sourcing client.');
    const intro = db
      .prepare('SELECT * FROM introductions WHERE id=?')
      .get(str(body.introductionId));
    const mandate =
      body.model === 'sourcing-project' && !body.introductionId
        ? get(str(body.opportunityId))
        : null;
    if (
      !mandate &&
      (!intro || !['introduced', 'discussion', 'agreed', 'won'].includes(intro.status))
    )
      throw error(
        'Record an actual introduction, or a qualified opportunity for a sourcing mandate.',
      );
    if (mandate && !eligible(mandate))
      throw error('Verify and qualify the client opportunity before recording a sourcing mandate.');
    if (!['revenue-share', 'success-fee', 'sourcing-project'].includes(body.model))
      throw error('Choose an agreement model.');
    const terms = str(body.terms, 3000),
      evidence = str(body.evidence, 1000),
      attribution = str(body.attribution, 1000);
    if (terms.length < 10 || evidence.length < 10 || attribution.length < 5)
      throw error('Record signed terms, attribution and agreement evidence.');
    if (!/^[A-Z]{3}$/.test(body.currency || ''))
      throw error('Use a three-letter reporting currency.');
    if (!validDate(body.startsOn) || !validDate(body.endsOn) || body.endsOn < body.startsOn)
      throw error('Record the agreement start and end dates.');
    const rate =
      body.rateBps === undefined || body.rateBps === null || body.rateBps === ''
        ? null
        : Number(body.rateBps);
    if (rate !== null && (!Number.isInteger(rate) || rate < 0 || rate > 10000))
      throw error('Revenue share must be between 0 and 10000 basis points.');
    const prior = db
      .prepare(
        'SELECT * FROM agreements WHERE introduction_id IS ? AND opportunity_id IS ? AND evidence=?',
      )
      .get(intro?.id || null, mandate?.id || null, evidence);
    if (prior) {
      if (
        prior.terms !== terms ||
        prior.attribution !== attribution ||
        prior.model !== body.model ||
        prior.currency !== body.currency ||
        prior.rate_bps !== rate ||
        prior.starts_on !== body.startsOn ||
        prior.ends_on !== body.endsOn
      )
        throw error('This agreement reference already has different terms.', 409);
      return { id: prior.id };
    }
    const id = crypto.randomUUID();
    transaction(db, () => {
      db.prepare(
        'INSERT INTO agreements(id,introduction_id,model,terms,attribution,currency,rate_bps,starts_on,ends_on,evidence,created_at,opportunity_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
      ).run(
        id,
        intro?.id || null,
        body.model,
        terms,
        attribution,
        body.currency,
        rate,
        body.startsOn,
        body.endsOn,
        evidence,
        now(),
        mandate?.id || null,
      );
      event(
        intro?.demand_id || mandate.id,
        'agreement',
        'Agreement ' + id + ' recorded; not a payment confirmation.',
      );
    });
    return { id };
  }
  function revenue(body) {
    const contract = db.prepare('SELECT * FROM agreements WHERE id=?').get(str(body.agreementId));
    if (!contract) throw error('Agreement not found.', 404);
    if (!Number.isSafeInteger(body.amountMinor) || body.amountMinor <= 0)
      throw error('Enter a positive amount in minor currency units.');
    if (body.currency !== contract.currency) throw error('Use the agreement reporting currency.');
    if (!['due', 'invoiced', 'received'].includes(body.status))
      throw error('Choose a revenue state.');
    if (body.receivedOn && (!validDate(body.receivedOn) || body.receivedOn > now().slice(0, 10)))
      throw error('Use the actual collection date, no later than today.');
    const evidence = str(body.evidence, 1000);
    if (
      !/^\d{4}-\d{2}$/.test(body.period || '') ||
      Number(body.period.slice(5)) < 1 ||
      Number(body.period.slice(5)) > 12 ||
      evidence.length < 5
    )
      throw error('Record a valid period and supporting statement or receipt.');
    const period = body.period;
    if (period < contract.starts_on.slice(0, 7) || period > contract.ends_on.slice(0, 7))
      throw error('The reporting period is outside the agreement term.');
    const existing = db
      .prepare(
        'SELECT id,amount_minor,currency FROM revenue_entries WHERE agreement_id=? AND period=? AND statement_ref=?',
      )
      .get(contract.id, period, evidence);
    if (existing) {
      if (existing.amount_minor !== body.amountMinor || existing.currency !== body.currency)
        throw error('This statement reference already has a different amount.', 409);
      return { id: existing.id };
    }
    const id = crypto.randomUUID();
    transaction(db, () => {
      db.prepare(
        'INSERT INTO revenue_entries(id,agreement_id,period,amount_minor,currency,status,evidence,statement_ref,created_at,collected_on) VALUES(?,?,?,?,?,?,?,?,?,?)',
      ).run(
        id,
        contract.id,
        period,
        body.amountMinor,
        body.currency,
        body.status,
        evidence,
        evidence,
        now(),
        body.status === 'received' ? body.receivedOn || now().slice(0, 10) : '',
      );
      const intro = db
        .prepare(
          'SELECT COALESCE(i.demand_id,a.opportunity_id) demand_id FROM agreements a LEFT JOIN introductions i ON i.id=a.introduction_id WHERE a.id=?',
        )
        .get(contract.id);
      event(
        intro.demand_id,
        'revenue-recorded',
        JSON.stringify({
          id,
          agreement: contract.id,
          period,
          amount_minor: body.amountMinor,
          currency: body.currency,
          status: body.status,
          evidence,
        }),
      );
    });
    return { id };
  }
  function merge(body) {
    if (body.sourceId === body.targetId) throw error('Choose two different company records.');
    const source = db.prepare('SELECT * FROM network_companies WHERE id=?').get(str(body.sourceId)),
      target = db.prepare('SELECT * FROM network_companies WHERE id=?').get(str(body.targetId));
    const evidence = str(body.evidence, 1000);
    if (!source || !target || evidence.length < 10)
      throw error('Confirm company identity with evidence before merging.');
    commercial.protectMerge(source.id, target.id);
    transaction(db, () => {
      const items = db.prepare('SELECT id FROM opportunities WHERE company_id=?').all(source.id);
      db.prepare('UPDATE network_contacts SET company_id=? WHERE company_id=?').run(
        target.id,
        source.id,
      );
      db.prepare('UPDATE opportunities SET company_id=?,updated_at=? WHERE company_id=?').run(
        target.id,
        now(),
        source.id,
      );
      for (const item of items)
        event(item.id, 'company-merge', source.id + ' → ' + target.id + ': ' + evidence);
      db.prepare('DELETE FROM network_companies WHERE id=?').run(source.id);
    });
    return { ok: true };
  }
  async function deliver(job, chatId) {
    if (chatId)
      return telegram.send(
        chatId,
        requestAlert(record(db.prepare(requestRows + ' WHERE o.id=?').get(job.opportunity_id)), {
          site: publicSiteUrl,
          occasion: job.last_error === unconfirmed ? 'repeated' : 'new',
        }),
      );
    const response = await send(notificationUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + notificationSecret,
        'Idempotency-Key': job.id,
      },
      body: JSON.stringify({
        event: 'opportunity.received',
        id: job.id,
        reference: job.reference,
        deskPath: '/admin',
      }),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
  }
  /* The outcome is written apart from the sending: a delivered alert whose record failed must not
     go out again, so only the record is tried once more. */
  async function settle(job, failure) {
    for (const wait of [0, 250, 1500]) {
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
      try {
        db.prepare(
          "UPDATE notification_outbox SET delivered_at=?,lease_until='',last_error=? WHERE id=?",
        ).run(failure ? '' : now(), failure, job.id);
        return true;
      } catch (e) {
        console.error('alert_outcome_not_recorded', {
          reference: job.reference,
          delivered: !failure,
          code: e.code || e.name,
        });
      }
    }
    return false;
  }
  async function flush() {
    if (sending || stopped) return;
    const chatId = telegram.chat();
    if (!chatId && !webhookConfigured) return;
    sending = true;
    try {
      for (let n = 0; n < 10 && !stopped; n++) {
        const job = transaction(db, () => {
          const job = db
            .prepare(
              `SELECT * FROM notification_outbox WHERE delivered_at='' AND ${notifyReal}
               AND next_at<=? AND lease_until<? ORDER BY next_at LIMIT 1`,
            )
            .get(now(), now());
          if (job) {
            const later = (ms) => new Date(Date.now() + ms).toISOString();
            db.prepare(
              'UPDATE notification_outbox SET attempts=attempts+1,next_at=?,lease_until=?,last_error=? WHERE id=?',
            ).run(
              later(Math.min(6 * 3600000, 30000 * 2 ** Math.min(job.attempts, 10))),
              later(60000),
              unconfirmed,
              job.id,
            );
          }
          return job;
        });
        if (!job) break;
        let failure = '';
        try {
          await deliver(job, chatId);
        } catch (e) {
          // Once an alert may have arrived, a later refusal does not undo that.
          failure =
            e.uncertain || job.last_error === unconfirmed
              ? unconfirmed
              : e.status || /^HTTP \d{3}$/.test(e.message)
                ? e.message
                : 'Delivery unavailable; retry scheduled.';
        }
        if (!(await settle(job, failure))) break;
      }
    } catch (e) {
      // Nothing waits for this run, so it reports the trouble itself. The queue keeps its jobs.
      console.error('alerts_interrupted', { code: e.code || e.name });
    } finally {
      sending = false;
    }
  }
  const timer = background ? setInterval(() => void flush(), 30000) : null;
  timer?.unref();
  if (background) queueMicrotask(() => void flush());
  return {
    commercial,
    telegram,
    get notificationConfigured() {
      return webhookConfigured || !!telegram.chat();
    },
    received: (key) =>
      !!db
        .prepare('SELECT 1 FROM opportunities WHERE request_key=?')
        .get(typeof key === 'string' ? key : ''),
    submit,
    thread,
    patch,
    candidates,
    introduce,
    agreement,
    revenue,
    merge,
    flush,
    syncLegacyStatus(id, status) {
      const item = get(id);
      if (item) {
        db.prepare('UPDATE opportunities SET status=?,updated_at=? WHERE id=?').run(
          status,
          now(),
          id,
        );
        event(id, 'legacy-status', status);
      }
    },
    /* The operator asks now, so nothing waits for its own time. */
    async retryAlerts() {
      db.prepare(
        "UPDATE notification_outbox SET next_at=? WHERE delivered_at='' AND lease_until<?",
      ).run(now(), now());
      await flush();
    },
    /* A check shows what an alert looks like on the latest request, if there is one. */
    async testAlert() {
      const latest = record(
        db
          .prepare(
            requestRows +
              " WHERE o.owner<>'deployment-verification' ORDER BY o.created_at DESC LIMIT 1",
          )
          .get(),
      );
      return telegram.send(
        telegram.chat(),
        latest
          ? requestAlert(latest, { site: publicSiteUrl, occasion: 'check' })
          : emptyAlert(publicSiteUrl),
      );
    },
    legacyReceived(id) {
      migrateDesk(db);
      const item = get(id);
      if (item) {
        db.prepare(
          'INSERT OR IGNORE INTO notification_outbox(id,opportunity_id,reference,next_at) VALUES(?,?,?,?)',
        ).run(crypto.randomUUID(), id, item.reference, now());
        if (background) queueMicrotask(() => void flush());
      }
    },
    updateRevenue(id, body) {
      const row = db.prepare('SELECT * FROM revenue_entries WHERE id=?').get(id);
      if (!row) throw error('Revenue entry not found.', 404);
      commercial.protectRevenue(id, body.status);
      if (body.receivedOn && (!validDate(body.receivedOn) || body.receivedOn > now().slice(0, 10)))
        throw error('Use the actual collection date, no later than today.');
      if (
        !['due', 'invoiced', 'received', 'void'].includes(body.status) ||
        str(body.evidence, 1000).length < 5
      )
        throw error('Record a valid state and supporting evidence.');
      transaction(db, () => {
        db.prepare('UPDATE revenue_entries SET status=?,evidence=?,collected_on=? WHERE id=?').run(
          body.status,
          str(body.evidence, 1000),
          body.status === 'received'
            ? body.receivedOn || row.collected_on || now().slice(0, 10)
            : '',
          id,
        );
        const intro = db
          .prepare(
            'SELECT COALESCE(i.demand_id,a.opportunity_id) demand_id FROM agreements a LEFT JOIN introductions i ON a.introduction_id=i.id WHERE a.id=?',
          )
          .get(row.agreement_id);
        event(
          intro.demand_id,
          'revenue-status',
          id + ': ' + row.status + ' → ' + body.status + ' — ' + str(body.evidence, 1000),
        );
      });
      return { ok: true };
    },
    detail(id) {
      const item = get(id);
      if (!item) throw error('Opportunity not found.', 404);
      return {
        ...item,
        events: db
          .prepare('SELECT * FROM desk_events WHERE opportunity_id=? ORDER BY id DESC')
          .all(id),
        candidates: candidates(id),
      };
    },
    note(id, body) {
      if (!get(id)) throw error('Opportunity not found.', 404);
      const note = str(body.note, 3000);
      if (!note) throw error('Write a note.');
      event(id, 'note', note);
      return { ok: true };
    },
    updateIntroduction(id, body) {
      const row = db.prepare('SELECT * FROM introductions WHERE id=?').get(id);
      if (!row) throw error('Introduction not found.', 404);
      if (!['proposed', 'introduced', 'discussion', 'agreed', 'won', 'lost'].includes(body.status))
        throw error('Unknown introduction state.');
      const evidence = str(body.evidence, 1500);
      if (evidence.length < 10) throw error('Record supporting evidence.');
      if (['introduced', 'discussion', 'agreed', 'won'].includes(body.status)) {
        const demand = get(row.demand_id),
          supply = get(row.supply_id);
        if (
          !demand?.share_consent ||
          !supply?.share_consent ||
          !candidates(row.demand_id).some((c) => c.id === row.supply_id)
        )
          throw error(
            'Reconfirm both parties’ current scope, verification and permission before proceeding.',
          );
      }
      transaction(db, () => {
        db.prepare('UPDATE introductions SET status=?,evidence=?,updated_at=? WHERE id=?').run(
          body.status,
          evidence,
          now(),
          id,
        );
        event(
          row.demand_id,
          'introduction-status',
          id + ': ' + row.status + ' → ' + body.status + ' — ' + evidence,
        );
        event(
          row.supply_id,
          'introduction-status',
          id + ': ' + row.status + ' → ' + body.status + ' — ' + evidence,
        );
      });
      return { ok: true };
    },
    report() {
      const opportunities = db
        .prepare(requestRows + ' ORDER BY o.created_at DESC LIMIT 1000')
        .all()
        .map(record);
      const introductions = db
        .prepare('SELECT * FROM introductions ORDER BY created_at DESC')
        .all();
      const agreements = db.prepare('SELECT * FROM agreements ORDER BY created_at DESC').all();
      return {
        commercial: commercial.report(),
        opportunities,
        sourcingLeads: sourcingLeads(opportunities, introductions, agreements),
        atlasPipeline: sourcingPipeline('payment-atlas'),
        feeCheckPipeline: sourcingPipeline('payment-fee-check'),
        pixFitPipeline: sourcingPipeline('pix-fit-check'),
        providerFitPipeline: sourcingPipeline(
          'provider-fit-check',
          'pix-fit-check',
          'crypto-fit-check',
        ),
        companies: db
          .prepare(
            'SELECT c.*,(SELECT group_concat(contact) FROM network_contacts WHERE company_id=c.id) AS contacts FROM network_companies c ORDER BY c.created_at DESC',
          )
          .all(),
        introductions,
        agreements,
        revenue: db.prepare('SELECT * FROM revenue_entries ORDER BY created_at DESC').all(),
        totals: db
          .prepare(
            "SELECT currency,status,SUM(amount_minor) AS amount_minor FROM revenue_entries WHERE status<>'void' GROUP BY currency,status",
          )
          .all(),
        notifications: {
          configured: webhookConfigured || !!telegram.chat(),
          telegram: telegram.status(),
          jobs: db
            .prepare(
              `SELECT reference,attempts,next_at,delivered_at,last_error FROM notification_outbox
               WHERE ${notifyReal} ORDER BY next_at DESC LIMIT 50`,
            )
            .all(),
          pending: db
            .prepare(
              `SELECT COUNT(*) AS count FROM notification_outbox WHERE delivered_at='' AND ${notifyReal}`,
            )
            .get().count,
          failed: db
            .prepare(
              `SELECT COUNT(*) AS count FROM notification_outbox
               WHERE delivered_at='' AND attempts>0 AND lease_until<? AND ${notifyReal}`,
            )
            .get(now()).count,
        },
      };
    },
    async stop() {
      stopped = true;
      clearInterval(timer);
      while (sending) await new Promise((resolve) => setTimeout(resolve, 20));
    },
  };
}
