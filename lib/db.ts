export const MODEL_STORE = 'models'
export const MODEL_FILE_STORE = 'files'
export const SETTINGS_STORE = 'settings'
export const CONVERSATION_STORE = 'conversations'

const DB_NAME = 'webgguf'
const DB_VERSION = 3

const STORES: Array<{ name: string; keyPath: string }> = [
  { name: MODEL_STORE, keyPath: 'id' },
  { name: MODEL_FILE_STORE, keyPath: 'id' },
  { name: SETTINGS_STORE, keyPath: 'key' },
  { name: CONVERSATION_STORE, keyPath: 'id' },
]

let dbPromise: Promise<IDBDatabase> | null = null

export function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        for (const store of STORES) {
          if (!db.objectStoreNames.contains(store.name)) {
            db.createObjectStore(store.name, { keyPath: store.keyPath })
          }
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () =>
        reject(request.error ?? new Error('无法打开浏览器存储'))
      request.onblocked = () => reject(new Error('浏览器存储被其他标签页占用'))
    }).catch((error) => {
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}

export function toPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('浏览器存储读写失败'))
  })
}
