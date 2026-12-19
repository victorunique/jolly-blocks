import { DB_NAME, SCHEMA_VERSION } from './types.ts';

export const STORE_SETTINGS = 'settings';
export const STORE_SESSIONS = 'sessions';
export const STORE_SCORES = 'scores';
export const STORE_META = 'meta';
export const INDEX_BY_PARTITION = 'byPartition';

export interface OpenDbHandlers {
  readonly onVersionChange?: () => void;
  readonly onBlocked?: () => void;
}

export function reqToPromise<T>(request: {
  onsuccess: ((ev: Event) => unknown) | null;
  onerror: ((ev: Event) => unknown) | null;
  readonly result: unknown;
  readonly error: DOMException | null;
}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => { resolve(request.result as T); };
    request.onerror = () => { reject(request.error ?? new Error('IndexedDB request failed')); };
  });
}

export function txToPromise(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => { resolve(); };
    tx.onabort = () => { reject(tx.error ?? new Error('Transaction aborted')); };
    tx.onerror = () => { reject(tx.error ?? new Error('Transaction error')); };
  });
}

function createSchemaV1(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
    db.createObjectStore(STORE_SETTINGS);
  }
  if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
    db.createObjectStore(STORE_SESSIONS);
  }
  if (!db.objectStoreNames.contains(STORE_META)) {
    db.createObjectStore(STORE_META);
  }
  if (!db.objectStoreNames.contains(STORE_SCORES)) {
    const scores = db.createObjectStore(STORE_SCORES, {
      keyPath: ['rulesVersion', 'difficulty', 'nicknameKey'],
    });
    scores.createIndex(INDEX_BY_PARTITION, ['rulesVersion', 'difficulty'], { unique: false });
  }
}

export function openJollyDb(
  factory: IDBFactory,
  handlers: OpenDbHandlers = {},
): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(DB_NAME, SCHEMA_VERSION);
    request.onupgradeneeded = () => {
      createSchemaV1(request.result);
    };
    request.onblocked = () => {
      handlers.onBlocked?.();
    };
    request.onerror = () => {
      reject(request.error ?? new Error('IndexedDB open failed'));
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        handlers.onVersionChange?.();
      };
      resolve(db);
    };
  });
}
