import { useRef } from 'react'
import { Popup } from 'konsta/react'
import { exportBytes, importBytes } from '../lib/db'
import { setUnlocked, userName } from '../lib/auth'
import { today } from '../lib/stock'
import { PopupBar } from '../ui'
import { C } from '../theme'

export function Settings(p: { open: boolean; onClose: () => void; onLock: () => void }) {
  const file = useRef<HTMLInputElement>(null)

  const download = async () => {
    const bytes = exportBytes()
    const name = `stok-yedek-${today()}.sqlite`
    const f = new File([bytes as Uint8Array<ArrayBuffer>], name, { type: 'application/x-sqlite3' })
    // iPhone'da paylaş menüsü açılır (Dosyalar'a kaydet, iCloud...), olmazsa indirir
    if (navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return } catch { /* vazgeçildi */ return }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(f)
    a.download = name
    a.click()
  }
  const restore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f || !confirm('Şu anki veriler yedektekiyle değiştirilecek. Devam edilsin mi?')) return
    try {
      await importBytes(new Uint8Array(await f.arrayBuffer()))
      alert('Yedek geri yüklendi.')
      p.onClose()
    } catch {
      alert('Bu dosya geçerli bir yedek değil.')
    }
  }

  const btn = 'flex h-12 w-full items-center border-0 bg-transparent px-4 text-left text-[17px]'
  return (
    <Popup opened={p.open} onBackdropClick={p.onClose}>
      <div className="h-full overflow-y-auto overscroll-contain bg-[#F2F2F7] pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <PopupBar title="Ayarlar" onCancel={p.onClose} />
        <p className="mx-8 mt-4 mb-1.5 text-[13px] uppercase" style={{ color: C.gray }}>Yedek</p>
        <div className="mx-4 overflow-hidden rounded-[14px] bg-white">
          <button className={btn} style={{ color: C.blue }} onClick={download}>Yedeği kaydet</button>
          <div className="ml-4 h-px bg-[#D9D9DE]" />
          <button className={btn} style={{ color: C.blue }} onClick={() => file.current?.click()}>Yedekten geri yükle</button>
        </div>
        <p className="mx-8 mt-2 text-[13px]" style={{ color: C.gray }}>
          Veriler yalnızca bu telefonda duruyor. Arada bir yedeği iCloud Drive'a kaydet; telefon değişirse ya da site verisi silinirse buradan dönersin.
        </p>
        <input ref={file} type="file" accept=".sqlite,.db,application/octet-stream" hidden onChange={restore} />

        <p className="mx-8 mt-6 mb-1.5 text-[13px] uppercase" style={{ color: C.gray }}>Hesap</p>
        <div className="mx-4 overflow-hidden rounded-[14px] bg-white">
          <div className="flex h-12 items-center justify-between px-4 text-[17px]"><span>Kullanıcı</span><span style={{ color: C.gray }}>{userName()}</span></div>
          <div className="ml-4 h-px bg-[#D9D9DE]" />
          <button className={btn} style={{ color: C.red }} onClick={() => { setUnlocked(false); p.onLock() }}>Kilitle</button>
        </div>
      </div>
    </Popup>
  )
}
