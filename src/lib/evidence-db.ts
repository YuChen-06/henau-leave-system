const DB_NAME = 'henau-leave-evidence'
const DB_VERSION = 1
const STORE_NAME = 'files'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('INDEXEDDB_UNAVAILABLE'))
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => {
        dbPromise = null
        reject(request.error ?? new Error('INDEXEDDB_OPEN_FAILED'))
      }
      request.onblocked = () => {
        dbPromise = null
        reject(new Error('INDEXEDDB_BLOCKED'))
      }
    })
  }
  return dbPromise
}

function runTransaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode)
        const request = action(tx.objectStore(STORE_NAME))
        let result: T
        request.onsuccess = () => {
          result = request.result
        }
        tx.oncomplete = () => resolve(result)
        tx.onerror = () => reject(tx.error ?? request.error ?? new Error('INDEXEDDB_TX_FAILED'))
        tx.onabort = () => reject(tx.error ?? new Error('INDEXEDDB_TX_ABORTED'))
      }),
  )
}

export function putEvidenceBlob(id: string, blob: Blob): Promise<void> {
  return runTransaction('readwrite', (store) => store.put(blob, id)).then(() => undefined)
}

export async function getEvidenceBlob(id: string): Promise<Blob | undefined> {
  const result = await runTransaction<Blob | undefined>('readonly', (store) => store.get(id))
  return result instanceof Blob ? result : undefined
}

export function deleteEvidenceBlob(id: string): Promise<void> {
  return runTransaction('readwrite', (store) => store.delete(id)).then(() => undefined)
}

export function clearEvidenceBlobs(): Promise<void> {
  return runTransaction('readwrite', (store) => store.clear()).then(() => undefined)
}
