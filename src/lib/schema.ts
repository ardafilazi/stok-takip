import type { Database, SqlValue } from 'sql.js'
// SQLite şeması. Stok bir sayı olarak tutulmaz: hareketlerin (movements) toplamından hesaplanır.

export const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Takip ettiğin ürün "kavramları": Maden suyu, Ice tea, Yumurta...
-- Birçok barkod (Kınık, Kızılay, Damla) aynı ürüne bağlanabilir.
CREATE TABLE IF NOT EXISTS products (
  id         INTEGER PRIMARY KEY,
  name       TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  location   TEXT    NOT NULL CHECK (location IN ('tezgah', 'dolap')),
  unit       TEXT    NOT NULL DEFAULT 'adet',
  threshold  INTEGER NOT NULL DEFAULT 0 CHECK (threshold >= 0),  -- en az bu kadar olsun
  shelf_days INTEGER CHECK (shelf_days > 0),                     -- dolap: kaç günde göz atılmalı
  match      TEXT,                                               -- fiş ismi önerisi için anahtar kelimeler: "COLA ZERO|KOLA ZERO"
  archived   INTEGER NOT NULL DEFAULT 0
);

-- Fişte görülen her barkod bir kere sorulur, sonra hatırlanır.
-- product_id NULL ise "takip etme".
CREATE TABLE IF NOT EXISTS barcodes (
  barcode     TEXT PRIMARY KEY,
  product_id  INTEGER REFERENCES products(id) ON DELETE CASCADE,
  per_unit    INTEGER NOT NULL DEFAULT 1 CHECK (per_unit > 0),   -- fişteki 1 adet = kaç stok birimi
  sample_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS receipts (
  id          INTEGER PRIMARY KEY,
  ettn        TEXT UNIQUE,                 -- aynı fiş iki kere eklenemez
  store       TEXT NOT NULL,
  date        TEXT NOT NULL,               -- YYYY-MM-DD
  total_kurus INTEGER NOT NULL,
  imported_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS receipt_lines (
  id               INTEGER PRIMARY KEY,
  receipt_id       INTEGER NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
  code             TEXT,
  barcode          TEXT,
  name             TEXT NOT NULL,
  qty              REAL NOT NULL,
  unit             TEXT NOT NULL,
  unit_price_kurus INTEGER,
  total_kurus      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_lines_receipt ON receipt_lines(receipt_id);

-- Tezgah altı stok hareketleri: +alış, -tüketim, ±düzeltme
CREATE TABLE IF NOT EXISTS movements (
  id         INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  delta      INTEGER NOT NULL CHECK (delta <> 0),
  kind       TEXT NOT NULL CHECK (kind IN ('alis', 'tuketim', 'duzeltme')),
  receipt_id INTEGER REFERENCES receipts(id) ON DELETE CASCADE,
  at         TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX IF NOT EXISTS ix_mov_product ON movements(product_id);

-- Dolap: adet yok, ne zaman girdiği ve not var
CREATE TABLE IF NOT EXISTS fridge_items (
  id          INTEGER PRIMARY KEY,
  product_id  INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  entered_on  TEXT NOT NULL,
  note        TEXT,
  shelf_days  INTEGER,
  finished_on TEXT,
  receipt_id  INTEGER REFERENCES receipts(id) ON DELETE CASCADE
);

CREATE VIEW IF NOT EXISTS v_stock AS
SELECT p.id, p.name, p.unit, p.threshold,
       COALESCE(SUM(m.delta), 0)                         AS qty,
       MAX(CASE WHEN m.kind = 'alis' THEN m.at END)      AS last_buy,
       COALESCE(SUM(m.delta), 0) < p.threshold           AS low
FROM products p
LEFT JOIN movements m ON m.product_id = p.id
WHERE p.location = 'tezgah' AND p.archived = 0
GROUP BY p.id;

CREATE VIEW IF NOT EXISTS v_monthly AS
SELECT substr(date, 1, 7) AS month, SUM(total_kurus) AS total, COUNT(*) AS receipts
FROM receipts
GROUP BY 1;
`

export const SEED = /* sql */ `
INSERT INTO products (name, location, unit, threshold, match) VALUES
  ('Maden suyu (6''lı)',   'tezgah', 'paket', 0, 'MADEN SUYU|SODA'),
  ('Ice tea',              'tezgah', 'adet',  0, 'ICE TEA|ICETEA|FUSE TEA'),
  ('Kola Zero',            'tezgah', 'adet',  0, 'COLA ZERO|KOLA ZERO|COLA SEKERSIZ'),
  ('Sprite',               'tezgah', 'adet',  0, 'SPRITE'),
  ('Sprite Zero',          'tezgah', 'adet',  0, 'SPRITE ZERO|SPRITE SEKERSIZ'),
  ('Sprite Coolmint',      'tezgah', 'adet',  0, 'SPRITE COOLMINT|SPRITE MINT'),
  ('Bulaşık tableti',      'tezgah', 'paket', 0, 'TABLET'),
  ('Bulaşık makinesi tuzu','tezgah', 'adet',  0, 'MAKINESI TUZU|MAKINE TUZU|BULASIK TUZU'),
  ('Parlatıcı',            'tezgah', 'adet',  0, 'PARLATICI'),
  ('Ranch sos',            'tezgah', 'adet',  0, 'RANCH'),
  ('Yumurta',              'dolap',  'adet',  0, 'YUMURTA');
UPDATE products SET shelf_days = 28 WHERE name = 'Yumurta';
`

// ---------------------------------------------------------------------------
// Sürüm 2: ürün grupları (eşik grubun toplamına bakar), şişe boyu, başlangıç ürünleri.
// Migration'lar PRAGMA user_version ile bir kez çalışır.
// ---------------------------------------------------------------------------

const V2_SQL = /* sql */ `
CREATE TABLE IF NOT EXISTS product_groups (
  id        INTEGER PRIMARY KEY,
  name      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  threshold INTEGER NOT NULL DEFAULT 0 CHECK (threshold >= 0)   -- grubun TOPLAMI en az bu kadar olsun
);
ALTER TABLE products ADD COLUMN group_id INTEGER REFERENCES product_groups(id) ON DELETE SET NULL;
ALTER TABLE products ADD COLUMN size_l   REAL;                  -- şişe boyu (litre); fişte eşleştirme için

-- Gruplu üründe eşik grubun toplamına göre, grupsuzda ürünün kendisine göre kontrol edilir.
-- SUM(...) OVER (PARTITION BY ...) bir window function: satırları birleştirmeden grup toplamını her satıra yazar.
DROP VIEW IF EXISTS v_stock;
CREATE VIEW v_stock AS
WITH s AS (
  SELECT p.id, p.name, p.unit, p.threshold, p.group_id, p.size_l,
         COALESCE(SUM(m.delta), 0)                    AS qty,
         MAX(CASE WHEN m.kind = 'alis' THEN m.at END) AS last_buy
  FROM products p
  LEFT JOIN movements m ON m.product_id = p.id
  WHERE p.location = 'tezgah' AND p.archived = 0
  GROUP BY p.id
), t AS (
  SELECT s.*, g.name AS group_name,
         COALESCE(g.threshold, s.threshold) AS eff_threshold,
         CASE WHEN s.group_id IS NULL THEN s.qty
              ELSE SUM(s.qty) OVER (PARTITION BY s.group_id) END AS group_qty
  FROM s LEFT JOIN product_groups g ON g.id = s.group_id
)
SELECT t.*, t.group_qty < t.eff_threshold AS low FROM t;

INSERT OR IGNORE INTO product_groups (name, threshold) VALUES ('Ice tea', 0), ('Kola', 0);
`

type Spec = { old?: string; unit: string; size?: number; match?: string; group?: string }

// Başlangıç listesi. Sayı ve eşik 0'dan başlar; ikisini de kullanıcı kendisi girer.
const V2_PRODUCTS: Record<string, Spec> = {
  'Maden suyu (6×200 ml)': { old: "Maden suyu (6'lı)", unit: 'paket', match: 'MADEN SUYU|SODA' },
  'Ice tea 1,5 L': { old: 'Ice tea', unit: 'şişe', group: 'Ice tea', size: 1.5, match: 'ICE TEA|ICETEA|FUSE TEA' },
  'Ice tea 1 L': { unit: 'şişe', group: 'Ice tea', size: 1, match: 'ICE TEA|ICETEA|FUSE TEA' },
  'Coca-Cola Zero 1 L': { old: 'Kola Zero', unit: 'şişe', group: 'Kola', size: 1, match: 'COLA ZERO|COLA SEKERSIZ' },
  'Pepsi Zero 1,5 L': { unit: 'şişe', group: 'Kola', size: 1.5, match: 'PEPSI ZERO|PEPSI MAX|PEPSI SEKERSIZ' },
  'Sprite 1 L': { old: 'Sprite', unit: 'şişe', size: 1, match: 'SPRITE' },
  'Sprite Coolmint 1 L': { old: 'Sprite Coolmint', unit: 'şişe', size: 1, match: 'SPRITE COOLMINT|SPRITE NANE|SPRITE MINT' },
  'Sprite Zero': { unit: 'şişe', match: 'SPRITE ZERO|SPRITE SEKERSIZ' },
  'Meyve suyu 1 L': { unit: 'şişe', size: 1, match: 'MEYVE SUYU|NEKTAR|PORTAKAL SUYU' },
  'Süt': { unit: 'adet', match: 'SUT' },
  'Bulaşık tableti': { unit: 'paket', match: 'TABLET' },
  'Bulaşık makinesi tuzu': { unit: 'adet', match: 'MAKINESI TUZU|MAKINE TUZU|BULASIK TUZU' },
  'Parlatıcı': { unit: 'adet', match: 'PARLATICI' },
  'Ranch sos': { unit: 'adet', match: 'RANCH' },
}

function migrate2(db: Database) {
  db.exec(V2_SQL)
  const val = (sql: string, p: SqlValue[] = []) => db.exec(sql, p)[0]?.values[0]?.[0] ?? null
  for (const [name, s] of Object.entries(V2_PRODUCTS)) {
    const gid = s.group ? val('SELECT id FROM product_groups WHERE name = ?', [s.group]) : null
    let id = val('SELECT id FROM products WHERE name = ? COLLATE NOCASE', [name])
    if (!id && s.old) id = val('SELECT id FROM products WHERE name = ? COLLATE NOCASE', [s.old])
    const fields: SqlValue[] = [name, s.unit, s.size ?? null, s.match ?? null, gid]
    if (id) {
      // Eski veritabanı: sayılara ve eşiğe dokunma; ürün gruba girdiyse eşiği gruba taşı
      if (gid)
        db.run('UPDATE product_groups SET threshold = MAX(threshold, (SELECT threshold FROM products WHERE id = ?)) WHERE id = ?', [id, gid])
      db.run("UPDATE products SET name=?, unit=?, size_l=?, match=?, group_id=?, location='tezgah', archived=0 WHERE id=?", [...fields, id])
    } else db.run("INSERT INTO products (name, unit, size_l, match, group_id, location) VALUES (?,?,?,?,?,'tezgah')", fields)
  }
}

/** Sırayla uygulanır; dizideki konum = hedef user_version - 2 */
const MIGRATIONS = [migrate2]

export function migrate(db: Database) {
  let v = db.exec('PRAGMA user_version')[0].values[0][0] as number
  if (v === 0) v = 1 // sürüm 1: SCHEMA + SEED
  for (let i = v - 1; i < MIGRATIONS.length; i++) {
    db.exec('BEGIN')
    try {
      MIGRATIONS[i](db)
      db.exec(`PRAGMA user_version = ${i + 2}`)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
}
