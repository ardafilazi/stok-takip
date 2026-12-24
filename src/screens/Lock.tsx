import { useState } from 'react'
import { checkUser, createUser, hasUser, setUnlocked } from '../lib/auth'
import { C } from '../theme'

export function Lock(p: { onUnlock: () => void }) {
  const first = !hasUser()
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    if (first) {
      if (pw.length < 4) { setErr('Şifre en az 4 karakter olsun.'); setBusy(false); return }
      await createUser(name.trim(), pw)
    } else if (!(await checkUser(name, pw))) {
      setErr('Kullanıcı adı ya da şifre yanlış.')
      setBusy(false)
      return
    }
    setUnlocked(true)
    p.onUnlock()
  }

  const inp = 'h-12 w-full border-0 bg-transparent px-4 text-[17px] text-[#111] outline-none'
  return (
    <form onSubmit={submit} className="flex min-h-full flex-col justify-center bg-[#F2F2F7] px-4 pb-24">
      <h1 className="m-0 text-center text-[34px] font-bold tracking-tight">Stok</h1>
      <p className="mt-2 mb-8 text-center text-[15px]" style={{ color: C.gray }}>
        {first ? 'İlk açılış: kendine bir kullanıcı adı ve şifre belirle.' : 'Tekrar hoş geldin.'}
      </p>
      <div className="overflow-hidden rounded-[14px] bg-white">
        <input className={inp} aria-label="Kullanıcı adı" placeholder="Kullanıcı adı" autoCapitalize="none" autoComplete="username"
          value={name} onChange={(e) => setName(e.target.value)} required />
        <div className="ml-4 h-px bg-[#D9D9DE]" />
        <input className={inp} aria-label="Şifre" placeholder="Şifre" type="password"
          autoComplete={first ? 'new-password' : 'current-password'} value={pw} onChange={(e) => setPw(e.target.value)} required />
      </div>
      {err && <p className="mt-3 mb-0 text-center text-[15px]" style={{ color: C.red }}>{err}</p>}
      <button disabled={busy} className="mt-6 h-[52px] rounded-[14px] border-0 text-[17px] font-semibold text-white" style={{ background: C.blue }}>
        {first ? 'Oluştur' : 'Giriş'}
      </button>
    </form>
  )
}
