# meka35

**meka35**, günlük hayatı ve üretkenliği kolaylaştıran hafif, kurulum gerektirmeyen web projeleri geliştiren bir STEM kulübü takımıdır.

---

## Ürünler

### 🤖 [ÖnKoç](OnKoc.html) (`v0.2`)
**meka35** tarafından geliştirilen, tamamen tarayıcıda çalışan kişisel web asistanı.

* **Kelime Sınırlı Türkçe Anlama Motoru:** `ı/i`, `ş/s`, `ğ/g` farklarını ve Türkçe büyük/küçük harf dönüşümünü doğru işler; kısa kelimelerin yanlış eşleşmesini engeller.
* **Canlı Pomodoro Sayacı:** `pomodoro` (25 dk) veya `pomodoro 15` komutuyla üst çubukta canlı geri sayım, duraklatma, devam ve iptal desteği.
* **Öğretilebilir Hafıza & Tekil Not Yönetimi:** `öğren: soru = cevap`, `hafıza`, `not: ...`, `notlar`, `not sil 2` ve `not sil`.
* **Güvenli Araçlar:** `eval`/`Function` kullanmayan matematik ayrıştırıcısı, genişletilmiş birim çevirici (`C↔F`, `C↔K`, `km↔mil`, `km↔m`, `m↔cm`, `kg↔lb`, `kg↔g`, `lt↔ml`), `crypto.getRandomValues` tabanlı şifre üretici, zar atma ve yazı-tura.
* **Kullanışlı Arayüz:** AI mesajlarında **Kopyala** ve **Sesli Oku**, koyu/açık tema, `try/catch` korumalı `localStorage` kaydı ve sohbeti `.txt` olarak indirme.

---

## Kullanım

Herhangi bir sunucu veya kurulum gerekmez:
1. Depoyu indir veya GitHub Pages üzerinden aç.
2. `index.html` dosyasını tarayıcında açarak **meka35** ana sayfasından **ÖnKoç**'u başlat.

---

## Dosya Yapısı

```text
├── index.html   # meka35 tanıtım ve yönlendirme sayfası
├── OnKoc.html   # ÖnKoç v0.2 arayüz iskeleti
├── onkoc.css    # Stil ve koyu/açık tema tanımları
├── intents.js   # Niyet veritabanı ve birim dönüşüm tablosu
├── app.js       # Güvenli depolama, motor ve araç mantığı
├── PROGRESS.md  # Kısa proje hafızası
└── README.md    # Proje dokümantasyonu
