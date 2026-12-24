import { all, one, run, tx, lastId } from './db'
import { isFee, norm, reyon, sizeL, suggestName, type Receipt, type ReceiptLine } from './receipt'

export type Location = 'tezgah' | 'dolap'
export type Product = {
  id: number
  name: string
  location: Location
  unit: string
  threshold: number
  shelf_days: number | null
  match: string | null
  group_id: number | null
  size_l: number | null
}
export type Group = { id: number; name: string; threshold: number }
export type StockRow = {
  id: number; name: string; unit: string; threshold: number; qty: number; last_buy: string | null
  group_id: number | null; group_name: string | null; group_qty: number; eff_threshold: number; low: number
}
export type FridgeRow = { id: number; name: string; entered_on: string; note: string | null; shelf_days: number | null; receipt_id: number | null }

export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const daysSince = (d: string) => Math.round((Date.parse(today()) - Date.parse(d)) / 86400000)
const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
export const shortDate = (d: string) => `${+d.slice(8, 10)} ${AYLAR[+d.slice(5, 7) - 1]}`
export const monthName = (ym: string) =>
  new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })

// ---------- ürünler ----------
export const products = (loc?: Location) =>
  all<Product>(
    `SELECT id, name, location, unit, threshold, shelf_days, match, group_id, size_l FROM products
     WHERE archived = 0 ${loc ? 'AND location = ?' : ''} ORDER BY name`,
    loc ? [loc] : [],
  )

export function saveProduct(p: Omit<Product, 'id' | 'match' | 'size_l'> & { id?: number }): number {
  if (p.id) {
    run('UPDATE products SET name=?, unit=?, threshold=?, shelf_days=?, group_id=? WHERE id=?', [
      p.name, p.unit, p.threshold, p.shelf_days, p.group_id, p.id,
    ])
    return p.id
  }
  run('INSERT INTO products (name, location, unit, threshold, shelf_days, group_id, size_l) VALUES (?,?,?,?,?,?,?)', [
    p.name, p.location, p.unit, p.threshold, p.shelf_days, p.group_id, sizeL(p.name),
  ])
  return lastId()
}

// ---------- gruplar: eşik grubun toplamına bakar ----------
export const groups = () => all<Group>('SELECT id, name, threshold FROM product_groups ORDER BY name')
export function createGroup(name: string, threshold: number): number {
  run('INSERT INTO product_groups (name, threshold) VALUES (?, ?)', [name.trim(), threshold])
  return lastId()
}
export const setGroupThreshold = (id: number, threshold: number) =>
  run('UPDATE product_groups SET threshold = ? WHERE id = ?', [threshold, id])
export const archiveProduct = (id: number) => run('UPDATE products SET archived = 1 WHERE id = ?', [id])

// ---------- tezgah altı ----------
export const stock = () => all<StockRow>('SELECT * FROM v_stock ORDER BY COALESCE(group_name, name), name')

/** Ekranda bir "birim": ya tek ürün ya da bir grup ve içindeki ürünler. */
export type Unit = { key: string; group: Group | null; total: number; threshold: number; low: boolean; items: StockRow[] }
export function units(): Unit[] {
  const out = new Map<string, Unit>()
  for (const r of stock()) {
    const key = r.group_id ? 'g' + r.group_id : 'p' + r.id
    let u = out.get(key)
    if (!u) {
      u = {
        key, total: r.group_qty, threshold: r.eff_threshold, low: !!r.low, items: [],
        group: r.group_id ? { id: r.group_id, name: r.group_name!, threshold: r.eff_threshold } : null,
      }
      out.set(key, u)
    }
    u.items.push(r)
  }
  return [...out.values()]
}

/** Elle düşürme/artırma. Eksi = tüketim, artı = düzeltme. */
export function adjust(productId: number, delta: number) {
  if (!delta) return
  run('INSERT INTO movements (product_id, delta, kind) VALUES (?, ?, ?)', [productId, delta, delta < 0 ? 'tuketim' : 'duzeltme'])
}
/** Sayımla stoğu belli bir değere eşitler. */
export function setQty(productId: number, qty: number) {
  const cur = one<{ q: number }>('SELECT COALESCE(SUM(delta),0) q FROM movements WHERE product_id=?', [productId])!.q
  if (qty !== cur) run("INSERT INTO movements (product_id, delta, kind) VALUES (?, ?, 'duzeltme')", [productId, qty - cur])
}

// ---------- dolap ----------
export const fridge = () =>
  all<FridgeRow>('SELECT id, name, entered_on, note, shelf_days, receipt_id FROM fridge_items WHERE finished_on IS NULL ORDER BY entered_on')
export const finishFridge = (id: number) => run('UPDATE fridge_items SET finished_on = ? WHERE id = ?', [today(), id])
export function addFridge(name: string, entered_on: string, note: string | null, shelf_days: number | null) {
  const p = one<{ id: number; shelf_days: number | null }>(
    "SELECT id, shelf_days FROM products WHERE location='dolap' AND name = ? COLLATE NOCASE", [name],
  )
  run('INSERT INTO fridge_items (product_id, name, entered_on, note, shelf_days) VALUES (?,?,?,?,?)', [
    p?.id ?? null, name, entered_on, note, shelf_days ?? p?.shelf_days ?? null,
  ])
}
export const fridgeNames = () =>
  all<{ name: string }>(
    "SELECT name FROM products WHERE location='dolap' AND archived=0 UNION SELECT name FROM fridge_items ORDER BY name",
  ).map((r) => r.name)

// ---------- harcama ----------
export const months = () => all<{ month: string; total: number; receipts: number }>('SELECT * FROM v_monthly ORDER BY month')
export const categories = (month: string) => {
  const rows = all<{ code: string; total: number }>(
    `SELECT l.code, SUM(l.total_kurus) total FROM receipt_lines l JOIN receipts r ON r.id = l.receipt_id
     WHERE substr(r.date,1,7) = ? GROUP BY l.code`, [month],
  )
  const m = new Map<string, number>()
  for (const r of rows) m.set(reyon(r.code), (m.get(reyon(r.code)) ?? 0) + r.total)
  return [...m.entries()].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total)
}
export const receiptsOf = (month: string) =>
  all<{ id: number; store: string; date: string; total_kurus: number; n: number }>(
    `SELECT r.id, r.store, r.date, r.total_kurus, COUNT(l.id) n FROM receipts r
     LEFT JOIN receipt_lines l ON l.receipt_id = r.id
     WHERE substr(r.date,1,7) = ? GROUP BY r.id ORDER BY r.date DESC, r.id DESC`, [month],
  )
export const lastReceipt = () =>
  one<{ id: number; store: string; date: string; total_kurus: number; added: number }>(
    `SELECT r.id, r.store, r.date, r.total_kurus,
       (SELECT COUNT(*) FROM movements m WHERE m.receipt_id = r.id) added
     FROM receipts r ORDER BY r.imported_at DESC, r.id DESC LIMIT 1`,
  )
export const deleteReceipt = (id: number) => run('DELETE FROM receipts WHERE id = ?', [id]) // satırlar, hareketler, dolap kayıtları CASCADE ile gider

// ---------- fiş içe aktarma ----------
export type Choice = 'tezgah' | 'dolap' | 'ignore'
export type Decision = {
  choice: Choice
  productId: number | 'new'
  newName: string
  threshold: number
  unit: string
  perUnit: number
  groupId: number | null
}
export type PlanLine = ReceiptLine & {
  status: 'known' | 'fee' | 'new'
  knownProduct?: { id: number; name: string; location: Location } | null
  perUnit: number
}

/**
 * Fiş ismine en uygun ürünü bulur.
 * match = "COLA ZERO|COLA SEKERSIZ": seçeneklerden birinin bütün kelimeleri isimde geçmeli.
 * Daha çok kelime eşleşen kazanır (Sprite Coolmint > Sprite). İkisinde de boy varsa (1 L, 1,5 L) aynı olmalı.
 */
export function suggest(lineName: string): Product | undefined {
  const words = new Set(norm(lineName).split(' '))
  const size = sizeL(lineName)
  let best: Product | undefined
  let bestScore = 0
  for (const p of products()) {
    if (p.size_l && size && Math.abs(p.size_l - size) > 0.01) continue
    for (const alt of (p.match ?? norm(p.name)).split('|')) {
      const ks = norm(alt).split(' ').filter(Boolean)
      if (!ks.length || !ks.every((k) => words.has(k))) continue
      const score = ks.length * 10 + (p.size_l && size ? 5 : 0)
      if (score > bestScore) { best = p; bestScore = score }
    }
  }
  return best
}

const FRESH = ['10', '14', '20', '27', '28']

export function plan(r: Receipt): { lines: PlanLine[]; decisions: Record<string, Decision>; duplicate: boolean } {
  const duplicate = !!(r.ettn && one('SELECT 1 FROM receipts WHERE ettn = ?', [r.ettn]))
  const decisions: Record<string, Decision> = {}
  const lines: PlanLine[] = r.lines.map((l) => {
    const b = one<{ product_id: number | null; per_unit: number; name: string | null; location: Location | null }>(
      `SELECT b.product_id, b.per_unit, p.name, p.location FROM barcodes b
       LEFT JOIN products p ON p.id = b.product_id WHERE b.barcode = ?`, [l.barcode],
    )
    if (b)
      return { ...l, status: 'known', perUnit: b.per_unit, knownProduct: b.product_id ? { id: b.product_id, name: b.name!, location: b.location! } : null }
    if (isFee(l)) return { ...l, status: 'fee', perUnit: 1 }
    const s = suggest(l.name)
    const fresh = l.unit === 'kg' || FRESH.includes(l.code.slice(0, 2))
    decisions[l.barcode] = {
      choice: s ? s.location : fresh ? 'dolap' : 'ignore',
      productId: s ? s.id : 'new',
      newName: suggestName(l.name),
      threshold: 1,
      unit: 'adet',
      perUnit: 1,
      groupId: null,
    }
    return { ...l, status: 'new', perUnit: 1 }
  })
  return { lines, decisions, duplicate }
}

export function commit(r: Receipt, lines: PlanLine[], decisions: Record<string, Decision>) {
  return tx((exec) => {
    exec('INSERT INTO receipts (ettn, store, date, total_kurus) VALUES (?,?,?,?)', [r.ettn, r.store, r.date, r.total])
    const rid = lastId()
    let added = 0
    for (const l of lines) {
      exec(
        'INSERT INTO receipt_lines (receipt_id, code, barcode, name, qty, unit, unit_price_kurus, total_kurus) VALUES (?,?,?,?,?,?,?,?)',
        [rid, l.code, l.barcode, l.name, l.qty, l.unit, l.unitPrice, l.total],
      )
      let target: { id: number; location: Location; name: string; shelf: number | null } | null = null
      let perUnit = l.perUnit

      if (l.status === 'known' && l.knownProduct) {
        const p = one<{ shelf_days: number | null }>('SELECT shelf_days FROM products WHERE id=?', [l.knownProduct.id])
        target = { ...l.knownProduct, shelf: p?.shelf_days ?? null }
      } else if (l.status === 'new') {
        const d = decisions[l.barcode]
        let pid: number | null = null
        if (d.choice !== 'ignore') {
          if (d.productId === 'new') {
            exec('INSERT INTO products (name, location, unit, threshold, group_id, size_l) VALUES (?,?,?,?,?,?)', [
              d.newName.trim(), d.choice, d.unit, d.choice === 'tezgah' && !d.groupId ? d.threshold : 0,
              d.choice === 'tezgah' ? d.groupId : null, sizeL(l.name),
            ])
            pid = lastId()
          } else pid = d.productId
          const p = one<{ name: string; location: Location; shelf_days: number | null }>(
            'SELECT name, location, shelf_days FROM products WHERE id=?', [pid],
          )!
          target = { id: pid, location: p.location, name: p.name, shelf: p.shelf_days }
          perUnit = d.perUnit
        }
        exec('INSERT OR REPLACE INTO barcodes (barcode, product_id, per_unit, sample_name) VALUES (?,?,?,?)', [
          l.barcode, pid, perUnit, l.name,
        ])
      }

      if (!target) continue
      if (target.location === 'tezgah') {
        const q = Math.max(1, Math.round(l.qty)) * perUnit
        exec("INSERT INTO movements (product_id, delta, kind, receipt_id, at) VALUES (?,?, 'alis', ?, ?)", [
          target.id, q, rid, r.date + ' 12:00:00',
        ])
        added++
      } else {
        exec('INSERT INTO fridge_items (product_id, name, entered_on, shelf_days, receipt_id) VALUES (?,?,?,?,?)', [
          target.id, target.name, r.date, target.shelf, rid,
        ])
      }
    }
    return { receiptId: rid, added }
  })
}
