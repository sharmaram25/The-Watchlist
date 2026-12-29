/** Tiny IndexedDB store for API responses. Every call degrades to "nothing saved" if storage is unavailable. */
export interface Entry {
  data: unknown;
  at: number;
}

const STORE = 'responses';
const MAX_AGE = 14 * 864e5;
const MAX_ENTRIES = 600;

const opened = new Promise<IDBDatabase | null>((resolve) => {
  // Safari can hang on open after an update; never let that block the app.
  setTimeout(resolve, 1500, null);
  try {
    const req = indexedDB.open('watchlist', 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE).createIndex('at', 'at');
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => resolve(null);
  } catch {
    resolve(null);
  }
});

const run = async (mode: IDBTransactionMode, work: (store: IDBObjectStore) => void) => {
  const db = await opened;
  if (!db) return;
  await new Promise<void>((done) => {
    try {
      const tx = db.transaction(STORE, mode);
      tx.oncomplete = tx.onerror = tx.onabort = () => done();
      work(tx.objectStore(STORE));
    } catch {
      done();
    }
  });
};

export const readEntries = async (keys: string[]) => {
  const found = new Map<string, Entry>();
  await run('readonly', (store) => {
    for (const key of keys) {
      const req = store.get(key);
      req.onsuccess = () => req.result && found.set(key, req.result);
    }
  });
  return found;
};

export const writeEntry = (key: string, entry: Entry) => run('readwrite', (store) => void store.put(entry, key));

export const clearEntries = () => run('readwrite', (store) => void store.clear());

/** Drop what's expired, then the oldest beyond the cap. */
export const pruneEntries = () =>
  run('readwrite', (store) => {
    const count = store.count();
    count.onsuccess = () => {
      let excess = count.result - MAX_ENTRIES;
      const cursor = store.index('at').openCursor();
      cursor.onsuccess = () => {
        const hit = cursor.result;
        if (!hit || (excess-- <= 0 && hit.value.at > Date.now() - MAX_AGE)) return;
        hit.delete();
        hit.continue();
      };
    };
  });
