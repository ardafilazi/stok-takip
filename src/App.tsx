import { useRef, useState } from 'react'
import { Actions, ActionsButton, ActionsGroup, ActionsLabel, App as KApp, Page, Tabbar, TabbarLink, Toast } from 'konsta/react'
import { isUnlocked } from './lib/auth'
import { parseReceipt } from './lib/receipt'
import { plan } from './lib/stock'
import { receiptTextFromHash } from './lib/hash'
import { Lock } from './screens/Lock'
import { Tezgah, ProductEditor } from './screens/Tezgah'
import { Dolap } from './screens/Dolap'
import { Harcama } from './screens/Harcama'
import { FisOnay, type Pending } from './screens/FisOnay'
import { Settings } from './screens/Settings'
import { Icon } from './icons'

type Tab = 'tezgah' | 'dolap' | 'harcama'

/** Fiş metnini onay ekranına hazırlar; okunamazsa hata mesajı döner. */
function prepare(text: string | null): { pending: Pending | null; error: string } {
  if (text === null) return { pending: null, error: '' }
  try {
    const r = parseReceipt(text)
    return { pending: { receipt: r, ...plan(r) }, error: '' }
  } catch (e) {
    return { pending: null, error: text ? (e instanceof Error ? e.message : String(e)) : 'Bağlantıdaki fiş okunamadı.' }
  }
}

export default function App() {
  const [unlocked, setUnlockedState] = useState(isUnlocked())
  const [tab, setTab] = useState<Tab>('tezgah')
  const [menu, setMenu] = useState(false)
  const [settings, setSettings] = useState(false)
  const [newProduct, setNewProduct] = useState(false)
  // Bağlantıyla fiş geldiyse ve kilit açıksa onay ekranı hemen açılır
  const [pending, setPending] = useState<Pending | null>(() => (isUnlocked() ? prepare(receiptTextFromHash()).pending : null))
  const [toast, setToast] = useState(() => (isUnlocked() ? prepare(receiptTextFromHash()).error : ''))
  const file = useRef<HTMLInputElement>(null)

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3500) }

  const handleText = (text: string | null) => {
    const { pending, error } = prepare(text)
    if (pending) { setToast(''); setPending(pending) }
    else if (error) say(error)
  }

  const fromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    say('Fiş okunuyor…')
    try {
      const { pdfToText } = await import('./lib/pdf')
      handleText(await pdfToText(f))
    } catch {
      say('PDF okunamadı.')
    }
  }

  const fromClipboard = async () => {
    try {
      handleText(await navigator.clipboard.readText())
    } catch {
      say('Panoya erişilemedi.')
    }
  }

  if (!unlocked)
    return (
      <KApp theme="ios" safeAreas>
        <Page><Lock onUnlock={() => { setUnlockedState(true); handleText(receiptTextFromHash()) }} /></Page>
      </KApp>
    )

  return (
    <KApp theme="ios" safeAreas>
      <Page className="bg-[#F2F2F7]">
        {tab === 'tezgah' && <Tezgah onPlus={() => setMenu(true)} onSettings={() => setSettings(true)} onLastReceipt={() => setTab('harcama')} />}
        {tab === 'dolap' && <Dolap />}
        {tab === 'harcama' && <Harcama />}

        <Tabbar labels icons className="fixed bottom-0 left-0">
          <TabbarLink active={tab === 'tezgah'} onClick={() => setTab('tezgah')} icon={Icon.box()} label="Tezgah altı" />
          <TabbarLink active={tab === 'dolap'} onClick={() => setTab('dolap')} icon={Icon.fridge()} label="Dolap" />
          <TabbarLink active={tab === 'harcama'} onClick={() => setTab('harcama')} icon={Icon.chart()} label="Harcama" />
        </Tabbar>
      </Page>

      <input ref={file} type="file" accept="application/pdf,.pdf" hidden onChange={fromFile} />

      <Actions opened={menu} onBackdropClick={() => setMenu(false)}>
        <ActionsGroup>
          <ActionsLabel>Ekle</ActionsLabel>
          <ActionsButton onClick={() => { setMenu(false); file.current?.click() }}>Fiş ekle (PDF dosyası)</ActionsButton>
          <ActionsButton onClick={() => { setMenu(false); fromClipboard() }}>Panodan fiş ekle</ActionsButton>
          <ActionsButton onClick={() => { setMenu(false); setNewProduct(true) }}>Tezgah altına ürün ekle</ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton bold onClick={() => setMenu(false)}>Vazgeç</ActionsButton>
        </ActionsGroup>
      </Actions>

      <ProductEditor row={newProduct ? 'new' : null} onClose={() => setNewProduct(false)} />
      <Settings open={settings} onClose={() => setSettings(false)} onLock={() => { setSettings(false); setUnlockedState(false) }} />
      <FisOnay pending={pending} onClose={() => setPending(null)} onDone={(m) => { setPending(null); setTab('tezgah'); say(m) }} />

      <Toast position="center" opened={!!toast} colors={{ bgIos: 'bg-[#1C1C1E]' }}>
        <span style={{ color: '#fff' }}>{toast}</span>
      </Toast>
    </KApp>
  )
}
