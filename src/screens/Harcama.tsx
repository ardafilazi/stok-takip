import { useState } from 'react'
import { useDb } from '../lib/db'
import { categories, deleteReceipt, monthName, months, receiptsOf, shortDate, today } from '../lib/stock'
import { tl } from '../lib/receipt'
import { Header, Row, Section } from '../ui'
import { Icon } from '../icons'
import { C } from '../theme'

export function Harcama() {
  useDb()
  const all = months()
  const list = [...new Set([...all.map((m) => m.month), today().slice(0, 7)])].sort()
  const [month, setMonth] = useState(list[list.length - 1])
  const i = list.indexOf(month)
  const cur = all.find((m) => m.month === month)
  const prev = all.find((m) => m.month === list[i - 1])
  const cats = categories(month)
  const max = Math.max(1, ...cats.map((c) => c.total))
  const recs = receiptsOf(month)

  const nav = (dir: -1 | 1, label: string) => {
    const off = !list[i + dir]
    return (
      <button aria-label={label} disabled={off} onClick={() => setMonth(list[i + dir])}
        className="flex h-11 w-11 items-center justify-center rounded-full border-0 bg-white" style={{ color: off ? '#AEAEB2' : C.blue }}>
        {dir < 0 ? Icon.left() : Icon.right()}
      </button>
    )
  }

  return (
    <div className="pb-28">
      <Header title="Harcama" />
      <div className="mx-4 mt-4 flex items-center justify-between">
        {nav(-1, 'Önceki ay')}
        <span className="text-[17px] font-semibold capitalize">{monthName(month)}</span>
        {nav(1, 'Sonraki ay')}
      </div>

      <div className="mx-4 mt-4 rounded-[14px] bg-white p-4">
        <div className="text-[15px]" style={{ color: C.gray }}>Bu ay toplam</div>
        <div className="mt-0.5 text-[40px] font-bold tracking-tight tabular-nums">{tl(cur?.total ?? 0)}</div>
        <div className="mt-1 text-[13px]" style={{ color: C.gray }}>
          {cur?.receipts ?? 0} fiş · {prev ? `önceki ay ${tl(prev.total)}` : 'önceki ay için kayıt yok'}
        </div>
      </div>

      {cats.length > 0 && (
        <Section title="Neye gitti">
          <div className="px-4 pt-1.5 pb-2.5">
            {cats.map((c) => (
              <div key={c.name} className="py-2">
                <div className="flex justify-between text-[15px]"><span>{c.name}</span><span className="font-semibold tabular-nums">{tl(c.total)}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded bg-[#EEEEF0]">
                  <div className="h-2 rounded" style={{ width: `${(c.total / max) * 100}%`, background: C.blue }} />
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Fişler" footer={recs.length ? 'Bir fişi silersen stoğa eklediği her şey de geri alınır.' : undefined}>
        {recs.length ? recs.map((r, k) => (
          <Row key={r.id} first={k === 0}>
            <div className="min-w-0 flex-1">
              <div className="text-[16px] font-medium">{r.store} · {shortDate(r.date)}</div>
              <div className="mt-0.5 text-[13px]" style={{ color: C.gray }}>{r.n} kalem</div>
            </div>
            <span className="text-[16px] font-semibold tabular-nums">{tl(r.total_kurus)}</span>
            <button className="h-11 border-0 bg-transparent px-2 text-[15px]" style={{ color: C.red }}
              onClick={() => confirm(`${shortDate(r.date)} tarihli fiş ve stoğa etkisi silinsin mi?`) && deleteReceipt(r.id)}>Sil</button>
          </Row>
        )) : <div className="px-4 py-5 text-[15px]" style={{ color: C.gray }}>Bu ay fiş yok.</div>}
      </Section>
    </div>
  )
}
