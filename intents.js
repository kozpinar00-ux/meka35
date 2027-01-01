// ÖnKoç v0.3 eğitim verisi, yanıt havuzları, birim dönüşüm grupları ve slash komutları
(function () {
  window.OnKocData = {
    intents: [
      {
        id: "selamlasma",
        label: "Selamlaşma",
        samples: [
          "merhaba", "selam", "slm", "hey", "selamlar", "merhaba önkoç",
          "selam önkoç", "iyi günler", "hi", "hello", "selamun aleyküm", "sa", "merhabalar"
        ],
        replies: [
          "Selam! Bugün nasıl yardımcı olabilirim?",
          "Merhaba! Ben ÖnKoç v0.3. Sinir ağı, bilimsel hesap, birim çevirici ve görev paneli hazır.",
          "Hey! Hoş geldin. Komutları görmek için '/' yazabilirsin."
        ]
      },
      {
        id: "nasilsin",
        label: "Nasılsın",
        samples: [
          "nasılsın", "naber", "ne var ne yok", "keyifler nasıl",
          "durumlar nasıl", "nasıl gidiyor", "ne yapıyorsun", "iyimisin",
          "hayat nasıl gidiyor", "napiyosun", "ne haber"
        ],
        replies: [
          "İyiyim, ağırlıklarım dengede çalışıyor! Sende durumlar nasıl?",
          "Gayet iyiyim, yeni örneklerle eğitilmeye hazırım. Sen nasılsın?"
        ]
      },
      {
        id: "iyiyim",
        label: "İyi Hissetme",
        samples: [
          "iyiyim", "harikayım", "süperim", "fena değil", "idare eder",
          "bomba gibiyim", "çok iyiyim", "keyfim yerinde", "mutluyum", "enerjim yüksek"
        ],
        replies: [
          "Süper, böyle devam!",
          "Buna sevindim! Verimli ve güzel bir gün olsun."
        ]
      },
      {
        id: "moral_bozuk",
        label: "Moral Bozukluğu",
        samples: [
          "moralim bozuk", "üzgünüm", "kötü hissediyorum", "canım sıkkın",
          "çok yorgunum", "bıktım artık", "berbat bir gün", "modum düşük",
          "keyfim kaçtı", "hiç halim yok"
        ],
        replies: [
          "Üzüldüm, bazen böyle günler oluyor. İstersen biraz anlat, ne oldu?",
          "Kendine biraz alan tanı. Her şeyi aynı gün çözmek zorunda değilsin."
        ]
      },
      {
        id: "tesekkur",
        label: "Teşekkür",
        samples: [
          "teşekkürler", "teşekkür ederim", "sağ ol", "sagol", "eyvallah",
          "eline sağlık", "çok yardımcı oldun", "adamsın", "kralsın", "mersi", "çok sağolasın"
        ],
        replies: [
          "Rica ederim, ne demek!",
          "Her zaman buradayım 👍"
        ]
      },
      {
        id: "gunaydin",
        label: "Günaydın",
        samples: [
          "günaydın", "iyi sabahlar", "sabah şerifleriniz hayrolsun",
          "yeni güne merhaba", "uyandım günaydın", "gunaydin onkoc", "günaydın dostum"
        ],
        replies: [
          "Günaydın! Bugün için küçük ama net bir hedef belirleyerek başlayabilirsin."
        ]
      },
      {
        id: "vedalasma",
        label: "Veda / İyi Geceler",
        samples: [
          "iyi geceler", "iyi akşamlar", "görüşürüz", "hoşça kal",
          "bay bay", "bye", "kendine iyi bak", "ben kaçtım", "kapatıyorum", "sonra görüşürüz"
        ],
        replies: [
          "Görüşürüz! Kendine iyi bak.",
          "İyi dinlenmeler! İhtiyacın olduğunda buradayım."
        ]
      },
      {
        id: "kimlik",
        label: "Kimlik",
        samples: [
          "adın ne", "ismin ne", "kimsin sen", "sen nesin",
          "seni kim yaptı", "kim geliştirdi", "önkoç nedir", "kendini tanıt",
          "hangi yapay zekasın", "sen gerçek ai mısın"
        ],
        replies: [
          "Ben ÖnKoç v0.3. meka35 STEM kulübü takımının geliştirdiği, içinde saf JavaScript ile yazılmış eğitilebilir bir MLP sinir ağı çalışan yerel web asistanıyım.",
          "Adım ÖnKoç (meka35). Verilerin hiçbir sunucuya gitmez; tamamı tarayıcında saklanır."
        ]
      },
      {
        id: "meka35",
        label: "meka35 Takımı",
        samples: [
          "meka35 nedir", "meka35 kim", "takımınız kim", "meka ne demek",
          "meka35 ne yapıyor", "bu projeyi hangi takım yaptı", "meka 35 kulüp"
        ],
        replies: [
          "meka35, günlük hayatı ve üretkenliği kolaylaştıran hafif ve ücretsiz web araçları geliştiren bir STEM kulübü takımıdır."
        ]
      },
      {
        id: "stem",
        label: "STEM",
        samples: [
          "stem nedir", "stem ne demek", "stem açılımı nedir",
          "bilim teknoloji mühendislik matematik", "stem kulübü ne işe yarar", "stem eğitimi"
        ],
        replies: [
          "STEM; Bilim (Science), Teknoloji (Technology), Mühendislik (Engineering) ve Matematik (Mathematics) disiplinlerini birleştiren yaklaşımdır."
        ]
      },
      {
        id: "yardim",
        label: "Yardım / Komutlar",
        samples: [
          "yardım", "komutlar", "neler yapabilirsin", "özelliklerin neler",
          "nasıl kullanılır", "bana yardımcı ol", "ne biliyorsun", "kılavuz"
        ],
        replies: [
          "ÖnKoç v0.3 Komut Özeti:\n" +
          "• /beyin → 5 sekmeli canlı sinir ağı, araçlar ve test paneli\n" +
          "• öğren: soru = cevap | hafıza | hafıza sil\n" +
          "• not: metin | not!: acil metin | notlar | not sil 2\n" +
          "• pomodoro [dk] | pomodoro 45 10 | pomodoro iptal\n" +
          "• sqrt(144)+2^5 | sin(0) | log(100) | %20 150\n" +
          "• 25 c to f | 2 gb to mb | 100 km/h to mph | 180 deg to rad\n" +
          "• 2d6 | d20 | yazı tura | rastgele 1 50 | şifre üret 16\n" +
          "• seç: pizza, makarna, tost | analiz: cümle\n" +
          "• Mesaj kutusuna '/' yazarak canlı komut menüsünü açabilirsin."
        ]
      },
      {
        id: "odaklanma",
        label: "Odaklanma",
        samples: [
          "odaklanamıyorum", "dikkatim dağılıyor", "konsantre olamıyorum",
          "kafam dağıldı", "çalışamıyorum", "odağımı kaybediyorum",
          "hep dikkatim gidiyor", "telefona bakıp duruyorum", "odak sorunu", "dikkat dağınıklığı"
        ],
        replies: [
          "Bildirimleri kapatıp masada sadece tek bir iş bırak. İstersen 'pomodoro 25 5' yazarak canlı döngüyü başlatabilirim.",
          "Başlamakta zorlanıyorsan 5 dakika kuralını dene: sadece 5 dakika bakmaya söz ver, devamı çoğunlukla gelir."
        ]
      },
      {
        id: "planlama",
        label: "Planlama",
        samples: [
          "plan yapamıyorum", "program yapamıyorum", "erteliyorum",
          "zamanım yetmiyor", "işler birikti", "nereden başlasam",
          "günümü planla", "erteleme hastalığı", "düzen kuramıyorum", "zaman yönetimi"
        ],
        replies: [
          "Gününü en kritik 3 göreve indirge. Sağdaki Görev sekmesine ekleyip öncelik (Yüksek/Orta/Düşük) atayabilirsin.",
          "Zamanı değil önceliği yönet: 'Bugün mutlaka bitmesi gereken tek şey ne?' sorusuyla başla."
        ]
      },
      {
        id: "stres",
        label: "Stres Yönetimi",
        samples: [
          "çok stresliyim", "stres oldum", "gerginim", "bunaldım",
          "panik yapıyorum", "kaygılıyım", "çok sinirliyim",
          "kafam patlayacak", "rahatlamak istiyorum", "stresluyim kafam dagldi", "bunaltı"
        ],
        replies: [
          "4-4-6 nefes tekniğini dene: 4 sn al, 4 sn tut, 6 sn yavaşça ver. 3 tekrar bile nabzını düşürür.",
          "Ekrandan 2 dakika uzaklaşıp bir bardak su iç ve omuzlarını gevşet."
        ]
      },
      {
        id: "motivasyon",
        label: "Motivasyon",
        samples: [
          "motivasyonum yok", "üşeniyorum", "hiç isteğim yok",
          "başlamaya gücüm yok", "ilham lazım", "enerjim bitti",
          "tembellik yapıyorum", "kendimi gaza getiremiyorum", "azim kalmadı", "motive et"
        ],
        replies: [
          "Motivasyon beklemek yerine küçük bir rutinle başla; genelde hareket edince istek arkadan gelir.",
          "Büyük hedefi küçük parçalara böl. Bitirdiğin her parça yeni enerji üretir."
        ]
      },
      {
        id: "uyku",
        label: "Uyku Düzeni",
        samples: [
          "uyuyamıyorum", "uykum bozuk", "çok uykusuzum",
          "geç yatıyorum", "sabah kalkamıyorum", "uyku kalitesi nasıl artar", "uyku düzenim gitti"
        ],
        replies: [
          "Her gün benzer saatte yatıp kalkmak ve uykudan 45 dakika önce parlak ekranları bırakmak uyku kaliteni hızla toparlar."
        ]
      },
      {
        id: "ogrenme_teknigi",
        label: "Öğrenme & Hafıza",
        samples: [
          "çabuk unutuyorum", "aklımda kalmıyor", "ezberleyemiyorum",
          "nasıl daha iyi öğrenirim", "verimli çalışma tekniği",
          "feynman tekniği nedir", "aralıklı tekrar nasıl yapılır", "ders nasıl çalışılır"
        ],
        replies: [
          "Aralıklı tekrar (1, 3 ve 7. gün) ve konuyu kendi cümlelerinle birine anlatır gibi özetlemek (Feynman tekniği) en kalıcı yöntemlerdir."
        ]
      },
      {
        id: "yapay_zeka",
        label: "Yapay Zekâ & Sinir Ağı",
        samples: [
          "yapay zeka nedir", "yapay sinir ağı nasıl çalışır", "makine öğrenmesi",
          "backpropagation nedir", "geri yayılım nedir", "epoch ne demek",
          "loss fonksiyonu nedir", "softmax nedir", "nöron nasıl öğrenir", "adam optimizer nedir"
        ],
        replies: [
          "ÖnKoç'taki mini sinir ağı şöyle öğrenir: (1) Türkçe metni TF-IDF n-gram vektörüne çevirir, (2) gizli katmanda Leaky ReLU + Dropout uygular, (3) Softmax ile olasılık çıkarır ve (4) Cross-Entropy Loss hatasını Backpropagation + Adam optimizer ile ağırlıklara geri yazar. Beyin panelinden canlı izleyebilirsin!"
        ]
      },
      {
        id: "overfitting",
        label: "Overfitting & Doğrulama",
        samples: [
          "overfitting nedir", "ezberleme nedir", "validation loss nedir",
          "train validation farkı", "dropout ne işe yarar", "underfitting nedir"
        ],
        replies: [
          "Train doğruluğu çok yüksekken Validation (görülmemiş veri) hatası yükselmeye başlıyorsa model ezberliyor (overfitting) demektir. Dropout ve L2 düzenlileştirme bunu azaltır; sağdaki grafikte mavi (Train) ve sarı (Val) çizgileri karşılaştırabilirsin."
        ]
      },
      {
        id: "kodlama",
        label: "Kodlama & Web",
        samples: [
          "algoritma nedir", "kodlamaya nereden başlanır", "html css javascript farkı",
          "python nedir", "javascript ne işe yarar", "programlama öğrenmek",
          "yazılım dilleri", "web sitesi nasıl yapılır", "hangi dille başlamalı"
        ],
        replies: [
          "HTML sayfanın iskeletini, CSS görünümünü, JavaScript etkileşimini oluşturur. Python ise yapay zekâ, otomasyon ve veri analizinde öne çıkar."
        ]
      },
      {
        id: "github_git",
        label: "Git & GitHub",
        samples: [
          "github ne işe yarar", "git commit nedir", "git ne demek",
          "branch nedir", "github pages nedir", "depo oluşturmak", "git yedek alma"
        ],
        replies: [
          "Git kodundaki değişiklikleri zaman çizgisi gibi kaydeder; GitHub ise bunları bulutta saklamanı, paylaşmanı ve GitHub Pages ile statik siteleri ücretsiz yayınlamanı sağlar."
        ]
      },
      {
        id: "donanim",
        label: "Elektronik & Donanım",
        samples: [
          "esp32 nedir", "arduino nedir", "mikrodenetleyici ne işe yarar",
          "sensör nasıl çalışır", "esp32 arduino farkı", "gömülü sistem nedir", "pwm nedir"
        ],
        replies: [
          "Arduino ve ESP32 sensörlerden veri okuyup LED, motor veya ekran kontrol eden mikrodenetleyici kartlarıdır. ESP32 dahili Wi-Fi ve Bluetooth'a sahiptir."
        ]
      },
      {
        id: "fizik_isik",
        label: "Işık Hızı",
        samples: [
          "ışık hızı kaç", "ışık ne kadar hızlı", "ışığın boşluktaki hızı",
          "ışık hızı nedir", "bir saniyede ışık kaç km gider"
        ],
        replies: [
          "Işığın boşluktaki hızı saniyede yaklaşık 299.792 kilometredir."
        ]
      },
      {
        id: "fizik_cekimi",
        label: "Yer Çekimi",
        samples: [
          "yer çekimi ivmesi kaç", "newton yasası", "kütle çekimi nedir",
          "dünya yer çekimi kaç", "g sabiti kaç", "isaac newton"
        ],
        replies: [
          "Dünya yüzeyindeki standart yer çekimi ivmesi yaklaşık 9,81 m/s²'dir. Evrensel kütle çekim yasasını Isaac Newton formüle etmiştir."
        ]
      },
      {
        id: "fizik_ses",
        label: "Ses Hızı",
        samples: [
          "ses hızı kaç", "ses havada ne kadar hızlı gider", "mach 1 kaç km",
          "ses duvarı", "sesin hızı"
        ],
        replies: [
          "Ses, 20 °C kuru havada saniyede yaklaşık 343 metre (yaklaşık 1.235 km/s) hızla yayılır."
        ]
      },
      {
        id: "kimya_su",
        label: "Su & Atom",
        samples: [
          "suyun formülü ne", "h2o nedir", "atom neden oluşur",
          "proton nötron elektron", "su kaç atomlu", "atom çekirdeği"
        ],
        replies: [
          "Suyun formülü H₂O'dur (2 hidrojen, 1 oksijen atomu). Atom ise çekirdekte proton (+) ve nötron, yörüngelerde elektron (-) taneciklerinden oluşur."
        ]
      },
      {
        id: "kimya_periyodik",
        label: "Periyodik Tablo",
        samples: [
          "periyodik tablo nedir", "kaç element var", "altının sembolü",
          "oksijen sembolü", "karbon nedir", "elementler tablosu"
        ],
        replies: [
          "Güncel periyodik tabloda 118 tanımlanmış element bulunur. Sık kullanılan bazıları: H (Hidrojen), O (Oksijen), C (Karbon), Fe (Demir), Au (Altın)."
        ]
      },
      {
        id: "uzay",
        label: "Uzay & Gezegenler",
        samples: [
          "güneş sistemi gezegenleri", "kaç gezegen var", "güneşe en yakın gezegen",
          "mars hakkında bilgi", "en büyük gezegen hangisi", "satürn halkaları"
        ],
        replies: [
          "Güneş'e en yakından uzağa 8 gezegen: Merkür, Venüs, Dünya, Mars, Jüpiter, Satürn, Uranüs ve Neptün. En büyük gezegen Jüpiter'dir."
        ]
      },
      {
        id: "tarih_fethi",
        label: "İstanbul'un Fethi",
        samples: [
          "istanbul ne zaman fethedildi", "istanbulun fethi", "1453",
          "fatih sultan mehmet istanbul", "29 mayıs 1453"
        ],
        replies: [
          "İstanbul, 29 Mayıs 1453 tarihinde II. Mehmet (Fatih Sultan Mehmet) tarafından fethedildi."
        ]
      },
      {
        id: "tarih_cumhuriyet",
        label: "Cumhuriyetin İlanı",
        samples: [
          "cumhuriyet ne zaman ilan edildi", "1923", "29 ekim 1923",
          "türkiye cumhuriyeti ne zaman kuruldu", "cumhuriyeti kim kurdu"
        ],
        replies: [
          "Türkiye Cumhuriyeti, 29 Ekim 1923 tarihinde Mustafa Kemal Atatürk öncülüğünde ilan edildi."
        ]
      },
      {
        id: "tarih_canakkale",
        label: "Çanakkale Zaferi",
        samples: [
          "çanakkale zaferi ne zaman", "18 mart 1915", "çanakkale savaşı",
          "1915", "çanakkale geçilmez"
        ],
        replies: [
          "Çanakkale Deniz Zaferi 18 Mart 1915'te kazanıldı."
        ]
      },
      {
        id: "cografya",
        label: "Coğrafya",
        samples: [
          "türkiyenin başkenti neresi", "ankara başkent", "dünyanın en yüksek dağı",
          "everest yüksekliği", "türkiyenin en yüksek dağı", "ağrı dağı", "kaç kıta var"
        ],
        replies: [
          "Türkiye'nin başkenti Ankara'dır. Türkiye'nin en yüksek dağı Ağrı Dağı (5.137 m), dünyanın en yüksek dağı Everest (8.848,86 m) ve dünya üzerinde 7 kıta vardır."
        ]
      },
      {
        id: "biyoloji",
        label: "Biyoloji & Hücre",
        samples: [
          "hücre nedir", "mitokondri ne işe yarar", "fotosentez nedir",
          "dna nedir", "kloroplast", "canlıların temel birimi"
        ],
        replies: [
          "Hücre canlıların temel yapı birimidir. Mitokondri enerji (ATP) üretir, kloroplast fotosentez yapar, DNA ise kalıtsal bilgiyi taşır."
        ]
      },
      {
        id: "espri",
        label: "Espri",
        samples: [
          "espri yap", "şaka yap", "beni güldür", "komik bir şey söyle",
          "sıkıldım şaka anlat", "fıkra anlat", "bir espri patlat"
        ],
        replies: [
          "Programcı neden gözlük takar? Çünkü C# göremez.",
          "İki nöron yolda karşılaşmış: 'Bekle, seni bir yerden sinapslıyorum.'",
          "Wi-Fi kesilince evdekiler birbirini ilk kez net gördü.",
          "Yazılımcı bakkala gitti: 'Ekmek al, yumurta varsa 10 tane al.' Evine 10 ekmekle döndü."
        ]
      },
      {
        id: "oneri_ozet",
        label: "Mola & Sağlık Önerisi",
        samples: [
          "gözlerim yoruldu", "boynum ağrıdı", "çok ekrana baktım",
          "mola önerisi", "20 20 20 kuralı", "oturmaktan sıkıldım"
        ],
        replies: [
          "20-20-20 kuralını uygula: her 20 dakikada bir, 20 saniye boyunca 6 metre (20 fit) uzağa bak. Ayağa kalkıp omuzlarını gererek 1 dakika esnemen de iyi gelir."
        ]
      }
    ],

    // 8 kategorili SI / baz birim çevirme tabloları
    unitGroups: {
      temperature: {
        label: "Sıcaklık",
        special: true,
        units: { c: "°C", f: "°F", k: "K" }
      },
      length: {
        label: "Uzunluk",
        base: "m",
        units: {
          mm: { label: "mm", factor: 0.001 },
          cm: { label: "cm", factor: 0.01 },
          m: { label: "m", factor: 1 },
          km: { label: "km", factor: 1000 },
          inch: { label: "inç", factor: 0.0254 },
          ft: { label: "ft", factor: 0.3048 },
          mil: { label: "mil", factor: 1609.344 }
        }
      },
      mass: {
        label: "Kütle",
        base: "kg",
        units: {
          mg: { label: "mg", factor: 0.000001 },
          g: { label: "g", factor: 0.001 },
          kg: { label: "kg", factor: 1 },
          ton: { label: "ton", factor: 1000 },
          oz: { label: "oz", factor: 0.0283495231 },
          lb: { label: "lb", factor: 0.45359237 }
        }
      },
      volume: {
        label: "Hacim",
        base: "lt",
        units: {
          ml: { label: "ml", factor: 0.001 },
          lt: { label: "lt", factor: 1 },
          m3: { label: "m³", factor: 1000 },
          gal: { label: "gal", factor: 3.785411784 }
        }
      },
      data: {
        label: "Veri Boyutu",
        base: "mb",
        units: {
          b: { label: "B", factor: 1 / (1024 * 1024) },
          kb: { label: "KB", factor: 1 / 1024 },
          mb: { label: "MB", factor: 1 },
          gb: { label: "GB", factor: 1024 },
          tb: { label: "TB", factor: 1024 * 1024 }
        }
      },
      time: {
        label: "Zaman",
        base: "sn",
        units: {
          sn: { label: "sn", factor: 1 },
          dk: { label: "dk", factor: 60 },
          saat: { label: "saat", factor: 3600 },
          gun: { label: "gün", factor: 86400 }
        }
      },
      speed: {
        label: "Hız",
        base: "ms",
        units: {
          ms: { label: "m/s", factor: 1 },
          kmh: { label: "km/h", factor: 1 / 3.6 },
          mph: { label: "mph", factor: 0.44704 }
        }
      },
      angle: {
        label: "Açı",
        base: "deg",
        units: {
          deg: { label: "derece", factor: 1 },
          rad: { label: "radyan", factor: 180 / Math.PI }
        }
      }
    },

    slashCommands: [
      { cmd: "/yardım", insert: "yardım", desc: "Tüm komutları göster" },
      { cmd: "/beyin", insert: "/beyin", desc: "Beyin panelini aç/kapat" },
      { cmd: "/pomodoro", insert: "pomodoro 25 5", desc: "25 dk odak / 5 dk mola başlat" },
      { cmd: "/not", insert: "not: ", desc: "Yeni not veya görev kaydet" },
      { cmd: "/notlar", insert: "notlar", desc: "Kayıtlı görevleri listele" },
      { cmd: "/öğren", insert: "öğren: soru = cevap", desc: "Özel hafızaya bilgi ekle" },
      { cmd: "/hafıza", insert: "hafıza", desc: "Özel hafızayı listele" },
      { cmd: "/hesap", insert: "sqrt(144) + 2^5", desc: "Bilimsel matematik hesabı" },
      { cmd: "/çevir", insert: "100 km/h to mph", desc: "Birim dönüşümü yap" },
      { cmd: "/şifre", insert: "şifre üret 16", desc: "Güçlü şifre oluştur" },
      { cmd: "/zar", insert: "2d6", desc: "Çoklu zar at (2d6, d20)" },
      { cmd: "/seç", insert: "seç: seçenek1, seçenek2, seçenek3", desc: "Rastgele seçim yap" },
      { cmd: "/analiz", insert: "analiz: ", desc: "Metin kelime/karakter analizi" },
      { cmd: "/test", insert: "/test", desc: "Öz-test (diagnostik) panelini aç" }
    ]
  };
})();
