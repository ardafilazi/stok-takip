// Bağlantıyla gelen fiş: …/#fis=<base64 metin>  ·  Migros bildirimi: …/#azalanlar
// Uygulama açılırken bir kez okunur ve adres çubuğundan temizlenir.
const hash = location.hash
if (hash) history.replaceState(null, '', location.pathname)

/** null: bağlantıda fiş yok · '': fiş var ama okunamadı */
export function receiptTextFromHash(): string | null {
  if (!hash.startsWith('#fis=')) return null
  try {
    const b64 = decodeURIComponent(hash.slice(5)).replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '')
    return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))
  } catch {
    return ''
  }
}
