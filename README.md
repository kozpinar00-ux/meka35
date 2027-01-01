# meka35

**meka35**, günlük hayatı ve üretkenliği kolaylaştıran hafif, sunucusuz ve kurulum gerektirmeyen web projeleri geliştiren bir STEM kulübü takımıdır.

---

## Ürünler

### 🤖 [ÖnKoç](OnKoc.html) (`v0.3`)
Saf JavaScript üzerinde çalışan **eğitilebilir yapay sinir ağına** ve 5 sekmeli kontrol paneline sahip tarayıcı tabanlı kişisel web asistanı.

* **Gelişmiş Mini Sinir Ağı (`neuralNet.js`):** TF-IDF + Türkçe son ek kırpma ve 3'lü n-gram vektörleştirme, `Leaky ReLU`, `Inverted Dropout`, `Softmax`, **Adam** / **SGD+Momentum** optimizer, **Train/Validation ayrımı** ve canlı nöron aktivasyon haritası.
* **5 Sekmeli Beyin Paneli:**
  * **Ağ:** Çift eğrili Train/Val Loss grafiği, canlı nöron aktivasyon çizimi ve hiperparametre ayarları.
  * **Veri:** Canlı örnek cümle ekleme, `Düzelt` geri bildirim döngüsü ve özel hafıza yöneticisi.
  * **Görev:** Öncelikli (`Yüksek`/`Orta`/`Düşük`) ve filtrelenebilir notlar + Pomodoro odak sayacı.
  * **Araç:** Etkileşimli 8 kategorili birim çevirici, entropi ölçerli şifre üretici, hazır Pomodoro şablonları ve bilimsel hesap kutusu.
  * **Yedek:** JSON yedek/geri yükleme, `.md`/`.txt` sohbet indirme, depolama sayacı ve **11 testlik otomatik öz-test (Self-Test)**.
* **Sohbet Kolaylıkları:** `/` slash komut tamamlama menüsü, `↑/↓` komut geçmişi, `Ctrl+K` sohbet içi arama, `Kopyala`, `Sesli Oku` ve sekme başlığında canlı Pomodoro sayacı.

---

## Kullanım
Herhangi bir sunucu veya kurulum gerekmez:
1. Depoyu indir veya GitHub Pages üzerinden aç.
2. `index.html` dosyasını tarayıcında açarak **meka35** ana sayfasından **ÖnKoç**'u başlat.

---

## Dosya Yapısı
```text
├── index.html    # meka35 v0.3 tanıtım ve mimari sayfası
├── OnKoc.html    # ÖnKoç v0.3 sohbet ve 5 sekmeli Beyin paneli iskeleti
├── onkoc.css     # Koyu/açık tema, grafik, çekmece ve mobil uyum stilleri
├── intents.js    # 35 niyetlik Türkçe eğitim verisi, birimler ve slash komutlar
├── neuralNet.js  # Adam/Momentum, Dropout ve Train/Val destekli saf JS sinir ağı
├── tools.js      # Güvenli bilimsel matematik, çevirici, zar ve öz-test motoru
├── app.js        # Ana kontrolcü, canlı canvas çizimleri ve yerel kayıt mantığı
├── PROGRESS.md   # Kısa proje hafızası
└── README.md     # Proje dokümantasyonu
