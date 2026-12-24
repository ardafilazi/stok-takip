// Basit yerel kilit. Veriler zaten bu telefonda; şifre sadece uygulamayı açan kişiyi durdurur.
// Yayınlanırsa gerçek bir kimlik doğrulamayla değiştirilmeli.
import { one, run } from './db'

const enc = new TextEncoder()
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

async function hash(password: string, saltHex: string) {
  const salt = new Uint8Array(saltHex.match(/../g)!.map((h) => parseInt(h, 16)))
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150_000, hash: 'SHA-256' }, key, 256)
  return hex(bits)
}

export function hasUser() {
  return !!one("SELECT 1 FROM settings WHERE key = 'user'")
}
export function userName(): string {
  const r = one<{ value: string }>("SELECT value FROM settings WHERE key = 'user'")
  return r ? JSON.parse(r.value).name : ''
}

export async function createUser(name: string, password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
  const value = JSON.stringify({ name, salt, hash: await hash(password, salt) })
  run("INSERT OR REPLACE INTO settings (key, value) VALUES ('user', ?)", [value])
}

export async function checkUser(name: string, password: string) {
  const r = one<{ value: string }>("SELECT value FROM settings WHERE key = 'user'")
  if (!r) return false
  const u = JSON.parse(r.value)
  return u.name.toLocaleLowerCase('tr') === name.trim().toLocaleLowerCase('tr') && u.hash === (await hash(password, u.salt))
}

const KEY = 'stok-unlocked'
export const isUnlocked = () => localStorage.getItem(KEY) === '1'
export const setUnlocked = (v: boolean) => (v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY))
