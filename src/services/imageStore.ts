'use client';

// IndexedDB-backed image store for persistence.
//
// LocalStorage (~5MB) cannot hold image bytes, so we store blobs in IndexedDB
// (hundreds of MB to GB quota) and keep only a small reference — "idb:<id>" —
// inside the chat messages that get persisted to LocalStorage.
//
// Pure client-side; no backend / no external database, per the project spec.

import { nanoid } from 'nanoid';

const DB_NAME = 'novachat';
const STORE = 'images';
const DB_VERSION = 1;

export const IDB_PREFIX = 'idb:';

export function isIdbRef(s: string | undefined | null): boolean {
  return !!s && s.startsWith(IDB_PREFIX);
}

export function refToId(ref: string): string {
  return ref.startsWith(IDB_PREFIX) ? ref.slice(IDB_PREFIX.length) : ref;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB 不可用'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE); // key = id, value = Blob
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB 打开失败'));
    });
  }
  return dbPromise;
}

function tx(
  db: IDBDatabase,
  mode: IDBTransactionMode,
): IDBObjectStore {
  return db.transaction(STORE, mode).objectStore(STORE);
}

// ---- data URL <-> Blob helpers ----

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(header || '')?.[1] || 'image/png';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('读取失败'));
    reader.readAsDataURL(blob);
  });
}

// ---- CRUD ----

/** Store a blob and return its "idb:<id>" reference. */
export async function putBlob(blob: Blob): Promise<string> {
  const id = nanoid();
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const req = tx(db, 'readwrite').put(blob, id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  return IDB_PREFIX + id;
}

/** Store any image source (data URL, remote URL, or existing idb ref). */
export async function putImageSource(src: string): Promise<string> {
  if (isIdbRef(src)) return src; // already stored
  if (src.startsWith('data:')) {
    return putBlob(dataUrlToBlob(src));
  }
  // Remote URL: fetch and store bytes so it survives even if the URL expires.
  try {
    const res = await fetch(src);
    const blob = await res.blob();
    return putBlob(blob);
  } catch {
    // Could not fetch (CORS/expired) — keep the remote URL as-is.
    return src;
  }
}

export async function getBlob(ref: string): Promise<Blob | undefined> {
  const id = refToId(ref);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = tx(db, 'readonly').get(id);
    req.onsuccess = () => resolve(req.result as Blob | undefined);
    req.onerror = () => reject(req.error);
  });
}

/** Resolve a reference to a data URL (for sending to the API). */
export async function refToDataUrl(ref: string): Promise<string | undefined> {
  const blob = await getBlob(ref);
  if (!blob) return undefined;
  return blobToDataUrl(blob);
}

export async function deleteBlob(ref: string): Promise<void> {
  if (!isIdbRef(ref)) return;
  const id = refToId(ref);
  const db = await openDB();
  await new Promise<void>((resolve) => {
    const req = tx(db, 'readwrite').delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve(); // best-effort
  });
}

export async function deleteMany(refs: string[]): Promise<void> {
  await Promise.all(refs.filter(isIdbRef).map(deleteBlob));
}

/** Return all stored ids currently in IndexedDB. */
export async function listIds(): Promise<string[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = tx(db, 'readonly').getAllKeys();
    req.onsuccess = () => resolve((req.result as IDBValidKey[]).map(String));
    req.onerror = () => reject(req.error);
  });
}

/**
 * Garbage-collect blobs no longer referenced by any chat. `usedRefs` is the set
 * of idb refs still present in the store; anything else is deleted.
 */
export async function gc(usedRefs: Set<string>): Promise<void> {
  try {
    const usedIds = new Set(
      [...usedRefs].filter(isIdbRef).map(refToId),
    );
    const allIds = await listIds();
    const orphans = allIds.filter((id) => !usedIds.has(id));
    if (orphans.length === 0) return;
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const store = tx(db, 'readwrite');
      let pending = orphans.length;
      for (const id of orphans) {
        const req = store.delete(id);
        req.onsuccess = req.onerror = () => {
          if (--pending === 0) resolve();
        };
      }
    });
  } catch {
    /* GC is best-effort */
  }
}
