import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { worker } from '../tools/pwa.mjs';

/** Run the generated service worker against a tiny stand-in for the browser. */
function run(version, files, stores) {
  const handlers = {};
  const key = (r) => (typeof r === 'string' ? r : r.url.replace('https://x/', '')).split('?')[0];
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (k) => stores.delete(k),
    open: async (k) => {
      if (!stores.has(k)) stores.set(k, new Map());
      const s = stores.get(k);
      return { put: async (r, res) => s.set(key(r), res), match: async (r, o) => (o?.ignoreVary && o.ignoreSearch ? s.get(key(r)) : undefined) }; // (strict lookups miss, as with real servers)
    },
  };
  const net = [];
  const self = { addEventListener: (t, fn) => { handlers[t] = fn; }, skipWaiting() { self.skipped = true; }, clients: { claim: async () => {} } };
  const fetch = async (r) => { net.push(key(r)); return { ok: key(r) !== 'missing', status: 404, from: `net ${version} ${key(r)}` }; };
  vm.runInNewContext(worker(version, files), { self, caches, fetch, URL, location: { origin: 'https://x' }, Promise, Array, Error });
  const fire = async (type, e = {}) => { let p; handlers[type]({ waitUntil: (x) => { p = x; }, respondWith: (x) => { p = x; }, ...e }); return p; };
  const get = (url, mode = 'cors', method = 'GET') => fire('fetch', { request: { url, mode, method } });
  return { fire, get, net, self };
}

test('the offline copy answers everything, one version at a time', async () => {
  const stores = new Map([['someone-elses', new Map()]]);
  const a = run('1', ['index.html', 'a.js'], stores);
  await a.fire('install');
  await a.fire('activate');
  assert.equal((await a.get('https://x/a.js?v=2')).from, 'net 1 a.js');
  assert.equal((await a.get('https://x/', 'navigate')).from, 'net 1 index.html');
  assert.equal(a.net.length, 2); // nothing was fetched again

  const b = run('2', ['index.html', 'b.js'], stores);
  await b.fire('install');
  assert.equal((await a.get('https://x/a.js')).from, 'net 1 a.js'); // the old version still works meanwhile
  assert.equal(b.self.skipped, undefined); // and waits for the player
  await b.fire('message', { data: 'activate' });
  assert.equal(b.self.skipped, true);
  await b.fire('activate');
  assert.deepEqual([...stores.keys()].sort(), ['pixel-pals-2', 'someone-elses']);
  assert.equal(await b.get('https://elsewhere/x.js'), undefined); // other sites are left alone
});

test('an incomplete download is never installed', async () => {
  await assert.rejects(run('3', ['index.html', 'missing'], new Map()).fire('install'));
});

test('manifest: icons exist and it opens sideways', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../public/manifest.webmanifest', import.meta.url)));
  assert.equal(m.orientation, 'landscape');
  for (const i of m.icons) assert.ok(fs.existsSync(new URL(`../public/${i.src}`, import.meta.url)), i.src);
});
