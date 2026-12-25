import test from 'node:test';
import assert from 'node:assert/strict';

test('first-touch referral survives campaign changes and reloads while privacy signals disable attribution', async (t) => {
  const originals = Object.fromEntries(
    ['window', 'document', 'navigator', 'sessionStorage'].map((key) => [
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    ]),
  );
  t.after(() => {
    for (const [key, descriptor] of Object.entries(originals)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const entries = new Map();
  const values = {
    window: { location: new URL('https://network.example/?ref=first-partner&utm_source=linkedin') },
    document: { referrer: '' },
    navigator: { doNotTrack: '0' },
    sessionStorage: {
      getItem: (key) => entries.get(key),
      setItem: (key, value) => entries.set(key, value),
    },
  };
  for (const [key, value] of Object.entries(values))
    Object.defineProperty(globalThis, key, { configurable: true, value });
  const first = await import('../src/components/acquisition.ts?first-touch');
  assert.equal(first.acquisition().ref, 'first-partner');
  values.window.location = new URL(
    'https://network.example/join?ref=competing-partner&utm_source=other',
  );
  const reloaded = await import('../src/components/acquisition.ts?after-reload');
  assert.equal(reloaded.acquisition().ref, 'first-partner');
  assert.equal(reloaded.acquisition().source, 'linkedin');
  values.navigator.doNotTrack = '1';
  assert.deepEqual(reloaded.acquisition(), {});
  values.navigator.doNotTrack = '0';
  values.navigator.globalPrivacyControl = true;
  assert.deepEqual(reloaded.acquisition(), {});
});

test('the first page of a visit says so once, and a press on an outside link is counted by name', async (t) => {
  const globals = ['window', 'document', 'navigator', 'sessionStorage', 'fetch', 'Element'];
  const originals = globals.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  t.after(() => {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const sent = [];
  const heard = new Map();
  const entries = new Map();
  class Element {
    constructor(link) {
      this.closest = () => link;
    }
  }
  const values = {
    Element,
    window: { location: new URL('https://network.example/tools?ref=first-partner') },
    document: {
      referrer: '',
      addEventListener: (kind, listener) => heard.set(kind, listener),
      removeEventListener: (kind) => heard.delete(kind),
    },
    navigator: { doNotTrack: '0' },
    sessionStorage: {
      getItem: (key) => entries.get(key),
      setItem: (key, value) => entries.set(key, value),
    },
    fetch: async (route, { body, keepalive }) => {
      assert.equal(keepalive, true);
      sent.push([route, JSON.parse(body)]);
    },
  };
  for (const [key, value] of Object.entries(values))
    Object.defineProperty(globalThis, key, { configurable: true, value });
  const { countOutbound, recordPage } = await import('../src/components/acquisition.ts?counting');
  recordPage('/tools');
  recordPage('/markets');
  const link = (href, dataset = {}) => ({
    origin: new URL(href).origin,
    dataset,
    getAttribute: () => href,
  });
  const press = (target, button = 0) =>
    heard.get(button ? 'auxclick' : 'click')?.({ button, target });
  const stop = countOutbound();
  press(new Element(link('https://provider.example/docs')));
  press(
    new Element(link('https://partner.example/?r=1', { partner: 'oxapay', place: 'thread' })),
    1,
  );
  // The menu button, a link inside the site and a press on no link at all.
  press(new Element(link('https://provider.example/docs')), 2);
  press(new Element(link('https://network.example/markets')));
  press(new Element(null));
  const attribution = { ref: 'first-partner', landing: '/tools' };
  assert.deepEqual(sent, [
    ['/api/events', { path: '/tools', visit: true, attribution }],
    ['/api/events', { path: '/markets', attribution }],
    ['/api/clicks', { path: '/tools', url: 'https://provider.example/docs', attribution }],
    ['/api/clicks', { path: '/tools', program: 'oxapay', place: 'thread', attribution }],
  ]);
  // The same visit after a reload is not a new one.
  const reloaded = await import('../src/components/acquisition.ts?counting-after-reload');
  reloaded.recordPage('/tools');
  assert.equal(sent.at(-1)[1].visit, undefined);
  // A reader who asks not to be tracked sends nothing at all.
  values.navigator.globalPrivacyControl = true;
  const before = sent.length;
  recordPage('/about');
  press(new Element(link('https://provider.example/docs')));
  assert.equal(sent.length, before);
  stop();
  assert.equal(heard.size, 0);
});
