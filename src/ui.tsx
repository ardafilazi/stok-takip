import { useRef, useState, type ReactNode } from 'react'
import { Icon } from './icons'
import { C } from './theme'


export function Header(props: { title: string; subtitle?: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
      <div className="flex h-11 items-center justify-between">{props.left ?? <span />}{props.right}</div>
      <h1 className="m-0 text-[34px] font-bold tracking-tight">{props.title}</h1>
      {props.subtitle && <p className="mt-1 mb-0 text-[15px]" style={{ color: C.gray }}>{props.subtitle}</p>}
    </div>
  )
}

export function RoundButton(p: { label: string; onClick: () => void; children: ReactNode; filled?: boolean }) {
  return (
    <button aria-label={p.label} onClick={p.onClick}
      className="flex h-11 w-11 items-center justify-center rounded-full border-0 active:opacity-70"
      style={p.filled ? { background: C.blue, color: '#fff' } : { background: 'transparent', color: C.blue }}>
      {p.children}
    </button>
  )
}

export function Section(p: { title: string; color?: string; children: ReactNode; footer?: string }) {
  return (
    <section className="mx-4 mt-6">
      <h2 className="m-0 mb-1.5 ml-4 text-[13px] font-semibold uppercase tracking-wide" style={{ color: p.color ?? C.gray }}>{p.title}</h2>
      <div className="overflow-hidden rounded-[14px] bg-white">{p.children}</div>
      {p.footer && <p className="mx-4 mt-2 mb-0 text-[13px]" style={{ color: C.gray }}>{p.footer}</p>}
    </section>
  )
}

export function Row(p: { children: ReactNode; first?: boolean }) {
  return (
    <div className="flex min-h-16 items-center gap-3 py-2 pr-2.5 pl-4" style={{ borderTop: p.first ? 0 : '0.5px solid #D9D9DE' }}>
      {p.children}
    </div>
  )
}

/** Solda eksi, sağda artı; ortadaki sayı sağa-sola sürüklenince hızlıca değişir. */
export function DragStepper(p: { value: number; unit: string; low: boolean; name: string; onChange: (delta: number) => void }) {
  const [pending, setPending] = useState<number | null>(null)
  const startX = useRef<number | null>(null)
  const shown = p.value + (pending ?? 0)
  const btn = 'flex h-11 w-11 items-center justify-center rounded-[10px] border-0 bg-transparent text-[#111] active:bg-black/5'
  return (
    <div className="flex items-center rounded-xl bg-[#F2F2F7] p-0.5 select-none">
      <button aria-label={`${p.name}: bir azalt`} className={btn} disabled={p.value <= 0} onClick={() => p.onChange(-1)}
        style={{ opacity: p.value <= 0 ? 0.35 : 1 }}>{Icon.minus()}</button>
      <div
        role="slider" aria-label={`${p.name} miktarı`} aria-valuenow={shown} aria-valuemin={0} tabIndex={0}
        className="flex h-[42px] min-w-[54px] cursor-ew-resize flex-col items-center justify-center rounded-[10px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.14)]"
        style={{ touchAction: 'pan-y', transform: pending ? 'scale(1.08)' : undefined, transition: 'transform .1s' }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); startX.current = e.clientX; setPending(0) }}
        onPointerMove={(e) => {
          if (startX.current === null) return
          setPending(Math.max(-p.value, Math.round((e.clientX - startX.current) / 22)))
        }}
        onPointerUp={() => { if (pending) p.onChange(pending); startX.current = null; setPending(null) }}
        onPointerCancel={() => { startX.current = null; setPending(null) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' && p.value > 0) p.onChange(-1)
          if (e.key === 'ArrowRight') p.onChange(1)
        }}
      >
        <span className="text-[17px] leading-none font-bold tabular-nums" style={{ color: p.low ? C.amber : '#111' }}>{shown}</span>
        <span className="mt-[3px] text-[10px]" style={{ color: C.gray }}>{p.unit}</span>
      </div>
      <button aria-label={`${p.name}: bir artır`} className={btn} onClick={() => p.onChange(1)}>{Icon.plus(18)}</button>
    </div>
  )
}

export function Field(p: { label: string; children: ReactNode; first?: boolean }) {
  return (
    <label className="flex min-h-12 items-center gap-3 px-4" style={{ borderTop: p.first ? 0 : '0.5px solid #D9D9DE' }}>
      <span className="w-32 shrink-0 text-[16px]">{p.label}</span>
      {p.children}
    </label>
  )
}

export function PopupBar(p: { title: string; onCancel: () => void; action?: ReactNode }) {
  return (
    <div className="sticky top-0 z-10 flex h-14 items-center justify-between bg-[#F2F2F7]/95 px-2 backdrop-blur">
      <button className="border-0 bg-transparent px-2 py-3 text-[17px]" style={{ color: C.blue }} onClick={p.onCancel}>Vazgeç</button>
      <span className="text-[17px] font-semibold">{p.title}</span>
      <span className="min-w-[72px] text-right">{p.action}</span>
    </div>
  )
}
export function BarAction(p: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button disabled={p.disabled} className="border-0 bg-transparent px-2 py-3 text-[17px] font-semibold"
      style={{ color: p.disabled ? '#AEAEB2' : C.blue }} onClick={p.onClick}>{p.label}</button>
  )
}
