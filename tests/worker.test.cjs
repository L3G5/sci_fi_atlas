'use strict';
// Exercise both generations of the service worker, including partial installs.
// The test uses in-memory CacheStorage with real URLs from the site manifest.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const docs = path.resolve(__dirname, '../docs');
const worker = fs.readFileSync(path.join(docs, 'worker.js'), 'utf8');
const scope = 'https://atlas.test/sci_fi_atlas/';
const prefix = 'sf-atlas:' + scope + ':';
const films = 'sf-atlas:https://atlas.test/soviet_movies/:other';
const volume = 'data/' + require('../docs/data/catalogue.json').volumes[0];

function fixture() {
  const entries = new Map([[films, new Map()]]);
  const cacheStorage = {
    keys: async () => [...entries.keys()],
    delete: async (key) => entries.delete(key),
    open: async (key) => {
      if (!entries.has(key)) entries.set(key, new Map());
      const records = entries.get(key);
      return {
        put: async (target, response) => records.set(target, response),
        match: async (target) => records.get(target),
      };
    },
  };
  function load(generation, missing) {
    const calls = [],
      events = {};
    let claimed = false;
    const self = {
      location: new URL('worker.js', scope),
      registration: { scope },
      clients: {
        claim: async () => {
          claimed = true;
        },
      },
      addEventListener(event, listener) {
        events[event] = listener;
      },
    };
    const source = worker.replace(/prefix \+ '[a-f0-9]{20}'/, "prefix + '" + generation + "'");
    vm.runInNewContext(source, {
      URL,
      self,
      caches: cacheStorage,
      fetch: async (target, opts) => {
        assert.equal(opts?.credentials, 'omit');
        assert.ok(target.startsWith(scope));
        const file = target.slice(scope.length);
        assert.ok(fs.existsSync(path.join(docs, file)), file);
        calls.push(file);
        return { file, ok: file !== missing, redirected: false, generation };
      },
    });
    function trigger(type, request) {
      let promise;
      const capture = (p) => {
        promise = p;
      };
      events[type]({ request, waitUntil: capture, respondWith: capture });
      return promise;
    }
    return {
      calls,
      claimed: () => claimed,
      install: () => trigger('install'),
      activate: () => trigger('activate'),
      get: (name, init) => trigger('fetch', new Request(new URL(name, scope), init)),
    };
  }
  return { load, entries };
}

test('Offline cache covers both editions and only intercepts public Atlas files', async () => {
  const { load } = fixture(),
    v = load('release');
  await v.install();
  await v.activate();
  assert.ok(v.claimed());
  assert.ok(v.calls.includes('index.html'));
  assert.ok(v.calls.includes('privacy.html'));
  const catalogue = require('../docs/data/catalogue.json');
  for (const file of [...catalogue.map, ...catalogue.volumes]) assert.ok(v.calls.includes('data/' + file));
  const total = v.calls.length;
  assert.equal((await v.get('?version=1#work=482c5ea434a')).file, 'index.html');
  assert.equal((await v.get(volume)).file, volume);
  assert.equal(v.calls.length, total);
  for (const url of [
    '../soviet_movies/',
    'https://accounts.google.com/gsi/client',
    'https://www.googleapis.com/drive/v3/files',
    'library.json',
  ])
    assert.equal(v.get(url), undefined);
  assert.equal(v.get('index.html', { headers: { Authorization: 'Bearer example' } }), undefined);
  assert.equal(v.get('index.html', { method: 'POST' }), undefined);
});

test('A failed release preserves the previous cache and upgrades reuse content-addressed volumes', async () => {
  const { load, entries } = fixture(),
    first = load('first');
  await first.install();
  await first.activate();
  const broken = load('broken', 'index.html');
  await assert.rejects(broken.install(), /Missing atlas file/);
  assert.equal(broken.claimed(), false);
  assert.equal((await first.get('')).generation, 'first');
  assert.ok(entries.has(prefix + 'first'));
  const next = load('next');
  await next.install();
  assert.ok(!next.calls.some((file) => file.endsWith('.bin')));
  assert.equal((await next.get(volume)).generation, 'first');
  assert.equal((await next.get('')).generation, 'next');
  await next.activate();
  assert.deepEqual([...entries.keys()].sort(), [films, prefix + 'next'].sort());
});
