import assert from 'node:assert/strict';
import test from 'node:test';

/* A window with only what the module touches: a height to scroll through and the reader's hands. */
function fakeWindow() {
  const listeners = new Map();
  const window = {
    scrollY: 0,
    innerHeight: 800,
    page: 3000,
    timers: new Set(),
    addEventListener(type, run, { signal } = {}) {
      const runs = listeners.get(type) ?? new Set();
      listeners.set(type, runs.add(run));
      signal?.addEventListener('abort', () => runs.delete(run));
    },
    scrollTo({ top }) {
      window.scrollY = Math.max(0, Math.min(top, window.page - window.innerHeight));
      window.emit('scroll');
    },
    setTimeout(run) {
      window.timers.add(run);
      return run;
    },
    clearTimeout: (run) => window.timers.delete(run),
    emit: (type) => [...(listeners.get(type) ?? [])].forEach((run) => run()),
    grow(page) {
      window.page = page;
      window.sizes.forEach((run) => run());
    },
    sizes: new Set(),
  };
  return window;
}

const kept = new Map();
const window = fakeWindow();
Object.assign(globalThis, {
  window,
  document: { body: {}, documentElement: { dataset: {} }, readyState: 'loading' },
  history: { scrollRestoration: 'auto' },
  sessionStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) },
  ResizeObserver: class {
    constructor(run) {
      this.run = run;
    }
    observe() {
      window.sizes.add(this.run);
    }
    disconnect() {
      window.sizes.delete(this.run);
    }
  },
});
const { enterPlace, holdPlace, notePlace, startPlaces } =
  await import('../src/components/readerPlace.ts');
const list = { key: 'a1', pathname: '/markets', hash: '' };
const country = { key: 'b2', pathname: '/markets/kenya', hash: '' };

test('Back returns to where the reader left the page, even while it is still growing', () => {
  const stop = startPlaces();
  assert.equal(enterPlace(list), undefined);
  window.scrollTo({ top: 1500 });
  window.emit('click');

  assert.equal(enterPlace(country), undefined);
  window.scrollTo({ top: 0 });
  window.emit('popstate');

  const left = enterPlace(list);
  assert.equal(left, 1500);
  // The list has not been drawn yet: the page is too short for its place.
  window.page = 1000;
  holdPlace(left);
  assert.equal(window.scrollY, 200);
  window.grow(3000);
  assert.equal(window.scrollY, 1500);

  // The first touch ends the holding, and what follows is the reader's own.
  window.emit('wheel');
  window.scrollTo({ top: 400 });
  window.grow(3600);
  assert.equal(window.scrollY, 400);
  window.emit('click');
  assert.equal(enterPlace(country), 0);
  assert.equal(enterPlace(list), 400);
  stop();
});

test('A place is written down only once the page has been brought to it', () => {
  const stop = startPlaces();
  enterPlace(list);
  window.scrollTo({ top: 900 });
  notePlace();
  const left = enterPlace(list);
  window.page = 850;
  holdPlace(left);
  window.emit('click');
  assert.equal(enterPlace(list), 900);
  stop();
});

test('The places outlive a reload, which the browser is left to restore', () => {
  const stop = startPlaces();
  assert.equal(history.scrollRestoration, 'manual');
  enterPlace(list);
  window.page = 3000;
  window.scrollTo({ top: 1200 });
  window.emit('pagehide');
  assert.equal(history.scrollRestoration, 'auto');
  const saved = new Map(JSON.parse(kept.get('vladdos-places-v1')));
  assert.equal(saved.get('a1 /markets '), 1200);
  stop();
});
