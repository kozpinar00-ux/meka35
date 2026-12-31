// ÖnKoç v0.2 bilgi bankası ve dönüşüm tanımları
window.OnKocData = {
  intents: [
    // Selamlaşma & Sohbet
    {
      keywords: ["merhaba", "selam", "slm", "hey", "sa", "selamlar", "hi", "hello"],
      replies: [
        "Selam! Nasıl gidiyor? Bugün ne yapmak istersin?",
        "Merhaba! Ben ÖnKoç v0.2. Sohbet, not alma, Pomodoro, birim çevirme veya hesap için buradayım.",
        "Hey! Hoş geldin. Tüm komutları görmek için 'yardım' yazabilirsin."
      ]
    },
    {
      keywords: ["nasilsin", "naber", "ne var ne yok", "keyifler"],
      replies: [
        "İyiyim, tıkır tıkır çalışıyorum! Sende durumlar nasıl?",
        "Harikayım, bir şeyler çözmeye hazırım. Sen nasılsın?"
      ]
    },
    {
      keywords: ["iyiyim", "harikayim", "superim", "fena degil", "idare eder"],
      replies: [
        "Süper, böyle devam!",
        "Buna sevindim! Güzel ve verimli bir gün olsun."
      ]
    },
    {
      keywords: ["kotuyum", "moralim bozuk", "uzgunum", "sikkin", "berbat", "yorgunum", "biktim"],
      replies: [
        "Üzüldüm, bazen böyle günler oluyor. İstersen biraz anlat, ne oldu?",
        "Kendine biraz zaman tanı. Derin bir nefes al, her şeyi tek seferde çözmek zorunda değilsin."
      ]
    },
    {
      keywords: ["tesekkur", "sag ol", "sagol", "eyvallah", "adamsin", "kralsin"],
      replies: ["Rica ederim, ne demek!", "Her zaman buradayım 👍"]
    },
    {
      keywords: ["gunaydin", "iyi sabahlar"],
      replies: ["Günaydın! Bugün için küçük ama net bir hedef belirleyerek başlayabilirsin."]
    },
    {
      keywords: ["iyi geceler", "iyi aksamlar", "gorusuruz", "bay", "bye", "hosca kal"],
      replies: ["Görüşürüz! Kendine iyi bak.", "İyi dinlenmeler! İhtiyacın olursa buradayım."]
    },

    // Kimlik & Proje
    {
      keywords: ["adin", "ismin", "kimsin", "nesin", "yapan", "gelistiren"],
      replies: [
        "Ben ÖnKoç v0.2. meka35 STEM kulübü takımının geliştirdiği, tamamen tarayıcıda çalışan hafif bir web asistanıyım.",
        "Adım ÖnKoç (meka35). Verilerin sunucuya gitmez, sadece kendi cihazında saklanır."
      ]
    },
    {
      keywords: ["meka35", "meka"],
      replies: ["meka35, günlük hayatı kolaylaştıran hafif ve ücretsiz web araçları geliştiren STEM kulübü takımımızdır."]
    },
    {
      keywords: ["stem"],
      replies: ["STEM; Bilim (Science), Teknoloji (Technology), Mühendislik (Engineering) ve Matematik (Mathematics) alanlarını birleştiren disiplinlerarası yaklaşımdır."]
    },
    {
      keywords: ["yardim", "komut", "ozellik", "ne yapabilirsin", "neler yaparsin"],
      replies: [
        "ÖnKoç v0.2 Komutları:\n" +
        "• öğren: soru = cevap → Yeni bilgi öğret\n" +
        "• hafıza / hafıza sil → Öğrettiklerini gör veya sıfırla\n" +
        "• not: metin → Not kaydet\n" +
        "• notlar / not sil 2 / not sil → Listele, tek sil veya tümünü temizle\n" +
        "• pomodoro [dk] / pomodoro iptal → Canlı geri sayım sayacı (varsayılan 25 dk)\n" +
        "• 25 C to F | 0 C to K | 10 km to mil | 5 kg to lb | 2 lt to ml\n" +
        "• 24*7+10 → Güvenli matematik hesabı\n" +
        "• zar at | yazı tura | şifre üret [uzunluk] | saat | tarih\n" +
        "• Tarih, bilim, teknoloji, odaklanma, stres ve planlama sorabilirsin."
      ]
    },

    // Üretkenlik, Odaklanma & Stres
    {
      keywords: ["odak", "odaklan", "odaklanamiyorum", "dikkat", "dagiliyor", "calisamiyorum", "ders", "sikiliyorum"],
      replies: [
        "Bildirimleri kapat ve masanda sadece şu anki işini bırak. İstersen 'pomodoro' veya 'pomodoro 15' yazarak canlı sayacı başlatabilirsin.",
        "Büyük görev gözünü korkutuyorsa 'Sadece 5 dakika başlayacağım' kuralını dene. Başlayınca devamı gelir."
      ]
    },
    {
      keywords: ["plan", "program", "zaman", "yetismiyor", "erteliyorum", "erteleme", "tembellik"],
      replies: [
        "Bugün için sadece en önemli 3 işi yaz. En zorunu ilk sıraya al. İstersen 'not: ...' yazarak hemen kaydedebilirsin.",
        "Zamanı yönetmek yerine önceliklerini yönet: 'Bugün mutlaka bitmesi gereken tek şey ne?' sorusunu sor."
      ]
    },
    {
      keywords: ["stres", "kaygi", "gergin", "bunaldim", "panik", "sinirli", "korkuyorum"],
      replies: [
        "4-4-6 nefes tekniğini dene: 4 saniye burnundan al, 4 saniye tut, 6 saniyede yavaşça ver. 3 tekrar bile nabzını düşürür.",
        "Kısa bir mola ver, bir bardak su iç ve ekrandan 2 dakika uzaklaş."
      ]
    },
    {
      keywords: ["motivasyon", "istek", "usengec"],
      replies: [
        "Motivasyon her zaman gelmez ama küçük bir rutin seni taşır. Eyleme geçtiğinde motivasyon arkasından gelir.",
        "Büyük hedefleri küçük parçalara böl; her biten parça yeni bir motivasyon üretir."
      ]
    },
    {
      keywords: ["uyku", "uyuyamiyorum", "uykusuz"],
      replies: ["Her gün benzer saatte yatıp kalkmak ve uykudan 45 dakika önce parlak ekranları bırakmak uyku kaliteni artırır."]
    },
    {
      keywords: ["hafiza teknik", "ezber", "unutuyorum", "aklimda kalmiyor"],
      replies: ["Aralıklı tekrar (1. gün, 3. gün, 7. gün) ve konuyu kendi cümlelerinle özetlemek (Feynman tekniği) en etkili yöntemdir."]
    },

    // Bilim & Teknoloji
    {
      keywords: ["yapay zeka", "ai", "makine ogrenmesi"],
      replies: ["Yapay zekâ; verilerden örüntü öğrenerek analiz, tahmin, sınıflandırma ve içerik üretimi yapabilen yazılım sistemleridir."]
    },
    {
      keywords: ["algoritma", "kodlama", "programlama"],
      replies: ["Algoritma, bir problemi çözmek için izlenen net ve sıralı adımlar bütünüdür. Kodlama ise bu adımları bilgisayarın anlayacağı dile çevirmektir."]
    },
    {
      keywords: ["python", "javascript", "html", "css"],
      replies: ["HTML sayfanın iskeletini, CSS tasarımını, JavaScript ise etkileşimini oluşturur. Python ise yapay zekâ, veri analizi ve otomasyonda çok yaygındır."]
    },
    {
      keywords: ["isik hizi"],
      replies: ["Işığın boşluktaki hızı saniyede yaklaşık 299.792 kilometredir (yaklaşık 300.000 km/s)."]
    },
    {
      keywords: ["yer cekimi", "newton"],
      replies: ["Dünya üzerindeki standart yer çekimi ivmesi yaklaşık 9,81 m/s²'dir. Kütle çekim yasasını Isaac Newton formüle etmiştir."]
    },
    {
      keywords: ["atom", "proton", "notron", "elektron"],
      replies: ["Atom; çekirdekte proton (+) ve nötron (yüksüz), yörüngelerde ise elektron (-) taneciklerinden oluşur."]
    },
    {
      keywords: ["suyun formulu", "h2o"],
      replies: ["Suyun kimyasal formülü H₂O'dur; 2 hidrojen ve 1 oksijen atomundan oluşur."]
    },
    {
      keywords: ["gunes sistemi", "gezegen"],
      replies: ["Güneş'e en yakından uzağa gezegenler: Merkür, Venüs, Dünya, Mars, Jüpiter, Satürn, Uranüs ve Neptün."]
    },
    {
      keywords: ["esp32", "arduino", "mikrodenetleyici"],
      replies: ["Arduino ve ESP32, sensörlerden veri okuyup motor veya LED kontrol etmeye yarayan mikrodenetleyici platformlarıdır. ESP32 dahili Wi-Fi ve Bluetooth'a sahiptir."]
    },

    // Tarih & Coğrafya
    {
      keywords: ["istanbul ne zaman fethedildi", "istanbulun fethi", "1453"],
      replies: ["İstanbul, 29 Mayıs 1453 tarihinde II. Mehmet (Fatih Sultan Mehmet) tarafından fethedildi."]
    },
    {
      keywords: ["cumhuriyet ne zaman ilan edildi", "1923"],
      replies: ["Türkiye Cumhuriyeti, 29 Ekim 1923 tarihinde Mustafa Kemal Atatürk öncülüğünde ilan edildi."]
    },
    {
      keywords: ["turkiyenin baskenti", "ankara"],
      replies: ["Türkiye'nin başkenti Ankara'dır (13 Ekim 1923'te başkent ilan edildi)."]
    },
    {
      keywords: ["dunyanin en yuksek dagi", "everest"],
      replies: ["Dünya'nın deniz seviyesinden en yüksek dağı Everest Dağı'dır (8.848,86 metre)."]
    },
    {
      keywords: ["turkiyenin en yuksek dagi", "agri dagi"],
      replies: ["Türkiye'nin en yüksek dağı Ağrı Dağı'dır (5.137 metre)."]
    },
    {
      keywords: ["dunyanin en uzun nehri", "nil", "amazon"],
      replies: ["Nil Nehri (yaklaşık 6.650 km) ve Amazon Nehri (yaklaşık 6.400+ km) dünyanın en uzun nehirleridir."]
    },
    {
      keywords: ["kita", "kitalar"],
      replies: ["Dünya üzerinde 7 kıta vardır: Asya, Afrika, Kuzey Amerika, Güney Amerika, Antarktika, Avrupa ve Okyanusya (Avustralya)."]
    }
  ],

  unitConversions: {
    "c->f": (v) => `${roundNum((v * 9) / 5 + 32)} °F`,
    "f->c": (v) => `${roundNum(((v - 32) * 5) / 9)} °C`,
    "c->k": (v) => `${roundNum(v + 273.15)} K`,
    "k->c": (v) => `${roundNum(v - 273.15)} °C`,
    "km->mil": (v) => `${roundNum(v * 0.621371)} mil`,
    "mil->km": (v) => `${roundNum(v / 0.621371)} km`,
    "km->m": (v) => `${roundNum(v * 1000)} m`,
    "m->km": (v) => `${roundNum(v / 1000)} km`,
    "m->cm": (v) => `${roundNum(v * 100)} cm`,
    "cm->m": (v) => `${roundNum(v / 100)} m`,
    "kg->lb": (v) => `${roundNum(v * 2.20462)} lb`,
    "lb->kg": (v) => `${roundNum(v / 2.20462)} kg`,
    "kg->g": (v) => `${roundNum(v * 1000)} g`,
    "g->kg": (v) => `${roundNum(v / 1000)} kg`,
    "lt->ml": (v) => `${roundNum(v * 1000)} ml`,
    "ml->lt": (v) => `${roundNum(v / 1000)} lt`
  }
};

function roundNum(value) {
  return Number(value.toFixed(3));
}
