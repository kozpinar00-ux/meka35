/**
 * ÖnKoç v0.4 — Niyet Veri Seti ve Birim Dönüşüm Tabloları (MEKA35)
 *
 * Güncelleme Özeti (v0.3 -> v0.4):
 * - 35 niyetten 41 niyete genişletildi (elektronik/sensör, asit-baz/pH, Türkçe dil bilgisi eklendi).
 * - Toplam 694 temiz, çakışmasız ve doğal çok-kalıplı Türkçe örnek cümle.
 * - Türkçe etkisiz soru kelimeleri (stopWords) neuralNet.js v0.4 ile ortak kullanım için dışa aktarıldı.
 * - Birim dönüşüm tabloları (unitGroups) 8 kategoriden 10 kategoriye çıkarıldı (Alan ve Basınç eklendi).
 * - Tüm yanıtlar düz Unicode sembollerle yazıldı (H₂O, CO₂, π, a² + b² = c²).
 *
 * Uyumluluk Notu:
 * - Hem tarayıcıda (`window.OnKoc` / `ONKOC_*`) hem de Node testlerinde (`module.exports`) çalışır.
 * - Mevcut v0.3 dosyandaki global nesne adı farklıysa aşağıdaki `root.OnKoc` eşlemesini düzenlemen yeterli.
 */
(function (root, factory) {
  const data = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = data;
  }
  if (root) {
    root.OnKoc = root.OnKoc || {};
    root.OnKoc.version = "0.4.0";
    root.OnKoc.intents = data.intents;
    root.OnKoc.unitGroups = data.unitGroups;
    root.OnKoc.stopWords = data.stopWords;
    root.OnKoc.convertUnit = data.convertUnit;
    root.OnKoc.findIntentById = data.findIntentById;
    root.OnKoc.pickIntentReply = data.pickIntentReply;
    root.OnKoc.flattenTrainingSamples = data.flattenTrainingSamples;
    // v0.3 geriye uyumluluk kısayolları
    root.ONKOC_INTENTS = data.intents;
    root.ONKOC_UNIT_GROUPS = data.unitGroups;
    root.ONKOC_STOP_WORDS = data.stopWords;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  // Türkçe etkisiz soru kelimeleri (neuralNet.js tarafından ortak kullanılır)
  const stopWords = [
    "nedir",
    "ne",
    "kac",
    "nasil",
    "mi",
    "mu",
    "ise",
    "yarar",
    "demek",
    "ver",
    "te",
    "de",
    "da",
    "bir",
    "ve",
    "ile",
    "cok",
    "bu",
    "su",
    "o",
    "en"
  ];

  // 41 niyet, toplam 694 örnek cümle
  const intents = [
    {
      "id": "greeting",
      "label": "Selamlaşma",
      "category": "sohbet",
      "samples": [
        "merhaba",
        "merhaba onkoc",
        "merhabalar herkese",
        "merhba",
        "selam",
        "selam onkoc",
        "selamlar dostum",
        "selamm",
        "slm",
        "selamun aleykum",
        "sa selam",
        "iyi gunler",
        "iyi gunler onkoc",
        "hey selam",
        "hey orada misin",
        "hi hello",
        "hello onkoc",
        "mrb selam",
        "merhaba asistan",
        "selamlar onkoc"
      ],
      "replies": [
        "Selam! Ben ÖnKoç. Bugün ders, kodlama, bilim ya da planlama — nereden başlayalım?",
        "Merhaba! Hazırım; ister bir soru sor, ister hesap/dönüşüm yaptır, ister mini quiz çözelim.",
        "Hey, hoş geldin! Kafana takılan bir konu mu var yoksa verimli bir çalışma turuna mı başlıyoruz?"
      ]
    },
    {
      "id": "how_are_you",
      "label": "Hal Hatır Sorma",
      "category": "sohbet",
      "samples": [
        "nasilsin",
        "nasilsin onkoc",
        "bugun nasilsin",
        "iyi misin",
        "naber",
        "naber dostum",
        "ne haber",
        "ne var ne yok",
        "keyifler nasil",
        "keyfin yerinde mi",
        "durumlar nasil",
        "nasil gidiyor",
        "bugun nasil gidiyor",
        "hayat nasil gidiyor",
        "ne yapiyorsun",
        "napiyosun onkoc",
        "neler yapiyorsun",
        "halin hatirin nasil"
      ],
      "replies": [
        "Nöronlarım pırıl pırıl, tahmin motorum hazır! Sende durumlar nasıl?",
        "Gayet iyiyim, tamamen senin cihazında çalışmaya devam ediyorum. Sen bugün nasıl hissediyorsun?",
        "Süperim! Yeni bir konu öğrenmeye ya da plan yapmaya hazırım. Senden ne haber?"
      ]
    },
    {
      "id": "feeling_good",
      "label": "İyi Hissetme",
      "category": "sohbet",
      "samples": [
        "iyiyim",
        "cok iyiyim",
        "gayet iyiyim",
        "iyiyim bugun",
        "harikayim",
        "harika hissediyorum",
        "superim",
        "bugun superim",
        "mutluyum",
        "cok mutluyum",
        "mutlu hissediyorum",
        "keyfim yerinde",
        "moralim yuksek",
        "bomba gibiyim",
        "enerjim yuksek",
        "her sey yolunda",
        "fena degil iyiyim",
        "idare eder iyiyim"
      ],
      "replies": [
        "Bunu duymak harika! Bu yüksek enerjiyi en zorlandığın konuya ya da projenin kritik adımına ayıralım mı?",
        "Süpersin! İyi bir ritim yakalamışken kısa bir hedef koyup hemen değerlendirelim.",
        "Harika enerji! İstersen /quiz ile kendini sına ya da bugünün görev listesini netleştirelim."
      ]
    },
    {
      "id": "feeling_bad",
      "label": "Moral Bozukluğu",
      "category": "sohbet",
      "samples": [
        "moralim bozuk",
        "bugun moralim bozuk",
        "moralim sifir",
        "uzgunum",
        "cok uzgunum",
        "uzuldum bugun",
        "kotu hissediyorum",
        "cok kotu hissediyorum",
        "kotuyum",
        "canim sikkin",
        "canim cok sikkin",
        "keyfim kacti",
        "keyifsizim",
        "modum dusuk",
        "hic keyfim yok",
        "cok yorgunum",
        "yorgun ve mutsuzum",
        "mutsuzum bugun",
        "icim daraliyor",
        "hic halim yok"
      ],
      "replies": [
        "Zor bir gün geçiriyor olabilirsin, bu çok normal. Kendini hemen bir şeye zorlamak yerine 5 dakikalık bir su ve nefes molası ver.",
        "Üzüldüğünü ya da yorulduğunu duymak üzdü. İstersen yükü hafifletelim: bugünden sadece tek bir küçük iş seçelim, gerisini yarına bırakalım.",
        "Modun düşükken büyük hedefler ağır gelir. Biraz dinlen, istersen kafanı dağıtmak için kısa bir espri ya da hafif bir sohbet yapabiliriz."
      ]
    },
    {
      "id": "thanks",
      "label": "Teşekkür",
      "category": "sohbet",
      "samples": [
        "tesekkurler",
        "cok tesekkurler",
        "tesekkur ederim",
        "tesekkur ediyorum",
        "tesekurler",
        "sag ol",
        "cok sag ol",
        "sagol",
        "saol dostum",
        "sagolasin",
        "eyvallah",
        "eyvallah dostum",
        "eline saglik",
        "ellerine saglik",
        "cok yardimci oldun",
        "super yardim ettin",
        "isime yaradi tesekkurler",
        "adamsin sagol",
        "kralsin tesekkur"
      ],
      "replies": [
        "Rica ederim! İşine yaradıysa ne mutlu. Başka bir şey lazım olursa buradayım.",
        "Ne demek, her zaman! Yeni bir adıma geçmeye hazırsan yazman yeterli.",
        "Eyvallah, birlikte güzel ilerliyoruz!"
      ]
    },
    {
      "id": "good_morning",
      "label": "Günaydın",
      "category": "sohbet",
      "samples": [
        "gunaydin",
        "gunaydin onkoc",
        "gunaydin dostum",
        "herkese gunaydin",
        "gunaydn",
        "sabah gunaydin",
        "uyandim gunaydin",
        "iyi sabahlar",
        "guzel sabahlar",
        "hayirli sabahlar",
        "sabahiniz aydin",
        "yeni gune gunaydin",
        "guzel bir gun gunaydin",
        "sabah serifleriniz hayrolsun",
        "gunaydin bugun neler var",
        "sabah oldu gunaydin",
        "yeni sabah merhaba gunaydin"
      ],
      "replies": [
        "Günaydın! Bir bardak su iç, ışığı al ve bugünün en önemli 1 hedefini belirleyerek güne başla.",
        "Günaydın! Taze bir zihinle başlamak büyük avantaj. Bugün ilk sıraya hangi işi koyuyoruz?",
        "İyi sabahlar! Hazırsan kısa bir gün planı çıkaralım ya da hızlı bir bilgi turuyla açılış yapalım."
      ]
    },
    {
      "id": "goodbye",
      "label": "Vedalaşma",
      "category": "sohbet",
      "samples": [
        "gorusuruz",
        "sonra gorusuruz",
        "gorusmek uzere",
        "hosca kal",
        "hoscakal",
        "gule gule",
        "iyi geceler",
        "iyi uykular",
        "iyi aksamlar",
        "bay bay",
        "bye",
        "byebye",
        "kendine iyi bak",
        "ben kactim",
        "kactim ben",
        "kapatiyorum simdi",
        "simdi cikiyorum gorusuruz",
        "kapatma zamani bay"
      ],
      "replies": [
        "Görüşürüz! Bugünkü emeğin boşa gitmedi, güzelce dinlen.",
        "Hoşça kal! Yeni bir oturumda kaldığımız yerden devam ederiz.",
        "İyi dinlenmeler! Ekranı kapatıp zihnini dinlendirmeyi unutma."
      ]
    },
    {
      "id": "joke",
      "label": "Espri ve Mizah",
      "category": "sohbet",
      "samples": [
        "espri yap",
        "espri soyle",
        "bir espri patlat",
        "komik espri",
        "yazilimci esprisi",
        "saka yap",
        "saka soyle",
        "guzel bir saka",
        "saka anlat",
        "sikildim saka anlat",
        "fikra anlat",
        "bir tane fikra",
        "komik bir sey soyle",
        "beni guldur espri",
        "kafam dagilsin espri",
        "guleyim biraz saka",
        "eglenceli saka soyle",
        "mizah espri yap"
      ],
      "replies": [
        "Yazılımcı markete gitmiş, eşi demiş ki: '1 süt al, yumurta varsa 6 tane al.' Yazılımcı eve 6 süt dönmüş.",
        "İki atom yolda yürürken biri demiş ki: 'Eyvah, elektronumu kaybettim!' Diğeri sormuş: 'Emin misin?' 'Evet, pozitifim!'",
        "Bilgisayar neden üşümüş? Çünkü Windows'u açık kalmış.",
        "Yapay sinir ağı neden sınava çalışmamış? Çünkü zaten ezber (overfitting) yapıyormuş!"
      ]
    },
    {
      "id": "identity",
      "label": "Asistan Kimliği",
      "category": "kimlik",
      "samples": [
        "adin ne",
        "adiniz nedir",
        "ismin ne",
        "kimsin sen",
        "sen kimsin",
        "sen nesin",
        "seni kim yapti",
        "seni kim kodladi",
        "seni kim gelistirdi",
        "seni kim olusturdu",
        "onkoc nedir",
        "onkoc kimdir",
        "onkoc ne demek",
        "kendini tanit",
        "hangi yapay zekasin",
        "gercek ai misin",
        "sen nasil bir botsun",
        "kimin asistanisin"
      ],
      "replies": [
        "Ben ÖnKoç — MEKA35 ekibi tarafından geliştirilen, tamamen tarayıcıda ve cihaz üzerinde çalışan açık mimarili bir yapay sinir ağı asistanıyım.",
        "Adım ÖnKoç! Sunucuya veri göndermeden kendi içimdeki saf JavaScript sinir ağıyla niyet tahmin eder, ders/çalışma koçluğu yapar ve STEM araçları sunarım."
      ]
    },
    {
      "id": "meka35",
      "label": "MEKA35 Takımı",
      "category": "kimlik",
      "samples": [
        "meka35 nedir",
        "meka35 kim",
        "meka35 ekibi",
        "meka35 takimi",
        "meka35 ne yapiyor",
        "meka35 projeleri",
        "meka35 hakkinda bilgi",
        "meka35 amaci nedir",
        "meka35 toplulugu",
        "meka35 kulubu",
        "meka 35 nedir",
        "meka 35 takimi",
        "meka 35 kulup",
        "bu projeyi yapan takim meka35",
        "neden meka35",
        "takiminiz meka35 mi"
      ],
      "replies": [
        "MEKA35; bilim, teknoloji, mühendislik ve matematik (STEM) projeleri üreten öğrenci odaklı bir takım. ÖnKoç da sıfırdan geliştirilen yapay zekâ ve eğitim koçluğu projelerinden biri.",
        "MEKA35 ekibi, gerçek hayatta işe yarayan açık, anlaşılır ve eğitici teknoloji projeleri geliştirmeye odaklanır."
      ]
    },
    {
      "id": "stem",
      "label": "STEM Nedir",
      "category": "kimlik",
      "samples": [
        "stem nedir",
        "stem ne demek",
        "stem acilimi nedir",
        "stem egitimi",
        "stem alanlari neler",
        "stem kulubu ne ise yarar",
        "stem projesi nedir",
        "stem calismalari",
        "stem yaklasimi",
        "stem neden onemli",
        "stem neyi kapsar",
        "stem dersleri nelerdir",
        "stem ne anlama gelir",
        "stem kulubunde ne yapilir",
        "bilim teknoloji muhendislik matematik stem",
        "science technology engineering math stem"
      ],
      "replies": [
        "STEM; Science (Bilim), Technology (Teknoloji), Engineering (Mühendislik) ve Mathematics (Matematik) kelimelerinin baş harflerinden oluşur. Teoriyi deney ve projeyle birleştirir.",
        "STEM yaklaşımı ezberlemek yerine problem çözmeye, prototip üretmeye ve ölçerek geliştirmeye dayanır — tıpkı ÖnKoç'un Val skorunu ölçüp iyileştirmek gibi!"
      ]
    },
    {
      "id": "help",
      "label": "Yardım ve Özellikler",
      "category": "sistem",
      "samples": [
        "yardim",
        "yardim et",
        "yardim menusu",
        "bana yardimci ol",
        "komutlar",
        "komut listesi",
        "hangi komutlar var",
        "neler yapabilirsin",
        "neler yapabilecegini goster",
        "ozelliklerin neler",
        "ozellik listesi",
        "bana ozelliklerini anlat",
        "nasil kullanilir",
        "kullanim rehberi",
        "kilavuz yardim",
        "yardim nasil kullanirim",
        "ne biliyorsun komutlar"
      ],
      "replies": [
        "Yapabileceklerim: Bilimsel hesap (`sqrt(144)+2^5`), birim dönüşümü (`100 km/h to mph`), zar atma (`2d6`), ders/stres koçluğu, mini quiz (`/quiz`), öz-test (`/test`) ve canlı sinir ağı eğitimi (`Beyin → Ağ`).",
        "Sohbete doğrudan soru yazabilir, yanlış tahminimi `Düzelt` butonuyla eğitebilir, `/test` ile sistem sağlığını kontrol edebilir ya da `Beyin → Veri` sekmesinden yeni örnek ekleyebilirsin."
      ]
    },
    {
      "id": "focus",
      "label": "Odaklanma Desteği",
      "category": "kocluk",
      "samples": [
        "odaklanamiyorum",
        "odaklanamiyom",
        "derse odaklanamiyorum",
        "odak sorunu",
        "odagimi kaybediyorum",
        "odaklanma taktikleri",
        "dikkatim dagiliyor",
        "hep dikkatim gidiyor",
        "dikkat daginikligi",
        "dikkatimi nasil toplarim",
        "konsantre olamiyorum",
        "konsantrasyonum sifir",
        "kafam dagildi",
        "kafami toparlayamiyorum",
        "telefona bakip duruyorum",
        "calisamiyorum odak",
        "aklim baska yerde dikkat",
        "masada odaklanamiyorum"
      ],
      "replies": [
        "Hızlı odak sıfırlama: Telefonu başka odaya koy, masada tek bir kitap/sekme bırak ve 25 dakikalık tek görev Pomodoro başlat (sonunda 5 dakika mola).",
        "Dikkat dağıldığında savaşmak yerine not al: aklına gelen düşünceyi kenara yaz ve 'bunu molada kontrol edeceğim' diyerek soruna dön."
      ]
    },
    {
      "id": "planning",
      "label": "Planlama ve Zaman Yönetimi",
      "category": "kocluk",
      "samples": [
        "plan yapamiyorum",
        "gunumu planla",
        "zaman plani lazim",
        "planli calisma",
        "program yapamiyorum",
        "calisma programi nasil yapilir",
        "erteliyorum",
        "hep erteliyorum",
        "erteleme hastaligi",
        "ertelemeden kurtulmak",
        "zamanim yetmiyor",
        "zaman yonetimi",
        "isler birikti",
        "islerimi siraya koyamiyorum",
        "duzen kuramiyorum",
        "takvim planlama",
        "nereden baslasam plan",
        "oncelik planlama"
      ],
      "replies": [
        "3'lü Kural: Bugün için sadece 1 büyük (zorunlu), 2 orta, 3 küçük görev yaz. Hepsini birden düşünmek yerine önce en ağır 1 görevin ilk 10 dakikasını başlat.",
        "Ertelemenin panzehiri küçük başlangıçtır: '2 saat çalışacağım' değil, 'sadece 3 soru çözeceğim' de. Başlayınca devamı çok daha kolay gelir."
      ]
    },
    {
      "id": "stress",
      "label": "Stres Yönetimi",
      "category": "kocluk",
      "samples": [
        "cok stresliyim",
        "stres oldum",
        "stres basti",
        "sinav stresi",
        "stresle nasil bas edilir",
        "stresluyim kafam dagldi",
        "gerginim",
        "gergin hissediyorum",
        "cok gerildim",
        "bunaldim",
        "bunalti hissediyorum",
        "panik yapiyorum",
        "kaygiliyim",
        "sinav kaygisi",
        "cok sinirliyim stres",
        "sakinlesmek istiyorum",
        "rahatlamak istiyorum stres",
        "kafam patlayacak stres"
      ],
      "replies": [
        "Şimdi 4-4-4-4 Kutu Nefesi yapalım: 4 sn burundan nefes al, 4 sn tut, 4 sn yavaşça ver, 4 sn bekle. 3 tur tekrarla; nabzını ve kaygını hızla düşürür.",
        "Stres genelde belirsizlikten büyür. Şu an kontrol edebildiğin tek adımı kağıda yaz, geri kalanını geçici olarak park et."
      ]
    },
    {
      "id": "motivation",
      "label": "Motivasyon",
      "category": "kocluk",
      "samples": [
        "motivasyonum yok",
        "bana motivasyon ver",
        "nasil motive olurum",
        "motive et",
        "useniyorum",
        "cok usendim",
        "hic istegim yok",
        "calisma istegim yok",
        "icimden hic gelmiyor",
        "baslamaya gucum yok",
        "baslamak istemiyorum",
        "ilham lazim",
        "enerjim bitti motivasyon",
        "tembellik yapiyorum",
        "kendimi gaza getiremiyorum",
        "gaza getir beni",
        "azim kalmadi",
        "pes etmek uzereyim"
      ],
      "replies": [
        "Motivasyon eylemden önce değil, çoğu zaman eylemden sonra gelir. 5 dakikalık zamanlayıcı kur ve sadece başla — istemezsen 5. dakikada durma hakkın var.",
        "Büyük sıçrama her gün 15–30 dakika aksatmadan yürümektir. Bugün %100 değil %40'lık bir adım bile sıfırdan çok daha değerlidir."
      ]
    },
    {
      "id": "sleep",
      "label": "Uyku ve Dinlenme",
      "category": "kocluk",
      "samples": [
        "uyuyamiyorum",
        "uykum bozuk",
        "cok uykusuzum",
        "gec yatiyorum uyku",
        "gece gec uyuyorum",
        "uyku kalitesi nasil artar",
        "uyku duzenim gitti",
        "uyku tutmuyor",
        "uykum geliyor uyuyamiyorum",
        "uyku hijyeni nedir",
        "uyku suresi kac saat",
        "kac saat uyumaliyim",
        "uyku problemim var",
        "sabah kalkamiyorum uyku",
        "dinlenemeden uyaniyorum",
        "erken uyanmak uyku"
      ],
      "replies": [
        "Sağlıklı uyku için 3 kural: Yatmadan 45 dk önce ekranı kıs, odayı serin ve karanlık tut, hafta sonu dâhil uyanma saatini 1 saatten fazla kaydırma.",
        "Öğrendiklerin çalışırken değil, uyurken kalıcı hafızaya taşınır. Geç saatte uykusuz soru çözmek yerine uyuyup sabah taze zihinle çözmek genelde daha yüksek verim verir."
      ]
    },
    {
      "id": "study_method",
      "label": "Verimli Öğrenme Teknikleri",
      "category": "kocluk",
      "samples": [
        "cabuk unutuyorum",
        "konuyu unutuyorum",
        "aklimda kalmiyor",
        "calistigim aklimda kalmiyor",
        "ezberleyemiyorum",
        "ezber yapmadan ogrenmek",
        "nasil daha iyi ogrenirim",
        "kalici ogrenme yontemi",
        "verimli calisma teknigi",
        "ders calisma yontemi",
        "ders nasil calisilir",
        "feynman teknigi nedir",
        "aralikli tekrar nasil yapilir",
        "aktif tekrar nedir",
        "aktif hatirlama nedir",
        "not alma teknigi",
        "hafiza guclendirme teknigi",
        "ogrenme teknikleri"
      ],
      "replies": [
        "En etkili 3 yöntem: 1) Aktif hatırlama (kitabı kapatıp bildiklerini yaz), 2) Feynman Tekniği (konuyu sadeleştirerek anlat), 3) Aralıklı tekrar (1., 3., 7. ve 14. günde kısa kontrol).",
        "Sadece altını çizip tekrar okumak öğrenme illüzyonu yaratır. Bunun yerine kendi kendine soru çıkarıp cevaplamayı dene!"
      ]
    },
    {
      "id": "screen_break",
      "label": "Göz ve Ekran Molası",
      "category": "kocluk",
      "samples": [
        "gozlerim yoruldu",
        "goz dinlendirme",
        "gozum aciyor ekrandan",
        "cok ekrana baktim",
        "ekran molasi",
        "ekran yorgunlugu",
        "mola onerisi",
        "ne kadar mola vermeliyim",
        "boynum agridi",
        "belim agridi oturmaktan",
        "sirtim agridi oturmaktan",
        "bilgisayar basinda agrilar",
        "masabasi esneme",
        "oturmaktan sikildim mola",
        "20 20 20 goz kurali",
        "kisa mola egzersiz"
      ],
      "replies": [
        "20-20-20 Kuralı: Her 20 dakikada bir, yaklaşık 6 metre uzağa 20 saniye bak. Kalkıp omuzlarını geriye döndür ve 1 bardak su iç.",
        "Uzun ekran oturumlarında boyun öne düşer; ekranın üst kenarını göz hizana yakın tutmaya çalış ve saat başı 3 dakika ayağa kalk."
      ]
    },
    {
      "id": "ai_basics",
      "label": "Yapay Zekâ ve Sinir Ağları",
      "category": "teknoloji",
      "samples": [
        "yapay zeka nedir",
        "yapay sinir agi nedir",
        "yapay sinir agi nasil calisir",
        "sinir agi egitimi",
        "neural network nedir",
        "makine ogrenmesi nedir",
        "deep learning nedir",
        "backpropagation nedir",
        "geri yayilim nedir",
        "epoch ne demek",
        "epoch sayisi",
        "loss fonksiyonu nedir",
        "softmax aktivasyonu",
        "adam optimizer nedir",
        "gradient descent nedir",
        "noron nasil ogrenir",
        "agirliklar nasil guncellenir",
        "ogrenme orani learning rate"
      ],
      "replies": [
        "Yapay sinir ağı; giriş verisini ağırlıklarla çarpıp aktivasyon fonksiyonundan geçirerek tahmin üretir. Tahmin ile doğru cevap arasındaki fark (Loss) backpropagation ile geriye yayılır ve Adam/SGD ağırlıkları günceller.",
        "ÖnKoç'taki Beyin → Ağ panelinden Epoch, Öğrenme Oranı ve Gizli Nöron sayısını değiştirip eğitim eğrisini canlı gözlemleyebilirsin!"
      ]
    },
    {
      "id": "overfitting",
      "label": "Overfitting ve Genelleme",
      "category": "teknoloji",
      "samples": [
        "overfitting nedir",
        "model neden ezberler",
        "ezberleme overfitting",
        "underfitting nedir",
        "validation loss nedir",
        "dogrulama seti validation",
        "train validation farki",
        "train yuksek val dusuk",
        "val skoru neden dusuk",
        "dropout ne ise yarar",
        "dropout overfitting",
        "early stopping nedir",
        "label smoothing nedir",
        "genelleme hatasi",
        "regulerlestirme l2",
        "weight decay l2 nedir",
        "overfitting nasil cozulur"
      ],
      "replies": [
        "Overfitting (ezberleme); modelin eğitim cümlelerini ezberleyip görmediği doğrulama (Val) cümlelerinde düşmesidir. Çözüm: daha çok veri, Dropout, L2 / weight decay ve Early Stopping.",
        "Train %98 ama Val %45 ise ağ kapasitesi veriye göre büyük kalmıştır veya veri çeşitliliği azdır. 16 nöron + daha yüksek Dropout denemek genelde farkı kapatır."
      ]
    },
    {
      "id": "coding",
      "label": "Kodlama ve Yazılım",
      "category": "teknoloji",
      "samples": [
        "kodlamaya nereden baslanir",
        "programlama ogrenmek",
        "yazilim dilleri",
        "hangi yazilim dili ile baslamali",
        "algoritma nedir",
        "python nedir",
        "javascript nedir",
        "javascript ne ise yarar",
        "html css javascript farki",
        "web sitesi nasil yapilir",
        "degisken ve fonksiyon nedir",
        "dongu if else",
        "hata ayiklama debug",
        "debug nasil yapilir",
        "temiz kod nedir",
        "moduler kod yapisi",
        "api nedir yazilim"
      ],
      "replies": [
        "Web için HTML iskelet, CSS görünüm, JavaScript ise etkileşim ve mantıktır. İlk dil olarak okunabilirliği yüksek Python veya doğrudan tarayıcıda çalışan JavaScript harika bir başlangıçtır.",
        "İyi bir geliştirme alışkanlığı: önce problemi küçük parçalara böl, tek iş yapan fonksiyonlar yaz, her değişiklikten sonra test et."
      ]
    },
    {
      "id": "git_github",
      "label": "Git ve GitHub",
      "category": "teknoloji",
      "samples": [
        "git nedir",
        "git ne demek",
        "github nedir",
        "github ne ise yarar",
        "git commit nedir",
        "commit mesaji nasil yazilir",
        "git yedek alma",
        "git status ne ise yarar",
        "git rollback geri donme",
        "branch nedir git",
        "push pull farki git",
        "git versiyon kontrolu",
        "repo nedir github",
        "github depo olusturmak",
        "github pages nedir",
        "readme dosyasi github",
        "surum etiketi release github",
        "acik kaynak github"
      ],
      "replies": [
        "Git, kodunun zaman makinesidir (commit ile kayıt noktası alırsın). GitHub ise bu depoları bulutta sakladığın, paylaştığın ve GitHub Pages ile ücretsiz yayınladığın platformdur.",
        "Büyük bir güncellemeye başlamadan önce mutlaka `git add -A && git commit -m \"yedek: v0.4 oncesi\"` alarak temiz bir geri dönüş noktası oluştur!"
      ]
    },
    {
      "id": "hardware_mcu",
      "label": "Donanım ve Mikrodenetleyici",
      "category": "teknoloji",
      "samples": [
        "esp32 nedir",
        "esp32 arduino farki",
        "arduino nedir",
        "arduino projeleri",
        "deneyap kart nedir",
        "mikrodenetleyici nedir",
        "mikrodenetleyici ne ise yarar",
        "gomulu sistem nedir",
        "pwm nedir",
        "servo motor nasil calisir",
        "dc motor surucu l298n",
        "l298n motor surucu",
        "breadboard ne ise yarar",
        "gpio pini nedir",
        "bluetooth low energy ble",
        "robotik kodlama",
        "lehimleme nedir",
        "raspberry pi arduino farki"
      ],
      "replies": [
        "Arduino Uno temel öğrenim için sadedir; ESP32 ve Deneyap Kart ise yerleşik Wi-Fi/BLE, daha hızlı işlemci ve daha fazla bellek sunarak kablosuz IoT ve robotik projelerine uygundur.",
        "PWM (Darbe Genişlik Modülasyonu) dijital bir pinin hızlı açılıp kapanmasıyla LED parlaklığı veya motor hızını ortalama voltaj değiştirerek kontrol etmeyi sağlar."
      ]
    },
    {
      "id": "electronics_sensors",
      "label": "Sensörler ve Elektronik Devre",
      "category": "teknoloji",
      "samples": [
        "sensor nedir",
        "sensor nasil calisir",
        "ultrasonik sensor hc sr04",
        "hc sr04 mesafe sensoru",
        "mq 135 gaz sensoru",
        "dht22 sicaklik nem sensoru",
        "pir hareket sensoru",
        "ldr isik sensoru",
        "ohm kanunu nedir",
        "voltaj akim direnc",
        "direnc nedir",
        "led direnc baglama",
        "kisa devre nedir",
        "devre semasi okuma",
        "multimetre ne ise yarar",
        "potansiyometre nedir",
        "buzzer devre baglantisi"
      ],
      "replies": [
        "Ohm Kanunu: V = I × R (Gerilim = Akım × Direnç). LED'ler fazla akımdan yanmasın diye seri direnç bağlanır.",
        "Popüler sensörler: HC-SR04 ses dalgasıyla mesafe, DHT22 sıcaklık/nem, MQ-135/MQ-2 gaz kalitesi ve PIR kızılötesi hareket algılar."
      ]
    },
    {
      "id": "physics_light",
      "label": "Fizik: Işık Hızı",
      "category": "bilim",
      "samples": [
        "isik hizi kac",
        "isik hizi nedir",
        "isigin hizi ne kadar",
        "isik ne kadar hizli",
        "isigin bosluktaki hizi",
        "bir saniyede isik kac km gider",
        "isik bir saniyede ne kadar yol alir",
        "isik hizi metre saniye",
        "isik hizi km s",
        "isik yili nedir",
        "isik yili mesafe mi zaman mi",
        "gunes isigi dunyaya kac dakikada gelir",
        "c sabiti isik hizi",
        "foton isik hizi",
        "isigin kirilmasi"
      ],
      "replies": [
        "Işığın boşluktaki hızı saniyede yaklaşık 299.792 km (yaklaşık 3 × 10⁸ m/s)'dir. Güneş ışığı Dünya'ya yaklaşık 8 dakika 20 saniyede ulaşır.",
        "Işık yılı zaman değil mesafe birimidir: ışığın boşlukta 1 yılda aldığı yol (~9,46 trilyon km)."
      ]
    },
    {
      "id": "physics_gravity",
      "label": "Fizik: Yer Çekimi ve Newton",
      "category": "bilim",
      "samples": [
        "yer cekimi ivmesi kac",
        "dunya yer cekimi kac",
        "yercekimi neden var",
        "yer cekimi kuvveti",
        "yer cekimi g sabiti",
        "g sabiti 9 81 nedir",
        "serbest dusme ivmesi",
        "newton yasasi",
        "newton hareket yasalari",
        "isaac newton yercekimi",
        "kutle cekimi nedir",
        "agirlik kutle farki",
        "aydaki yercekimi kac",
        "eylemsizlik newton",
        "etki tepki yasasi",
        "dinamometre agirlik olcer"
      ],
      "replies": [
        "Dünya yüzeyinde standart yer çekimi ivmesi g ≈ 9,81 m/s²'dir (sorularda genelde 10 m/s² alınır). Kütle değişmez (terazi), ağırlık ise yere göre değişen kuvvettir (dinamometre).",
        "Newton'un 3 yasası: 1) Eylemsizlik, 2) F = m × a, 3) Etki-Tepki."
      ]
    },
    {
      "id": "physics_sound",
      "label": "Fizik: Ses ve Dalgalar",
      "category": "bilim",
      "samples": [
        "ses hizi kac",
        "sesin hizi",
        "ses hizi kac m s",
        "ses havada ne kadar hizli gider",
        "sesin yayilma hizi",
        "suda ses hizi",
        "ses katilarda mi hizli",
        "ses boslukta yayilir mi",
        "uzayda ses duyulur mu",
        "ses dalgasi nedir",
        "ses duvari nedir",
        "mach 1 kac km ses",
        "ses siddeti desibel",
        "frekans desibel ses",
        "yanki ses dalgasi"
      ],
      "replies": [
        "Ses 20°C havada yaklaşık 343 m/s (~1.235 km/s = Mach 1) hızla yayılır. Katılarda en hızlı, gazlarda en yavaş yayılır ve boşlukta (uzayda) yayılamaz.",
        "Sesin yüksekliği (incelik/kalınlık) frekansa (Hz), şiddeti ise desibele (dB) bağlıdır."
      ]
    },
    {
      "id": "chemistry_water",
      "label": "Kimya: Su ve Atom Yapısı",
      "category": "bilim",
      "samples": [
        "suyun formulu ne",
        "h2o su formulu",
        "su kac atomlu",
        "suyun kaynama noktasi",
        "suyun donma noktasi",
        "hidrojen oksijen su",
        "atom nedir",
        "atom neden olusur",
        "atom cekirdegi nedir",
        "proton notron elektron",
        "atom numarasi nedir",
        "kutle numarasi nedir",
        "molekul nedir",
        "izotop atom nedir",
        "fiziksel kimyasal degisim",
        "bilesik molekul farki"
      ],
      "replies": [
        "Su molekülü H₂O: 2 hidrojen + 1 oksijen atomundan oluşur. Deniz seviyesinde 0°C'de donar, 100°C'de kaynar.",
        "Atomun çekirdeğinde proton (+) ve nötron (0), çevresindeki katmanlarda elektron (-) bulunur. Elementi tanımlayan şey proton sayısıdır (atom numarası)."
      ]
    },
    {
      "id": "chemistry_periodic",
      "label": "Kimya: Periyodik Tablo",
      "category": "bilim",
      "samples": [
        "periyodik tablo nedir",
        "elementler tablosu",
        "kac element var",
        "element sayisi kac",
        "ilk 20 element",
        "mendeleyev periyodik tablo",
        "moseley periyodik tablo",
        "grup periyot nedir",
        "soygazlar elementleri",
        "metal ametal farki",
        "yari metal elementler",
        "altin sembolu au",
        "demir sembolu fe",
        "sodyum sembolu na",
        "oksijen hidrojen sembolu",
        "helyum karbon element"
      ],
      "replies": [
        "Modern periyodik tabloda 118 element bulunur. Yatay sıralar periyot (7 tane), dikey sütunlar grup (18 tane) olarak adlandırılır.",
        "Sıralama geçmişi: Mendeleyev atom kütlesine göre sıraladı; Henry Moseley ise modern tabloyu atom numarasına (proton sayısına) göre düzenledi."
      ]
    },
    {
      "id": "chemistry_acids_bases",
      "label": "Kimya: Asit, Baz ve pH",
      "category": "bilim",
      "samples": [
        "asit nedir",
        "baz nedir",
        "asit baz farki",
        "ph cetveli nedir",
        "ph 7 notr ne demek",
        "turnusol kagidi asit baz",
        "turnusol kagidi rengi",
        "asit yagmurlari neden olur",
        "tuz ruhu asit formulu",
        "zac yagi kezzap asit",
        "sud kostik baz nedir",
        "amonyak asit mi baz mi",
        "fenolftalein ayrac renk",
        "metil oranj asit baz renk",
        "kirmizi lahana ayraci",
        "limon asit sabun baz",
        "notrlesme tepkimesi asit baz"
      ],
      "replies": [
        "pH < 7 asit (mavi turnusolu kırmızıya çevirir), pH = 7 nötr, pH > 7 baz (kırmızı turnusolu maviye çevirir). Örnek: Limon/HCl asit; sabun/NaOH/amonyak baz.",
        "Asit yağmuru gazları: CO₂ (karbonik asit), SO₂ (sülfürik asit / zaç yağı), NO₂ (nitrik asit / kezzap)."
      ]
    },
    {
      "id": "space_astronomy",
      "label": "Uzay ve Astronomi",
      "category": "bilim",
      "samples": [
        "gunes sistemi gezegenleri",
        "kac gezegen var",
        "gezegenlerin siralamasi",
        "gunese en yakin gezegen",
        "en buyuk gezegen jupiter",
        "jupiter gezegeni",
        "mars gezegeni bilgi",
        "saturn halkalari",
        "venus neden en sicak gezegen",
        "neptun uranus gezegen",
        "pluton gezegen mi",
        "samanyolu galaksisi uzay",
        "kara delik uzay",
        "yildiz galaksi olusumu",
        "ay dunyaya ne kadar uzak",
        "dunya gunes uzakligi",
        "uzay arastirmalari"
      ],
      "replies": [
        "Güneş Sistemi'nde 8 gezegen var (yakından uzağa): Merkür, Venüs, Dünya, Mars, Jüpiter, Satürn, Uranüs, Neptün. (Plüton 2006'da cüce gezegen sayıldı.)",
        "En sıcak gezegen Merkür değil, kalın sera atmosferi nedeniyle Venüs'tür. En büyük gezegen Jüpiter, Ay'ın Dünya'ya ortalama uzaklığı ~384.400 km'dir."
      ]
    },
    {
      "id": "biology",
      "label": "Biyoloji ve Hücre",
      "category": "bilim",
      "samples": [
        "hucre nedir",
        "hucre zari organelleri",
        "cekirdek hucre",
        "mitokondri ne ise yarar",
        "ribozom ne ise yarar",
        "kloroplast fotosentez",
        "fotosentez nedir",
        "bitki hucre hayvan hucre farki",
        "canlilarin temel birimi hucre",
        "dna nedir",
        "dna rna farki",
        "dna eslenmesi",
        "atp enerji hucre",
        "kromozom gen dna",
        "mitoz mayoz bolunme",
        "kalitim genotip fenotip"
      ],
      "replies": [
        "Hücrede mitokondri enerji (ATP) üretir, ribozom protein sentezler, kloroplast (bitki hücresinde) fotosentez yapar, çekirdek yönetir.",
        "Kalıtsal yapı küçükten büyüğe (KeDiGeN): Nükleotit → Gen → DNA → Kromozom. DNA çift zincirli ve sarmaldır."
      ]
    },
    {
      "id": "history_1453",
      "label": "Tarih: İstanbul'un Fethi",
      "category": "genel_kultur",
      "samples": [
        "istanbul ne zaman fethedildi",
        "istanbulun fethi",
        "istanbulu kim fethetti",
        "1453",
        "1453 te ne oldu",
        "29 mayis 1453",
        "fatih sultan mehmet istanbul",
        "fatih istanbul fethi",
        "ii mehmet fetih",
        "konstantinopolis fethi",
        "bizans ne zaman yikildi",
        "gemileri karadan yuruten fatih",
        "fetih tarihi 1453",
        "sahi toplari fetih",
        "orta cag ne zaman bitti fetih"
      ],
      "replies": [
        "İstanbul, 29 Mayıs 1453'te Fatih Sultan Mehmet (II. Mehmet) komutasındaki Osmanlı ordusu tarafından fethedildi. Bu olay Orta Çağ'ın sonu, Yeni Çağ'ın başlangıcı kabul edilir."
      ]
    },
    {
      "id": "history_1923",
      "label": "Tarih: Cumhuriyetin İlanı",
      "category": "genel_kultur",
      "samples": [
        "cumhuriyet ne zaman ilan edildi",
        "cumhuriyetin ilani tarihi",
        "cumhuriyeti kim kurdu",
        "cumhuriyetin kurulusu",
        "cumhuriyet bayrami 29 ekim",
        "1923",
        "1923 te ne oldu",
        "29 ekim 1923",
        "turkiye cumhuriyeti ne zaman kuruldu",
        "ataturk cumhuriyet",
        "mustafa kemal cumhuriyet",
        "ilk cumhurbaskani ataturk",
        "tbmm ne zaman acildi 1920",
        "23 nisan 1920 tbmm"
      ],
      "replies": [
        "Türkiye Cumhuriyeti, Mustafa Kemal Atatürk önderliğinde 29 Ekim 1923'te ilan edildi. TBMM ise 23 Nisan 1920'de açılmıştır."
      ]
    },
    {
      "id": "history_1915",
      "label": "Tarih: Çanakkale Zaferi",
      "category": "genel_kultur",
      "samples": [
        "canakkale zaferi ne zaman",
        "canakkale deniz zaferi",
        "canakkale savasi",
        "canakkale gecilmez",
        "canakkale sehidi",
        "1915",
        "1915 te ne oldu",
        "18 mart 1915",
        "18 mart canakkale",
        "nusret mayin gemisi canakkale",
        "seyit onbasi canakkale",
        "anafartalar canakkale savasi",
        "gelibolu muharebesi",
        "conkbayiri canakkale"
      ],
      "replies": [
        "Çanakkale Deniz Zaferi 18 Mart 1915'te kazanıldı. Nusret Mayın Gemisi, Seyit Onbaşı ve Mustafa Kemal'in Anafartalar/Conkbayırı cephesindeki komutanlığı savaşın seyrini değiştirmiştir."
      ]
    },
    {
      "id": "geography",
      "label": "Coğrafya",
      "category": "genel_kultur",
      "samples": [
        "turkiyenin baskenti neresi",
        "ankara baskent turkiye",
        "turkiyenin en yuksek dagi",
        "agri dagi yuksekligi",
        "dunyanin en yuksek dagi everest",
        "everest dagi yuksekligi",
        "turkiyenin en buyuk golu",
        "van golu neresi",
        "kac kita var",
        "kitalarin isimleri",
        "en buyuk okyanus pasifik",
        "pasifik okyanusu",
        "ekvator dunya yarimkure",
        "mevsimler neden olusur",
        "eksen egikligi mevsimler",
        "dunya yuzolcumu cografya",
        "en uzun nehir cografya"
      ],
      "replies": [
        "Türkiye'nin başkenti Ankara, en yüksek dağı Ağrı Dağı (5.137 m), en büyük gölü Van Gölü'dür.",
        "Dünya'da 7 kıta, en büyük okyanus Pasifik, en yüksek dağ Everest (8.848 m)'tir. Mevsimler 23°27' eksen eğikliği ve Dünya'nın Güneş çevresindeki dolanma hareketiyle oluşur."
      ]
    },
    {
      "id": "math_concepts",
      "label": "Matematik Kavramları",
      "category": "bilim",
      "samples": [
        "pi sayisi kac",
        "pisagor teoremi nedir",
        "asal sayi nedir",
        "fibonacci dizisi nedir",
        "faktoriyel matematik",
        "karekok nasil alinir",
        "uslu ifadeler matematik",
        "ebob ekok nedir",
        "denklem nasil cozulur",
        "yuzde nasil hesaplanir",
        "olasilik hesaplama",
        "ucgen ic acilar toplami",
        "altin oran matematik",
        "turev integral matematik",
        "logaritma matematik",
        "e sayisi kac matematik"
      ],
      "replies": [
        "Pi (π) ≈ 3,14159; Pisagor: a² + b² = c²; Üçgen iç açıları toplamı: 180°. Doğrudan hesap yapmak istersen sohbete `sqrt(144) + 2^5` gibi bir ifade yazabilirsin!",
        "Asal sayılar sadece 1'e ve kendisine bölünen 1'den büyük tam sayılardır (2, 3, 5, 7, 11…). 2 tek çift asal sayıdır."
      ]
    },
    {
      "id": "turkish_grammar",
      "label": "Türkçe ve Dil Bilgisi",
      "category": "genel_kultur",
      "samples": [
        "fiilimsi nedir",
        "isim fiil ekleri",
        "sifat fiil anasi mezar",
        "zarf fiil nedir",
        "ozne yuklem nedir",
        "cumlenin ogeleri",
        "nesne bulma yontemi",
        "etken edilgen cati",
        "de da yazimi",
        "ki eki nasil yazilir",
        "yazim kurallari turkce",
        "noktalama isaretleri",
        "soz sanatlari neler",
        "metafor benzetme farki",
        "paragraf cozme taktikleri",
        "anlam bozuklugu turkce"
      ],
      "replies": [
        "Fiilimsiler: İsim-fiil (-ma, -ış, -mak), Sıfat-fiil (-an, -ası, -mez, -ar, -dik, -ecek, -miş) ve Zarf-fiil (-ken, -alı, -ınca, -ip…).",
        "de/da kuralı: Cümleden çıkardığında anlam bozulmuyorsa bağlaçtır ve ayrı yazılır; bozuluyorsa hâl ekidir ve bitişik yazılır."
      ]
    },
    {
      "id": "quiz_request",
      "label": "Mini Quiz İsteği",
      "category": "arac",
      "samples": [
        "quiz yap",
        "hadi quiz yapalim",
        "soru sor",
        "bir soru sor",
        "bana soru sorar misin",
        "soru cozelim",
        "beni test et",
        "test baslat",
        "test cozmek istiyorum",
        "mini sinav yap",
        "kendimi sinamak istiyorum",
        "bilgimi olc test",
        "bilgi yarismasi soru",
        "stem sorusu sor",
        "calisma sorusu ver",
        "mcq soru ver"
      ],
      "replies": [
        "Mini quiz için sohbete `/quiz` komutunu yazabilirsin — doğrudan puanlı soru turu başlar!",
        "Harika fikir! İstersen `/quiz` yaz ya da hangi dersten/konudan soru istediğini söyle."
      ]
    },
    {
      "id": "status_report",
      "label": "Sistem ve Model Raporu",
      "category": "arac",
      "samples": [
        "durum ozeti",
        "sistem durumu",
        "rapor ver",
        "model ozeti",
        "model nasil gidiyor",
        "dogruluk orani kac",
        "val skoru kac",
        "beyin durumu",
        "performans ozeti",
        "istatistiklerim",
        "kac gorevim var",
        "kac notum var",
        "kac mesaj yazdik",
        "kac niyet var",
        "kac ornek egitildi",
        "saglik kontrolu rapor"
      ],
      "replies": [
        "Canlı metrikler ve Train / Val grafiği için Beyin → Ağ sekmesine bakabilir, sistem sağlığını doğrulamak için sohbete `/test` yazabilirsin."
      ]
    }
  ];

  // 10 kategorili birim dönüşüm tabloları (SI ve yaygın birimler)
  const unitGroups = {
    "length": {
      "label": "Uzunluk",
      "base": "m",
      "units": {
        "mm": 0.001,
        "cm": 0.01,
        "dm": 0.1,
        "m": 1,
        "km": 1000,
        "in": 0.0254,
        "ft": 0.3048,
        "yd": 0.9144,
        "mi": 1609.344,
        "nmi": 1852
      }
    },
    "mass": {
      "label": "Kütle",
      "base": "kg",
      "units": {
        "mg": 1e-06,
        "g": 0.001,
        "kg": 1,
        "t": 1000,
        "oz": 0.028349523125,
        "lb": 0.45359237
      }
    },
    "temperature": {
      "label": "Sıcaklık",
      "base": "c",
      "special": true,
      "units": {
        "c": "celsius",
        "f": "fahrenheit",
        "k": "kelvin"
      }
    },
    "speed": {
      "label": "Hız",
      "base": "m/s",
      "units": {
        "m/s": 1,
        "km/h": 0.2777777777777778,
        "mph": 0.44704,
        "kn": 0.514444,
        "mach": 343
      }
    },
    "time": {
      "label": "Zaman",
      "base": "s",
      "units": {
        "ms": 0.001,
        "s": 1,
        "min": 60,
        "h": 3600,
        "d": 86400,
        "wk": 604800
      }
    },
    "data": {
      "label": "Veri Boyutu",
      "base": "b",
      "units": {
        "b": 1,
        "kb": 1024,
        "mb": 1048576,
        "gb": 1073741824,
        "tb": 1099511627776
      }
    },
    "energy": {
      "label": "Enerji",
      "base": "j",
      "units": {
        "j": 1,
        "kj": 1000,
        "cal": 4.184,
        "kcal": 4184,
        "wh": 3600,
        "kwh": 3600000
      }
    },
    "volume": {
      "label": "Hacim",
      "base": "l",
      "units": {
        "ml": 0.001,
        "cl": 0.01,
        "dl": 0.1,
        "l": 1,
        "m3": 1000,
        "gal": 3.785411784
      }
    },
    "area": {
      "label": "Alan",
      "base": "m2",
      "units": {
        "cm2": 0.0001,
        "m2": 1,
        "a": 100,
        "da": 1000,
        "ha": 10000,
        "km2": 1000000
      }
    },
    "pressure": {
      "label": "Basınç",
      "base": "pa",
      "units": {
        "pa": 1,
        "hpa": 100,
        "kpa": 1000,
        "bar": 100000,
        "atm": 101325,
        "psi": 6894.757
      }
    }
  };

  /**
   * Verilen sayısal değeri aynı grup içindeki bir birimden diğerine çevirir.
   * Desteklenmeyen birim çiftlerinde null döner.
   */
  function convertUnit(value, fromUnit, toUnit) {
    const num = Number(value);
    if (!Number.isFinite(num)) return null;

    const fromKey = String(fromUnit || "").trim().toLowerCase();
    const toKey = String(toUnit || "").trim().toLowerCase();

    for (const [groupKey, group] of Object.entries(unitGroups)) {
      if (fromKey in group.units && toKey in group.units) {
        if (group.special && groupKey === "temperature") {
          let celsius = num;
          if (fromKey === "f") celsius = (num - 32) * (5 / 9);
          else if (fromKey === "k") celsius = num - 273.15;

          const converted =
            toKey === "f"
              ? celsius * (9 / 5) + 32
              : toKey === "k"
                ? celsius + 273.15
                : celsius;

          return { value: converted, group: groupKey, label: group.label };
        }

        const baseValue = num * group.units[fromKey];
        return {
          value: baseValue / group.units[toKey],
          group: groupKey,
          label: group.label
        };
      }
    }

    return null;
  }

  /**
   * Kimlik (id) değerine göre niyet nesnesini bulur.
   */
  function findIntentById(intentId) {
    return intents.find((item) => item.id === intentId) || null;
  }

  /**
   * Belirtilen niyet için rastgele bir yanıt cümlesi seçer.
   */
  function pickIntentReply(intentId) {
    const found = findIntentById(intentId);
    if (!found || !Array.isArray(found.replies) || found.replies.length === 0) {
      return "Bu konuda henüz yanıtım tanımlı değil.";
    }
    return found.replies[Math.floor(Math.random() * found.replies.length)];
  }

  /**
   * Eğitim için tüm niyet örneklerini (ve varsa kullanıcıdan gelen ek örnekleri)
   * düz bir dizi hâline getirir.
   */
  function flattenTrainingSamples(extraSamples) {
    const rows = [];
    for (const intent of intents) {
      for (const text of intent.samples) {
        rows.push({ id: intent.id, label: intent.label, text });
      }
    }
    if (Array.isArray(extraSamples)) {
      for (const row of extraSamples) {
        if (row && row.id && row.text) {
          rows.push({
            id: row.id,
            label: row.label || row.id,
            text: String(row.text)
          });
        }
      }
    }
    return rows;
  }

  return {
    stopWords,
    intents,
    unitGroups,
    convertUnit,
    findIntentById,
    pickIntentReply,
    flattenTrainingSamples
  };
});
