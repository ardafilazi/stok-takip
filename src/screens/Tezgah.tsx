import { useState } from 'react'
import { Popup } from 'konsta/react'
import { useDb } from '../lib/db'
import {
  adjust, archiveProduct, createGroup, groups, lastReceipt, saveProduct, setGroupThreshold, setQty, shortDate, units,
  type StockRow, type Unit,
} from '../lib/stock'
import { tl } from '../lib/receipt'
import { BarAction, DragStepper, Field, Header, PopupBar, RoundButton, Section } from '../ui'
import { Icon } from '../icons'
import { C, inputCls } from '../theme'

const line = (first: boolean) => ({ borderTop: first ? 0 : '0.5px solid #D9D9DE' })

export function Tezgah(p: { onPlus: () => void; onSettings: () => void; onLastReceipt: (id: number) => void }) {
  useDb()
  const all = units()
  const low = all.filter((u) => u.low)
  const ok = all.filter((u) => !u.low)
  const last = lastReceipt()
  const [edit, setEdit] = useState<StockRow | null>(null)

  const item = (r: StockRow, u: Unit, first: boolean, inGroup: boolean) => {
    const own = !inGroup && u.low
    let meta: string
    if (inGroup) meta = r.last_buy ? `son alış ${shortDate(r.last_buy)}` : ''
    else if (u.low) meta = `Eşiğin altında · en az ${u.threshold}`
    else meta = (u.threshold ? `En az ${u.threshold}` : 'Eşik ayarlamak için dokun') + (r.last_buy ? ` · son alış ${shortDate(r.last_buy)}` : '')
    return (
      <div key={r.id} className={`flex min-h-16 items-center gap-3 py-2 pr-2.5 ${inGroup ? 'pl-7' : 'pl-4'}`} style={line(first)}>
        <button className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left" onClick={() => setEdit(r)}>
          <div className="truncate text-[16px] font-medium text-[#111]">{r.name}</div>
          {meta && <div className="mt-0.5 text-[13px]" style={{ color: own ? C.amber : C.gray }}>{meta}</div>}
        </button>
        <DragStepper name={r.name} value={r.qty} unit={r.unit} low={u.low} onChange={(d) => adjust(r.id, d)} />
      </div>
    )
  }

  const render = (us: Unit[]) =>
    us.map((u, i) =>
      u.group ? (
        <div key={u.key} style={line(i === 0)}>
          <div className="flex items-baseline justify-between px-4 pt-3 pb-1">
            <span className="text-[15px] font-semibold">{u.group.name}</span>
            <span className="text-[13px] font-medium tabular-nums" style={{ color: u.low ? C.amber : C.gray }}>
              toplam {u.total} · {u.threshold ? `en az ${u.threshold}` : 'eşik yok'}
            </span>
          </div>
          {u.items.map((r, k) => item(r, u, k === 0, true))}
        </div>
      ) : (
        item(u.items[0], u, i === 0, false)
      ),
    )

  const noThreshold = all.every((u) => !u.threshold)
  const count = all.reduce((n, u) => n + u.items.length, 0)
  return (
    <div className="pb-28">
      <Header
        title="Tezgah altı"
        subtitle={`${count} ürün · ${low.length ? `${low.length} kalem azalıyor` : noThreshold ? 'eşik ayarlanmadı' : 'hepsi yeterli'}`}
        left={<RoundButton label="Ayarlar" onClick={p.onSettings}>{Icon.gear()}</RoundButton>}
        right={<RoundButton label="Ekle" filled onClick={p.onPlus}>{Icon.plus()}</RoundButton>}
      />

      {last && (
        <button onClick={() => p.onLastReceipt(last.id)}
          className="mx-4 mt-5 flex w-[calc(100%-32px)] items-center gap-3 rounded-[14px] border-0 bg-white px-3.5 py-3 text-left">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E5F0FF]" style={{ color: C.blue }}>{Icon.receipt()}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-[#111]">Son fiş · {shortDate(last.date)}, {last.store}</span>
            <span className="mt-0.5 block text-[13px]" style={{ color: C.gray }}>{last.added} ürün stoğa eklendi · {tl(last.total_kurus)}</span>
          </span>
          <span style={{ color: '#AEAEB2' }}>{Icon.right(16)}</span>
        </button>
      )}

      <Section title="Azalanlar" color={C.amber}>
        {low.length ? render(low) : <div className="px-4 py-5 text-[15px]" style={{ color: C.gray }}>{noThreshold ? 'Bir ürüne dokunup "En az" değerini gir; altına düşünce burada görünür.' : 'Eşiğin altında ürün yok.'}</div>}
      </Section>
      <Section title="Stokta" footer="Gruplu ürünlerde (Kola, Ice tea) eşik grubun toplamına bakar. Ortadaki sayıyı sağa-sola sürükleyerek hızlıca değiştir.">
        {ok.length ? render(ok) : <div className="px-4 py-5 text-[15px]" style={{ color: C.gray }}>Henüz ürün yok.</div>}
      </Section>

      <ProductEditor row={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

const NEW_GROUP = 'yeni'

export function ProductEditor(p: { row: StockRow | 'new' | null; onClose: () => void }) {
  const isNew = p.row === 'new'
  const r = p.row && p.row !== 'new' ? p.row : null
  const blank = { name: '', unit: 'adet', threshold: '1', qty: '0', group: '' }
  const [form, setForm] = useState(blank)
  const [key, setKey] = useState<unknown>(null)
  const gs = p.row ? groups() : []
  if (p.row !== key) {
    setKey(p.row)
    setForm(r ? { name: r.name, unit: r.unit, threshold: String(r.eff_threshold), qty: String(r.qty), group: r.group_id ? String(r.group_id) : '' } : blank)
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const v = e.target.value
    if (k === 'group') {
      const g = gs.find((x) => String(x.id) === v)
      setForm({ ...form, group: v, threshold: g ? String(g.threshold) : form.threshold })
    } else setForm({ ...form, [k]: v })
  }
  const valid = form.name.trim().length > 0
  const grouped = form.group !== ''

  const save = () => {
    const th = Math.max(0, parseInt(form.threshold) || 0)
    let gid: number | null = null
    try {
      if (form.group === NEW_GROUP) {
        const name = prompt('Grubun adı (ör. Kola, Ice tea)')?.trim()
        if (!name) return
        gid = createGroup(name, th)
      } else if (grouped) {
        gid = +form.group
        setGroupThreshold(gid, th)
      }
      const id = saveProduct({
        id: r?.id, name: form.name.trim(), location: 'tezgah', unit: form.unit.trim() || 'adet',
        threshold: grouped ? 0 : th, shelf_days: null, group_id: gid,
      })
      setQty(id, Math.max(0, parseInt(form.qty) || 0))
    } catch {
      alert('Bu isimde bir ürün ya da grup zaten var.')
      return
    }
    p.onClose()
  }

  return (
    <Popup opened={!!p.row} onBackdropClick={p.onClose}>
      <div className="h-full overflow-y-auto overscroll-contain bg-[#F2F2F7] pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <PopupBar title={isNew ? 'Yeni ürün' : 'Ürün'} onCancel={p.onClose} action={<BarAction label="Kaydet" disabled={!valid} onClick={save} />} />
        <div className="mx-4 mt-4 overflow-hidden rounded-[14px] bg-white">
          <Field label="Ad" first><input className={inputCls} value={form.name} onChange={set('name')} placeholder="Ör. Pepsi Zero 1,5 L" /></Field>
          <Field label="Birim"><input className={inputCls} value={form.unit} onChange={set('unit')} placeholder="adet, paket, şişe" /></Field>
          <Field label="Şu an elimde"><input className={inputCls} inputMode="numeric" value={form.qty} onChange={set('qty')} /></Field>
        </div>

        <div className="mx-4 mt-6 overflow-hidden rounded-[14px] bg-white">
          <Field label="Grup" first>
            <select className={inputCls} value={form.group} onChange={set('group')}>
              <option value="">Grupsuz</option>
              {gs.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              <option value={NEW_GROUP}>Yeni grup…</option>
            </select>
          </Field>
          <Field label={grouped ? 'Grup toplamı en az' : 'En az'}>
            <input className={inputCls} inputMode="numeric" value={form.threshold} onChange={set('threshold')} />
          </Field>
        </div>
        <p className="mx-8 mt-2 text-[13px]" style={{ color: C.gray }}>
          {grouped
            ? 'Bu gruptaki bütün ürünlerin toplamı bu sayının altına düşünce grup "Azalanlar"a geçer. Değişiklik gruptaki herkes için geçerli.'
            : 'Elindeki sayı bu değerin altına düşünce ürün "Azalanlar"a geçer. Farklı markaları birlikte saymak istersen bir gruba koy.'}
        </p>

        {r && (
          <button className="mx-4 mt-6 h-12 w-[calc(100%-32px)] rounded-[14px] border-0 bg-white text-[17px]" style={{ color: C.red }}
            onClick={() => { if (confirm(`${r.name} listeden kaldırılsın mı? Geçmiş kayıtlar silinmez.`)) { archiveProduct(r.id); p.onClose() } }}>
            Ürünü kaldır
          </button>
        )}
      </div>
    </Popup>
  )
}
