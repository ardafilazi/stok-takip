import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'node:fs';
const data = new Uint8Array(fs.readFileSync(process.argv[2]));
const doc = await getDocument({ data }).promise;
let out = [];
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const tc = await page.getTextContent();
  const rows = new Map();
  for (const it of tc.items) {
    if (!('str' in it) || !it.str.trim()) continue;
    const y = Math.round(it.transform[5]);
    let key = [...rows.keys()].find(k => Math.abs(k - y) <= 2) ?? y;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push({ x: it.transform[4], s: it.str });
  }
  [...rows.entries()].sort((a,b)=>b[0]-a[0]).forEach(([,its]) => out.push(its.sort((a,b)=>a.x-b.x).map(i=>i.s.trim()).join(' ')));
}
console.log(out.join('\n'));
