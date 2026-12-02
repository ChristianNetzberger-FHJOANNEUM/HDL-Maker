import { JsonLibraryStorage, parseLibrary, serializeLibrary, type LibraryStorage, type SymbolLibrary } from './library'

const DB_NAME = 'diagram-lab'
const STORE = 'libraries'
const DB_VERSION = 1

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment.'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onerror = () => reject(request.error ?? new Error('Could not open the library database.'))
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
  })
}

function idbGet(db: IDBDatabase, key: string): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const request = store.get(key)
    request.onerror = () => reject(request.error ?? new Error('Library read failed.'))
    request.onsuccess = () => {
      const value = request.result
      resolve(typeof value === 'string' ? value : undefined)
    }
  })
}

function idbPut(db: IDBDatabase, key: string, value: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const request = store.put(value, key)
    request.onerror = () => reject(request.error ?? new Error('Library write failed.'))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Library transaction failed.'))
  })
}

function idbKeys(db: IDBDatabase): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const request = store.getAllKeys()
    request.onerror = () => reject(request.error ?? new Error('Library listing failed.'))
    request.onsuccess = () => resolve((request.result as IDBValidKey[]).map((key) => String(key)))
  })
}

/** Persistent browser library storage (L1a). Same JSON contract as `JsonLibraryStorage`. */
export class IndexedDbLibraryStorage implements LibraryStorage {
  private readonly fallback = new JsonLibraryStorage()

  async save(library: SymbolLibrary): Promise<void> {
    try {
      const db = await openDatabase()
      await idbPut(db, library.id, serializeLibrary(library))
      db.close()
    } catch (error) {
      throw error instanceof Error ? error : new Error('The user library could not be saved to browser storage.')
    }
  }

  async load(id: string): Promise<SymbolLibrary> {
    try {
      const db = await openDatabase()
      const text = await idbGet(db, id)
      db.close()
      if (text === undefined) throw new Error('Library not found.')
      return parseLibrary(text)
    } catch (error) {
      if (error instanceof Error && error.message === 'Library not found.') throw error
      throw error instanceof Error ? error : new Error('The user library could not be loaded.')
    }
  }

  async list(): Promise<Array<{ id: string; name: string; version: number }>> {
    try {
      const db = await openDatabase()
      const keys = await idbKeys(db)
      const out: Array<{ id: string; name: string; version: number }> = []
      for (const key of keys) {
        const text = await idbGet(db, key)
        if (!text) continue
        const library = parseLibrary(text)
        out.push({ id: library.id, name: library.name, version: library.version })
      }
      db.close()
      return out
    } catch {
      return this.fallback.list()
    }
  }
}

export function createBrowserLibraryStorage(): LibraryStorage {
  if (typeof indexedDB !== 'undefined') return new IndexedDbLibraryStorage()
  return new JsonLibraryStorage()
}