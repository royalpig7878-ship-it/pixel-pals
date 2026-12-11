import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SaveSystem } from '../src/systems/SaveSystem.js';

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

test('round-trips data with version and timestamp', () => {
  const s = new SaveSystem({ key: 't', version: 1, storage: new FakeStorage() });
  assert.equal(s.hasSave(), false);
  s.save({ pet: { name: 'Pip' } }, 1234);
  const res = s.load();
  assert.equal(res.ok, true);
  assert.equal(res.data.pet.name, 'Pip');
  assert.equal(res.savedAt, 1234);
});

test('falls back to the backup when the primary save is corrupted', () => {
  const storage = new FakeStorage();
  const s = new SaveSystem({ key: 't', version: 1, storage });
  s.save({ n: 1 });
  s.save({ n: 2 });
  storage.setItem('t', '{not json');
  const res = s.load();
  assert.equal(res.ok, true);
  assert.equal(res.fromBackup, true);
  assert.equal(res.data.n, 1);
});

test('runs migrations from older versions and rejects newer ones', () => {
  const storage = new FakeStorage();
  new SaveSystem({ key: 't', version: 1, storage }).save({ coins: 5 });
  const v2 = new SaveSystem({ key: 't', version: 2, storage, migrations: { 1: (d) => ({ ...d, gems: 0 }) } });
  const res = v2.load();
  assert.equal(res.ok, true);
  assert.deepEqual(res.data, { coins: 5, gems: 0 });

  const old = new SaveSystem({ key: 't', version: 1, storage });
  v2.save({ coins: 1 });
  v2.clear();
  v2.save({ coins: 1 });
  storage.removeItem('t.backup');
  assert.equal(old.load().ok, false);
});

test('export/import string round-trip, including unicode names', () => {
  const s = new SaveSystem({ key: 't', version: 1, storage: new FakeStorage() });
  const str = s.exportString({ pet: { name: 'Mochi ♥' } });
  const res = s.importString(str);
  assert.equal(res.ok, true);
  assert.equal(res.data.pet.name, 'Mochi ♥');
  assert.equal(s.importString('garbage!').ok, false);
});
