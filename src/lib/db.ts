// SQLite (sql.js / WebAssembly) tamamen telefonda çalışır.
// Veritabanı dosyası her değişiklikten sonra IndexedDB'ye yazılır.
import initSqlJs, { type Database, type SqlValue } from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import { useSyncExternalStore } from 'react'
import { SCHEMA, SEED, migrate } from './schema'

let db: Database
let SQL: Awaited<ReturnType<typeof initSqlJs>>

// ---- IndexedDB kalıcılığı ----
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('stok', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('kv')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
async function idbGet(): Promise<Uint8Array | null> {
  const d = await idb()
  return new Promise((res, rej) => {
    const r = d.transaction('kv').objectStore('kv').get('db')
    r.onsuccess = () => res((r.result as Uint8Array) ?? null)
    r.onerror = () => rej(r.error)
  })
}
async function idbPut(bytes: Uint8Array) {
  const d = await idb()
  return new Promise<void>((res, rej) => {
    const t = d.transaction('kv', 'readwrite')
    t.objectStore('kv').put(bytes, 'db')
    t.oncomplete = () => res()
    t.onerror = () => rej(t.error)
  })
}

let saveTimer: number | undefined
function persistSoon() {
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(persistNow, 200)
}
export async function persistNow() {
  await idbPut(db.export())
  db.exec('PRAGMA foreign_keys = ON')
}

// ---- değişiklik bildirimi (React yeniden çizsin) ----
let version = 0
const listeners = new Set<() => void>()
function bump() {
  version++
  listeners.forEach((l) => l())
  persistSoon()
}
export function useDb() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => version,
  )
}

function prepare(raw: Database) {
  raw.exec('PRAGMA foreign_keys = ON')
  raw.exec(SCHEMA)
  const n = raw.exec('SELECT COUNT(*) FROM products')[0].values[0][0] as number
  if (!n) raw.exec(SEED)
  migrate(raw)
}

export async function openDb() {
  SQL = await initSqlJs({ locateFile: () => wasmUrl })
  const bytes = await idbGet()
  db = bytes ? new SQL.Database(bytes) : new SQL.Database()
  prepare(db)
  await persistNow()
  navigator.storage?.persist?.()
}

// ---- sorgu yardımcıları ----
type P = SqlValue[]
export function all<T = Record<string, SqlValue>>(sql: string, params: P = []): T[] {
  const st = db.prepare(sql)
  st.bind(params)
  const out: T[] = []
  while (st.step()) out.push(st.getAsObject() as T)
  st.free()
  return out
}
export function one<T = Record<string, SqlValue>>(sql: string, params: P = []): T | undefined {
  return all<T>(sql, params)[0]
}
export function run(sql: string, params: P = []) {
  db.run(sql, params)
  bump()
}
export function lastId(): number {
  return db.exec('SELECT last_insert_rowid()')[0].values[0][0] as number
}
/** Birden çok yazmayı tek transaction'da yapar; hata olursa hepsi geri alınır. */
export function tx<T>(fn: (exec: (sql: string, params?: P) => void) => T): T {
  db.exec('BEGIN')
  try {
    const r = fn((sql, params = []) => db.run(sql, params))
    db.exec('COMMIT')
    bump()
    return r
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

// ---- yedek ----
export function exportBytes(): Uint8Array {
  const b = db.export()
  db.exec('PRAGMA foreign_keys = ON')
  return b
}
export async function importBytes(bytes: Uint8Array) {
  const fresh = new SQL.Database(bytes)
  fresh.exec('SELECT COUNT(*) FROM products') // geçerli bir yedek mi?
  prepare(fresh)
  db.close()
  db = fresh
  await persistNow()
  bump()
}
