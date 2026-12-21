/* لایه‌ی ذخیره‌سازی — IndexedDB (فقط روی دستگاه کاربر) */

const NAME = 'daftarche-db';
const VERSION = 1;
let dbPromise;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('مرورگر شما از ذخیره‌سازی محلی پشتیبانی نمی‌کند'));
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      ['notebooks', 'notes', 'backups'].forEach((s) => {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    const rq = fn(s);
    if (rq) rq.onsuccess = () => (out = rq.result);
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const dbGetAll = (s) => run(s, 'readonly', (o) => o.getAll());
export const dbGet = (s, k) => run(s, 'readonly', (o) => o.get(k));
export const dbPut = (s, v) => run(s, 'readwrite', (o) => o.put(v));
export const dbPutMany = (s, arr) =>
  run(s, 'readwrite', (o) => {
    arr.forEach((v) => o.put(v));
  });
export const dbDel = (s, k) => run(s, 'readwrite', (o) => o.delete(k));
export const dbClear = (s) => run(s, 'readwrite', (o) => o.clear());

export async function metaGet(key, def) {
  const r = await dbGet('meta', key);
  return r ? r.value : def;
}
export const metaSet = (key, value) => dbPut('meta', { key, value });

export async function persistStorage() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {}
  return false;
}
