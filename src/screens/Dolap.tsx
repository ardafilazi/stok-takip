import { useState } from 'react'
import { Popup } from 'konsta/react'
import { useDb } from '../lib/db'
import { addFridge, daysSince, finishFridge, fridge, fridgeNames, shortDate, today, type FridgeRow } from '../lib/stock'
import { BarAction, Field, Header, PopupBar, RoundButton, Row, Section } from '../ui'
import { Icon } from '../icons'
import { C, inputCls } from '../theme'

function status(f: FridgeRow) {
  const age = daysSince(f.entered_on)
  const ageTxt = age <= 0 ? 'bugün' : `${age} gün oldu`
  if (f.shelf_days) {
    const left = f.shelf_days - age
    if (left < 0) return { warn: true, color: C.red, text: `${ageTxt} · süresi geçmiş olabilir` }
    if (left <= 1) return { warn: true, color: C.amber, text: left === 0 ? 'Bugün tüket' : '1 gün kaldı' }
  } else if (age >= 14) return { warn: true, color: C.red, text: ageTxt }
  return { warn: false, color: C.gray, text: ageTxt }
}

export function Dolap() {
  useDb()
  const items = fridge().map((f) => ({ ...f, st: status(f) }))
  const warn = items.filter((i) => i.st.warn)
  const rest = items.filter((i) => !i.st.warn).reverse()
  const [adding, setAdding] = useState(false)

  const rows = (xs: typeof items) =>
    xs.map((f, i) => (
      <Row key={f.id} first={i === 0}>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-medium">{f.name}</div>
          <div className="mt-0.5 truncate text-[13px]" style={{ color: C.gray }}>
            Girdi {shortDate(f.entered_on)}{f.note ? ` · “${f.note}”` : f.receipt_id ? ' · fişten' : ''}
          </div>
          {f.st.warn && <div className="mt-0.5 text-[13px] font-semibold" style={{ color: f.st.color }}>{f.st.text}</div>}
        </div>
        <button aria-label={`${f.name} bitti`} onClick={() => finishFridge(f.id)}
          className="h-11 rounded-xl border-0 bg-[#F2F2F7] px-3.5 text-[15px] font-medium text-[#111] active:bg-black/10">Bitti</button>
      </Row>
    ))

  return (
    <div className="pb-28">
      <Header title="Dolap" subtitle={`${items.length} ürün${warn.length ? ` · ${warn.length} tanesine göz at` : ''}`}
        right={<RoundButton label="Dolaba ekle" filled onClick={() => setAdding(true)}>{Icon.plus()}</RoundButton>} />
      {warn.length > 0 && <Section title="Göz at" color={C.amber}>{rows(warn)}</Section>}
      <Section title="Dolapta" footer="Adet yok; ne zaman girdiği ve not var. Raf ömrü girilen ürünler zamanı gelince yukarı çıkar.">
        {rest.length ? rows(rest) : <div className="px-4 py-5 text-[15px]" style={{ color: C.gray }}>Dolap boş.</div>}
      </Section>
      <FridgeAdd open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}

function FridgeAdd(p: { open: boolean; onClose: () => void }) {
  const blank = { name: '', date: today(), note: '', shelf: '' }
  const [f, setF] = useState(blank)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const close = () => { setF(blank); p.onClose() }
  const save = () => {
    addFridge(f.name.trim(), f.date || today(), f.note.trim() || null, parseInt(f.shelf) || null)
    close()
  }
  return (
    <Popup opened={p.open} onBackdropClick={close}>
      <div className="h-full overflow-y-auto overscroll-contain bg-[#F2F2F7] pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <PopupBar title="Dolaba ekle" onCancel={close} action={<BarAction label="Ekle" disabled={!f.name.trim()} onClick={save} />} />
        <div className="mx-4 mt-4 overflow-hidden rounded-[14px] bg-white">
          <Field label="Ne" first><input className={inputCls} list="dolap-adlar" value={f.name} onChange={set('name')} placeholder="Ör. Mandalina" /></Field>
          <Field label="Girdiği gün"><input className={inputCls} type="date" value={f.date} onChange={set('date')} /></Field>
          <Field label="Not"><input className={inputCls} value={f.note} onChange={set('note')} placeholder="Ör. pazardan, 2 kg" /></Field>
          <Field label="Raf ömrü (gün)"><input className={inputCls} inputMode="numeric" value={f.shelf} onChange={set('shelf')} placeholder="isteğe bağlı" /></Field>
        </div>
        <datalist id="dolap-adlar">{fridgeNames().map((n) => <option key={n} value={n} />)}</datalist>
      </div>
    </Popup>
  )
}
