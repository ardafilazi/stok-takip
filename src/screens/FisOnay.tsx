import { useState } from 'react'
import { Popup, Segmented, SegmentedButton } from 'konsta/react'
import { commit, groups, monthName, products, type Choice, type Decision, type PlanLine } from '../lib/stock'
import { tl, type Receipt } from '../lib/receipt'
import { PopupBar } from '../ui'
import { Icon } from '../icons'
import { C } from '../theme'

export type Pending = { receipt: Receipt; lines: PlanLine[]; decisions: Record<string, Decision>; duplicate: boolean }

const qtyTxt = (l: PlanLine, perUnit: number) =>
  l.unit === 'kg' ? `${l.qty.toLocaleString('tr-TR')} kg` : `+${Math.max(1, Math.round(l.qty)) * perUnit}`

export function FisOnay(p: { pending: Pending | null; onClose: () => void; onDone: (msg: string) => void }) {
  const [state, setState] = useState<{ key: Pending | null; dec: Record<string, Decision> }>({ key: null, dec: {} })
  if (!p.pending) return <Popup opened={false} />
  // Yeni fiş gelince seçimler fişin önerileriyle başlar
  const dec = state.key === p.pending ? state.dec : p.pending.decisions
  const setDec = (d: Record<string, Decision>) => setState({ key: p.pending, dec: d })

  const { receipt: r, lines, duplicate } = p.pending
  const known = lines.filter((l) => l.status === 'known' && l.knownProduct)
  const fresh = lines.filter((l) => l.status === 'new')
  const ignored = lines.filter((l) => l.status === 'fee' || (l.status === 'known' && !l.knownProduct))
  const mismatch = r.linesSum !== r.total
  const upd = (b: string, patch: Partial<Decision>) => setDec({ ...dec, [b]: { ...dec[b], ...patch } })
  const prods = { tezgah: products('tezgah'), dolap: products('dolap') }
  const gs = groups()

  const save = () => {
    try {
      const res = commit(r, lines, dec)
      p.onDone(`${tl(r.total)} ${monthName(r.date.slice(0, 7))} harcamasına eklendi · ${res.added} ürün stoğa girdi`)
    } catch (e) {
      alert(String(e).includes('UNIQUE') ? 'Bu fiş zaten eklenmiş ya da aynı isimde ürün var.' : String(e))
    }
  }

  return (
    <Popup opened onBackdropClick={p.onClose}>
      <div className="h-full overflow-y-auto overscroll-contain bg-[#F2F2F7] pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <PopupBar title="Fiş okundu" onCancel={p.onClose} />

        <div className="mx-4 mt-2 rounded-[14px] bg-white p-4">
          <div className="flex items-baseline justify-between text-[15px]" style={{ color: C.gray }}>
            <span>{r.store} · {new Date(r.date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            <span className="text-[13px]">{r.lines.length} kalem</span>
          </div>
          <div className="mt-1 text-[32px] font-bold tracking-tight tabular-nums">{tl(r.total)}</div>
          <div className="mt-3 flex items-center gap-2 border-t border-[#D9D9DE] pt-3 text-[13px]" style={{ color: C.green, borderTopWidth: 0.5 }}>
            {Icon.shield()} PDF kaydedilmedi, yalnızca ürün satırları alındı.
          </div>
          {mismatch && <div className="mt-2 text-[13px]" style={{ color: C.amber }}>Satırların toplamı ({tl(r.linesSum)}) fiş toplamıyla tutmuyor; bir satır okunamamış olabilir.</div>}
          {duplicate && <div className="mt-2 text-[13px] font-semibold" style={{ color: C.red }}>Bu fiş daha önce eklenmiş.</div>}
        </div>

        {known.length > 0 && (
          <Block title="Tezgah altı ve dolaba eklenecek" footer="Bu barkodları daha önce gördün, otomatik eşleşti.">
            {known.map((l, i) => (
              <div key={i} className="flex min-h-[52px] items-center gap-3 px-4" style={{ borderTop: i ? '0.5px solid #D9D9DE' : 0 }}>
                <span className="min-w-0 flex-1 truncate text-[16px]">{l.knownProduct!.name}</span>
                <span className="text-[13px]" style={{ color: C.gray }}>{l.knownProduct!.location === 'dolap' ? 'dolap' : ''}</span>
                <span className="text-[16px] font-semibold tabular-nums" style={{ color: C.green }}>{qtyTxt(l, l.perUnit)}</span>
              </div>
            ))}
          </Block>
        )}

        {fresh.length > 0 && (
          <Block title="Yeni ürünler · nereye?" footer="Bir kez seçersin, bu barkod sonraki fişlerde hatırlanır.">
            {fresh.map((l, i) => {
              const d = dec[l.barcode]
              const opts = d.choice === 'ignore' ? [] : prods[d.choice]
              return (
                <div key={l.barcode} className="px-4 pt-2.5 pb-3" style={{ borderTop: i ? '0.5px solid #D9D9DE' : 0 }}>
                  <div className="flex gap-2 text-[15px]">
                    <span className="min-w-0 flex-1 truncate">{l.name}</span>
                    <span className="tabular-nums" style={{ color: C.gray }}>{tl(l.total)}</span>
                  </div>
                  <Segmented strong className="mt-2">
                    {(['tezgah', 'dolap', 'ignore'] as Choice[]).map((c) => (
                      <SegmentedButton key={c} active={d.choice === c}
                        onClick={() => upd(l.barcode, { choice: c, productId: c === 'ignore' ? 'new' : (prods[c as 'tezgah'].find((x) => x.id === d.productId) ? d.productId : 'new') })}>
                        {c === 'tezgah' ? 'Tezgah' : c === 'dolap' ? 'Dolap' : 'Takip etme'}
                      </SegmentedButton>
                    ))}
                  </Segmented>
                  {d.choice !== 'ignore' && (
                    <div className="mt-2 flex flex-col gap-2">
                      <select aria-label="Hangi ürün" value={String(d.productId)}
                        onChange={(e) => upd(l.barcode, { productId: e.target.value === 'new' ? 'new' : +e.target.value })}
                        className="h-10 rounded-[9px] border-0 bg-[#F2F2F7] px-3 text-[15px] text-[#111]">
                        <option value="new">Yeni ürün oluştur</option>
                        {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </select>
                      {d.productId === 'new' && (
                        <input aria-label="Yeni ürünün adı" value={d.newName} onChange={(e) => upd(l.barcode, { newName: e.target.value })}
                          className="h-10 rounded-[9px] border-0 bg-[#F2F2F7] px-3 text-[15px] text-[#111] outline-none" />
                      )}
                      {d.choice === 'tezgah' && d.productId === 'new' && (
                        <select aria-label="Grup" value={d.groupId ?? ''}
                          onChange={(e) => upd(l.barcode, { groupId: e.target.value ? +e.target.value : null })}
                          className="h-10 rounded-[9px] border-0 bg-[#F2F2F7] px-3 text-[15px] text-[#111]">
                          <option value="">Grupsuz (kendi eşiği olsun)</option>
                          {gs.map((g) => <option key={g.id} value={g.id}>Grup: {g.name} (toplam en az {g.threshold})</option>)}
                        </select>
                      )}
                      {d.choice === 'tezgah' && (
                        <div className="flex gap-2 text-[14px]">
                          {d.productId === 'new' && !d.groupId && (
                            <label className="flex h-10 flex-1 items-center justify-between rounded-[9px] bg-[#F2F2F7] px-3">En az
                              <input inputMode="numeric" value={d.threshold} onChange={(e) => upd(l.barcode, { threshold: parseInt(e.target.value) || 0 })}
                                className="w-10 border-0 bg-transparent text-right text-[15px] outline-none" /></label>
                          )}
                          <label className="flex h-10 flex-1 items-center justify-between rounded-[9px] bg-[#F2F2F7] px-3">1 adet =
                            <input inputMode="numeric" value={d.perUnit} onChange={(e) => upd(l.barcode, { perUnit: Math.max(1, parseInt(e.target.value) || 1) })}
                              className="w-10 border-0 bg-transparent text-right text-[15px] outline-none" /></label>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </Block>
        )}

        {ignored.length > 0 && (
          <Block title="Yok sayıldı">
            <div className="px-4 py-3.5 text-[15px]" style={{ color: C.gray }}>
              {ignored.map((l) => l.name.toLocaleLowerCase('tr')).join(', ')} · yalnızca harcamaya sayıldı
            </div>
          </Block>
        )}

        <div className="px-4 pt-6">
          <button disabled={duplicate} onClick={save}
            className="h-[52px] w-full rounded-[14px] border-0 text-[17px] font-semibold text-white"
            style={{ background: duplicate ? '#AEAEB2' : C.blue }}>Stoğa ekle</button>
        </div>
      </div>
    </Popup>
  )
}

function Block(p: { title: string; footer?: string; children: React.ReactNode }) {
  return (
    <section className="mx-4 mt-6">
      <h2 className="m-0 mb-1.5 ml-4 text-[13px] font-semibold uppercase tracking-wide" style={{ color: C.gray }}>{p.title}</h2>
      <div className="overflow-hidden rounded-[14px] bg-white">{p.children}</div>
      {p.footer && <p className="mx-4 mt-2 mb-0 text-[13px]" style={{ color: C.gray }}>{p.footer}</p>}
    </section>
  )
}
