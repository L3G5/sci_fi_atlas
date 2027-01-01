'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../docs/app/library.js');
const clone = (d) => L.unpack(L.pack(d));
const note = 'work:482c5ea434a:note',
  review = 'work:482c5ea434a:review';
const saved = 'member:saved:482c5ea434a',
  folder = 'folder:books',
  member = 'member:books:482c5ea434a';
const equalContents = (a, b) => assert.deepEqual(L.unpack(L.pack(a)), L.unpack(L.pack(b)));
const edit = (d, key, value, actor) => L.commit(d, { [key]: value }, actor, 1234);

test('Journal, presets, folders and memberships retain stable string IDs', () => {
  const d = L.blank();
  const fields = {
    [folder]: 'New worlds',
    [member]: true,
    [saved]: true,
    [note]: 'Note\n二',
    [review]: 'A review',
    'work:482c5ea434a:status': { state: 'finished', date: '2024-02-29' },
    'work:482c5ea434a:rating': 5,
    'preset:abc': { name: 'Rare', query: { filter: { lang: ['pl', 'fr'] } } },
  };
  assert.ok(L.commit(d, fields, 'phone'));
  assert.equal(L.commit(d, fields, 'phone'), false);
  const round = clone(d);
  assert.deepEqual(round, d);
  const lib = L.indexes(round);
  assert.equal(lib.entries.get('482c5ea434a').review, 'A review');
  assert.ok(lib.folders.get('saved').ids.has('482c5ea434a'));
  assert.deepEqual(lib.memberships.get('482c5ea434a').sort(), ['books', 'saved']);
  assert.equal(lib.presets.get('abc').name, 'Rare');
});
test('Offline changes to different fields merge in both orders regardless of clock skew', () => {
  const desktop = L.blank(),
    phone = L.blank();
  L.commit(desktop, { [note]: 'Clocks' }, 'pc', 123456);
  L.commit(phone, { [review]: 'read' }, 'phone', 100);
  const merged = L.merge([phone, desktop]);
  assert.deepEqual(merged.conflicts, []);
  equalContents(merged.proposed, L.merge([desktop, phone]).proposed);
  assert.equal(L.value(merged.proposed, review), 'read');
  assert.equal(L.value(merged.proposed, note), 'Clocks');
  const old = clone(merged.proposed);
  L.commit(merged.proposed, { [note]: null }, 'phone', 101);
  const next = L.merge([merged.proposed, old, desktop]);
  assert.equal(next.conflicts.length, 0);
  assert.equal(L.value(next.proposed, note), null);
});
test('Conflicting edits require a choice that dominates both replicas', () => {
  const d = L.blank();
  edit(d, note, 'start', 'first');
  const a = clone(d),
    b = clone(d);
  edit(a, note, 'one', 'pc');
  edit(b, note, 'two', 'phone');
  const plan = L.merge([a, b]);
  assert.deepEqual(
    plan.conflicts.map((c) => c.key),
    [note]
  );
  assert.throws(() => L.resolve(plan, {}, 'chosen'));
  const result = L.resolve(plan, { [note]: 'one\n\ntwo' }, 'chosen');
  for (const original of [d, a, b]) {
    const merged = L.merge([original, result]);
    assert.equal(merged.conflicts.length, 0);
    assert.equal(L.value(merged.proposed, note), 'one\n\ntwo');
  }
});
test('Concurrent equal edits retain both causes after a later deletion', () => {
  const a = L.blank(),
    b = L.blank();
  edit(a, saved, true, 'pc');
  edit(b, saved, true, 'phone');
  const x = clone(L.merge([a, b]).proposed);
  assert.equal(x.cells[saved][4].length, 1);
  edit(a, saved, null, 'pc');
  const result = L.merge([x, a]);
  assert.equal(result.conflicts.length, 1);
  assert.deepEqual(result.conflicts[0].options.map((o) => o.value).sort(), [null, true]);
  const joined = clone(x);
  edit(joined, saved, null, 'third');
  assert.equal(L.merge([joined, b]).conflicts.length, 0);
});
test('Deletion concurrent with a folder addition never creates dangling members', () => {
  const a = L.blank();
  edit(a, folder, 'Reading group', 'pc');
  const b = clone(a);
  edit(a, folder, null, 'pc');
  edit(b, member, true, 'phone');
  const plan = L.merge([a, b]);
  assert.ok(plan.conflicts[0].deletedFolder);
  const resolved = L.resolve(plan, { [folder]: null }, 'chosen');
  assert.equal(L.value(resolved, member), null);
  assert.equal(L.merge([resolved, a, b]).conflicts.length, 0);
});
test('Reject malformed imports and invalid values atomically', () => {
  const bad = [
    [note, 'a'.repeat(50001)],
    ['work:482c5ea434a:status', { state: 'finished', date: '2025-02-29' }],
    ['work:482c5ea434a:rating', 6],
    ['movie:1:note', 'x'],
    ['member:foo:BAD', true],
    ['preset:x', { name: 'Bad', query: JSON.parse('{"__proto__":true}') }],
    ['folder:saved', 'Bad'],
  ];
  for (const [k, v] of bad) {
    const d = L.blank();
    assert.throws(() => L.commit(d, { [saved]: true, [k]: v }, 'tab'));
    assert.deepEqual(d, L.blank());
  }
  assert.throws(() => L.unpack({ version: 1, format: 'kino-sssr-library', edits: [], clock: {} }));
  const d = L.blank();
  edit(d, note, 'hello', 'pc');
  const e = JSON.parse(L.pack(d));
  e.edits[0][1]++;
  assert.throws(() => L.unpack(e));
  const dup = clone(d);
  dup.cells[note][0] = 'different';
  assert.throws(() => L.merge([dup, d]));
});
test('A full-catalogue group edit and clearing it remain compact', () => {
  const d = L.blank(),
    all = {};
  for (let i = 0; i < 5538; i++) all['member:saved:' + i.toString(16).padStart(11, '0')] = true;
  L.commit(d, all, 'test');
  const packed = L.pack(d);
  assert.ok(packed.length < 200000);
  assert.equal(L.indexes(L.unpack(packed)).folders.get('saved').ids.size, 5538);
  const old = clone(d);
  L.commit(d, Object.fromEntries(Object.keys(all).map((k) => [k, null])), 'test');
  assert.equal(L.indexes(L.merge([d, old]).proposed).folders.get('saved').ids.size, 0);
});
