/** Serialized into the browser by Playwright (no build helpers). */
export async function probeIndexedDbLibrary(text) {
  const open = () =>
    new Promise((resolve, reject) => {
      const request = indexedDB.open('diagram-lab', 1)
      request.onerror = () => reject(request.error)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains('libraries')) db.createObjectStore('libraries')
      }
      request.onsuccess = () => resolve(request.result)
    })
  const put = (db, key, value) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction('libraries', 'readwrite')
      tx.objectStore('libraries').put(value, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  const get = (db, key) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction('libraries', 'readonly')
      const request = tx.objectStore('libraries').get(key)
      request.onsuccess = () => {
        const value = request.result
        resolve(typeof value === 'string' ? value : undefined)
      }
      request.onerror = () => reject(request.error)
    })
  const db = await open()
  await put(db, 'lib_user', text)
  const read = await get(db, 'lib_user')
  db.close()
  if (!read) return { ok: false, reason: 'missing after write' }
  const parsed = JSON.parse(read)
  const name = parsed.symbols?.[0]?.name
  return { ok: name === 'L1a probe oscillator', name }
}

/** After UI save — verify configured oscillator defaults in lib_user. */
export async function readOscillatorLibraryFromIdb() {
  const open = () =>
    new Promise((resolve, reject) => {
      const request = indexedDB.open('diagram-lab', 1)
      request.onerror = () => reject(request.error)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains('libraries')) db.createObjectStore('libraries')
      }
      request.onsuccess = () => resolve(request.result)
    })
  const get = (db, key) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction('libraries', 'readonly')
      const request = tx.objectStore('libraries').get(key)
      request.onsuccess = () => resolve(typeof request.result === 'string' ? request.result : undefined)
      request.onerror = () => reject(request.error)
    })
  const db = await open()
  const text = await get(db, 'lib_user')
  db.close()
  if (!text) return { ok: false, reason: 'no lib_user' }
  const lib = JSON.parse(text)
  const sym = (lib.symbols || []).find((item) => item.name === 'Oscillator')
  if (!sym) return { ok: false, reason: 'symbol missing', names: (lib.symbols || []).map((s) => s.name) }
  const fill = sym.instanceDefaults?.style?.fill
  const hasText = Boolean(sym.instanceDefaults?.displayText?.includes('OSCILLATOR'))
  return { ok: fill === '#2ecc71' && hasText, fill, hasText: sym.instanceDefaults?.displayText }
}