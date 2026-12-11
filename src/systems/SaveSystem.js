// Versioned save persistence on top of localStorage (or any Storage-like object).
// Keeps a backup of the previous save so a corrupted write never loses the pet.

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
}

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    const ls = globalThis.localStorage;
    const probe = '__pixelpals_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return new MemoryStorage(); // private browsing / storage disabled
  }
}

export class SaveSystem {
  /**
   * @param {{key:string, version:number, storage?:Storage, migrations?:Object<number,function>}} opts
   * migrations[n] upgrades data saved at version n to version n+1.
   */
  constructor({ key, version, storage, migrations = {} }) {
    this.key = key;
    this.backupKey = `${key}.backup`;
    this.version = version;
    this.migrations = migrations;
    this.storage = resolveStorage(storage);
    this.persistent = !(this.storage instanceof MemoryStorage);
  }

  hasSave() {
    return this.storage.getItem(this.key) !== null || this.storage.getItem(this.backupKey) !== null;
  }

  /** @returns {{ok:true, data:object, savedAt:number, fromBackup:boolean} | {ok:false, error:string}} */
  load() {
    const primary = this.#read(this.key);
    if (primary.ok) return { ...primary, fromBackup: false };
    const backup = this.#read(this.backupKey);
    if (backup.ok) return { ...backup, fromBackup: true };
    return { ok: false, error: primary.error };
  }

  save(data, now = Date.now()) {
    const envelope = JSON.stringify({ version: this.version, savedAt: now, data });
    const previous = this.storage.getItem(this.key);
    try {
      if (previous !== null) this.storage.setItem(this.backupKey, previous);
      this.storage.setItem(this.key, envelope);
      return true;
    } catch (err) {
      console.warn('[SaveSystem] save failed', err);
      return false;
    }
  }

  clear() {
    this.storage.removeItem(this.key);
    this.storage.removeItem(this.backupKey);
  }

  /** Portable save string (for the future export/import screen). */
  exportString(data, now = Date.now()) {
    const json = JSON.stringify({ version: this.version, savedAt: now, data });
    return btoa(unescape(encodeURIComponent(json)));
  }

  importString(str) {
    try {
      const json = decodeURIComponent(escape(atob(str.trim())));
      return this.#parse(json);
    } catch (err) {
      return { ok: false, error: `Invalid save string: ${err.message}` };
    }
  }

  #read(key) {
    const raw = this.storage.getItem(key);
    if (raw === null) return { ok: false, error: 'No save found' };
    return this.#parse(raw);
  }

  #parse(raw) {
    let env;
    try {
      env = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'Save data is corrupted' };
    }
    if (!env || typeof env !== 'object' || typeof env.version !== 'number' || !env.data) {
      return { ok: false, error: 'Save data has an unknown format' };
    }
    if (env.version > this.version) return { ok: false, error: 'Save was made by a newer version of the game' };
    let data = env.data;
    for (let v = env.version; v < this.version; v++) {
      const migrate = this.migrations[v];
      if (!migrate) return { ok: false, error: `No migration from save version ${v}` };
      data = migrate(data);
    }
    return { ok: true, data, savedAt: env.savedAt ?? 0 };
  }
}
