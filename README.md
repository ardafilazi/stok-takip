# Stok

Tezgah altı ve dolap için kişisel stok takibi. Migros e-arşiv faturasını (PDF) okuyup stoğa ve aylık harcamaya ekler.
Her şey telefonda çalışır: sunucu yok, veritabanı tarayıcının içinde SQLite (sql.js).

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ klasörüne üretir
```

Parser'ı bir PDF ile denemek için:

```bash
node scripts/extract.mjs fatura.pdf    # PDF'ten çıkan metni yazdırır
```

## Vercel'e koymak

1. Projeyi GitHub'a yükle.
2. vercel.com → Add New → Project → repo'yu seç. Vite'ı kendisi tanır, ayar gerekmez.
3. Çıkan adresi iPhone'da Safari ile aç → Paylaş → **Ana Ekrana Ekle**.

Not: Ana ekrandaki uygulamanın verisi Safari'deki sekmeden ayrıdır. Hep ana ekrandaki ikondan kullan.

## Fiş ekleme

- **Dosyadan:** Migros'ta faturayı aç → Paylaş → *Dosyalar'a Kaydet*. Uygulamada **＋ → Fiş ekle (PDF dosyası)**.
- **Kestirme ile (Panodan):** Kestirmeler'de yeni kestirme:
  1. *Paylaşım Sayfasında Göster* açık, girdi türü: PDF
  2. **PDF'ten Metin Al** (Kestirme Girdisi)
  3. **Panoya Kopyala**
  4. **Bildirim Göster**: "Fiş kopyalandı, Stok'u aç"

  Sonra uygulamada **＋ → Panodan fiş ekle**.
  (iOS, kestirmenin ana ekrandaki web uygulamasını doğrudan açıp veri vermesine izin vermiyor; pano bu yüzden köprü.)

Fişteki her barkod bir kez sorulur (Tezgah / Dolap / Takip etme), sonra hatırlanır. Aynı fiş (ETTN) iki kez eklenemez.
PDF hiçbir yere kaydedilmez, sadece ürün satırları veritabanına girer.

## Migros hatırlatıcısı

Kestirmeler → Otomasyon → Uygulama → *Migros* → *Açıldığında* → **Bildirim Göster**: "Stoğa göz at".

## Eşikler

İlk açılışta ürünler listede hazır gelir ama sayıları ve eşikleri 0'dır. Bir ürüne dokunup **Şu an elimde** ve **En az**
değerlerini gir. Sayı "En az"ın altına düşünce ürün "Azalanlar"a geçer.

## Yapı

```
src/lib/schema.ts    tablolar, view'lar, başlangıç ürünleri (sayı ve eşik 0)
src/lib/db.ts        sql.js + IndexedDB kalıcılığı, sorgu yardımcıları
src/lib/receipt.ts   fiş ayrıştırıcı (regex), reyon kodları
src/lib/stock.ts     tüm sorgular ve fiş içe aktarma (tek transaction)
src/lib/pdf.ts       pdf.js ile PDF → metin
src/lib/auth.ts      yerel kilit (PBKDF2)
src/screens/         Tezgah, Dolap, Harcama, FisOnay, Ayarlar, Kilit
```

Stok bir sayı olarak tutulmaz; `movements` tablosundaki +/− hareketlerin toplamıdır (`v_stock` view'ı).
Ürün "kavramları" (`products`) ile barkodlar (`barcodes`) ayrıdır: Kınık, Kızılay, Damla → hepsi "Maden suyu".

Ürünler bir gruba (`product_groups`) bağlanabilir. Coca-Cola Zero 1 L ve Pepsi Zero 1,5 L ayrı satırlarda
ayrı sayılır ama "Kola" grubunun eşiği ikisinin toplamına bakar. Bunu `v_stock` view'ındaki
`SUM(qty) OVER (PARTITION BY group_id)` window function'ı hesaplar.

Şema değişiklikleri `schema.ts` içindeki migration'larla (`PRAGMA user_version`) bir kez uygulanır;
eski veritabanı ya da yedek açılınca otomatik yükseltilir.

## Yedek

Ayarlar → **Yedeği kaydet** `.sqlite` dosyası verir. DB Browser for SQLite ile açıp SQL çalıştırabilirsin.
