// PDF'ten metin çıkarır (telefonda, sunucuya gitmeden). pdf.js sadece gerektiğinde yüklenir.
export async function pdfToText(file: File | Blob): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const out: string[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent()
    // Aynı y koordinatındaki parçaları bir satırda topla
    const rows: { y: number; parts: { x: number; s: string }[] }[] = []
    for (const it of tc.items) {
      if (!('str' in it) || !it.str.trim()) continue
      const y = it.transform[5]
      const x = it.transform[4]
      let row = rows.find((r) => Math.abs(r.y - y) <= 2)
      if (!row) rows.push((row = { y, parts: [] }))
      row.parts.push({ x, s: it.str.trim() })
    }
    rows.sort((a, b) => b.y - a.y)
    for (const r of rows) out.push(r.parts.sort((a, b) => a.x - b.x).map((p) => p.s).join(' '))
  }
  await doc.cleanup()
  return out.join('\n')
}
