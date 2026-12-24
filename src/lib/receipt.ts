// Migros e-arşiv faturası metnini ayrıştırır.
// Metin pdf.js'ten de, iPhone Kestirmeler'in "PDF'ten metin al" eyleminden de gelebilir;
// satır kırılımlarına güvenmemek için tüm boşluklar teke indirilip tek bir regex ile taranır.

export type ReceiptLine = {
  code: string // Migros ürün kodu (ilk 2 hane reyonu gösteriyor gibi)
  barcode: string
  name: string
  qty: number
  unit: string // Adet | Kg ...
  unitPrice: number // kuruş
  total: number // kuruş, indirim sonrası
}

export type Receipt = {
  ettn: string | null
  date: string // YYYY-MM-DD
  store: string
  total: number // kuruş
  lines: ReceiptLine[]
  linesSum: number // kuruş, doğrulama için
}

// "60,50" -> 6050, "60.50" -> 6050, "1.234,50" -> 123450
export function toKurus(s: string): number {
  const n = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  return Math.round(parseFloat(n) * 100)
}

const LINE_RE =
  /(\d{8}) (\d{13}) (.+?) (\d+(?:,\d+)?) (Adet|ADET|Kg|KG|Lt|LT|Paket|PAKET) (\d+(?:\.\d{3})*,\d{2})((?: \d+(?:\.\d+)?)+?) (\d{1,2})(?= \d{8} \d{13}| [A-ZÇĞİÖŞÜ]|$)/g

export function parseReceipt(raw: string): Receipt {
  const t = raw.replace(/\s+/g, ' ').trim()
  const lines: ReceiptLine[] = []
  for (const m of t.matchAll(LINE_RE)) {
    const nums = m[7].trim().split(' ')
    lines.push({
      code: m[1],
      barcode: m[2],
      name: m[3].trim(),
      qty: parseFloat(m[4].replace(',', '.')),
      unit: m[5].toLowerCase() === 'kg' ? 'kg' : m[5].toLowerCase(),
      unitPrice: toKurus(m[6]),
      total: toKurus(nums[nums.length - 1]),
    })
  }
  if (!lines.length) throw new Error('Fişte ürün satırı bulunamadı. Bu bir Migros e-arşiv faturası mı?')

  const d = t.match(/Fatura Tarihi:? ?(\d{2})[-./](\d{2})[-./](\d{4})/) ?? t.match(/(\d{2})[-./](\d{2})[-./](\d{4})/)
  const date = d ? `${d[3]}-${d[2]}-${d[1]}` : new Date().toISOString().slice(0, 10)
  const tot = t.match(/FATURA TOPLAMI ?: ?([\d.,]+)/)
  const linesSum = lines.reduce((s, l) => s + l.total, 0)
  const ettn = t.match(/ETTN:? ?([0-9a-fA-F-]{36})/)?.[1]?.toLowerCase() ?? null
  const store = /MIGROS|MİGROS/.test(t) ? 'Migros' : 'Market'

  return { ettn, date, store, total: tot ? toKurus(tot[1]) : linesSum, lines, linesSum }
}

// Türkçe büyük harf + aksan temizliği: eşleştirme için
export function norm(s: string): string {
  return s
    .toLocaleUpperCase('tr')
    .replace(/İ/g, 'I').replace(/Ş/g, 'S').replace(/Ğ/g, 'G')
    .replace(/Ü/g, 'U').replace(/Ö/g, 'O').replace(/Ç/g, 'C')
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// "KESKİNOĞLU 15 Lİ L-BÜYÜK BOY YUMURTA" -> "Keskinoğlu 15 Li L-Büyük Boy Yumurta"
// Türkçe harf içeren kelimede I -> ı (YAĞSIZ -> Yağsız), içermeyende I -> i (LIPTON -> Lipton)
export function niceName(s: string): string {
  return s
    .split(' ')
    .map((w) => {
      if (!w) return w
      const tr = /[ÇĞİÖŞÜçğıöşü]/.test(w)
      const low = tr ? w.toLocaleLowerCase('tr') : w.replace(/İ/g, 'i').toLowerCase()
      return low[0].toLocaleUpperCase(tr ? 'tr' : 'en') + low.slice(1)
    })
    .join(' ')
}

/** "1,5 L" -> 1.5, "330 ML" -> 0.33; boy yoksa null */
export function sizeL(raw: string): number | null {
  const m = raw.match(/(\d+(?:[.,]\d+)?) ?(LT|L|ML|CL)(?![A-Za-zÇĞİÖŞÜçğıöşü])/i)
  if (!m) return null
  const v = parseFloat(m[1].replace(',', '.'))
  const u = m[2].toUpperCase()
  return u === 'ML' ? v / 1000 : u === 'CL' ? v / 100 : v
}

/** Fişteki ismi yeni ürün adı önerisine çevirir: marka öneki, gramaj ve "KG" atılır. */
export function suggestName(raw: string): string {
  const s = raw
    .replace(/^(M[İI]GROS EKSTRA|M[İI]GROS|MİGROS|MIGROS) /i, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/\d+([.,*x×]\d+)* ?(KG|G|GR|ML|CL|Lİ|LI|LU|LÜ)(?![A-Za-zÇĞİÖŞÜçğıöşü])\.?/gi, ' ')
    .replace(/\bKG\b\.?/gi, ' ')
    .replace(/[.\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return niceName(s || raw)
}

// Ürün kodunun ilk iki hanesi -> reyon. Örnek fişlerden çıkarıldı; yeni kodlar "Diğer" görünür.
const REYON: Record<string, string> = {
  '05': 'Atıştırmalık',
  '07': 'Atıştırmalık',
  '08': 'İçecek',
  '10': 'Süt ürünleri',
  '14': 'Şarküteri',
  '20': 'Yumurta',
  '27': 'Meyve, sebze',
  '28': 'Meyve, sebze',
  '32': 'Teslimat, poşet',
  '75': 'Teslimat, poşet',
}
export function reyon(code: string | null): string {
  return (code && REYON[code.slice(0, 2)]) || 'Diğer'
}

export function isFee(l: Pick<ReceiptLine, 'code' | 'name'>): boolean {
  const n = norm(l.name)
  return l.code.startsWith('75') || l.code.startsWith('32') || /POSET|NAKLIYE|TESLIMAT/.test(n)
}

export const tl = (kurus: number) =>
  (kurus / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL'
