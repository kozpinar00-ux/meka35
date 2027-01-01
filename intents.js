/**
 * ÖnKoç v0.5.0 — Niyet Veri Seti, Yazım Kısaltma Sözlüğü ve Birim Tablosu
 * MEKA35 STEM Kulübü | Tarayıcı + Node UMD uyumlu
 *
 * v0.5.0 değişiklikleri:
 * - 41 niyet sınıfında 694 -> 1186 tekil örnek (sınıf başına 26–32).
 * - Türkçe karakterleri (ç, ğ, ı, İ, ö, ş, ü) koruyan doğal cümleler ve devrik yapılar eklendi.
 * - stopWords listesinden soru ekleri (mi, mu) çıkarıldı; olumsuzluk ifadeleri korunur.
 * - typoAbbreviations ve unitAliases tabloları eklendi (v0.4 dışa aktarımları birebir korundu).
 */
(function (root) {
  "use strict";

  const VERSION = "0.5.0";

  // Soru ekleri (mi/mu) ve olumsuzluk kelimeleri (degil/yok/var) bilerek liste dışındadır.
  const stopWords = [
  "bir",
  "ve",
  "ile",
  "bu",
  "su",
  "o",
  "en",
  "de",
  "da",
  "te",
  "ta",
  "nedir",
  "demek",
  "sey",
  "bana",
  "icin",
  "gibi",
  "acaba",
  "ise"
];

  // Yaygın sohbet kısaltmaları (tahmin öncesi güvenli ön-işleme için kullanılır)
  const typoAbbreviations = {
  "slm": "selam",
  "slmm": "selam",
  "mrb": "merhaba",
  "mrblar": "merhaba",
  "merhba": "merhaba",
  "meraba": "merhaba",
  "sa": "selam",
  "tmm": "tamam",
  "tm": "tamam",
  "nbr": "naber",
  "nsl": "nasil",
  "nslsn": "nasilsin",
  "napiyon": "ne yapiyorsun",
  "napiyosun": "ne yapiyorsun",
  "napıyosun": "ne yapiyorsun",
  "tşk": "tesekkur",
  "tsk": "tesekkur",
  "tşkler": "tesekkurler",
  "tskler": "tesekkurler",
  "tesekurler": "tesekkurler",
  "saol": "sagol",
  "eyv": "eyvallah",
  "kib": "kendine iyi bak",
  "grsrz": "gorusuruz",
  "grşrz": "gorusuruz",
  "gnydn": "gunaydin",
  "gunaydn": "gunaydin",
  "ck": "cok",
  "bn": "ben",
  "sn": "sen",
  "yk": "yok",
  "bi": "bir",
  "hdi": "hadi",
  "iyim": "iyiyim",
  "iyym": "iyiyim",
  "by": "bay",
  "byebye": "bay",
  "sru": "soru"
};

  // Doğal Türkçe birim adları -> standart anahtar eşleşmeleri
  const unitAliases = {
  "santim": "cm",
  "santimetre": "cm",
  "metre": "m",
  "kilometre": "km",
  "milimetre": "mm",
  "gram": "g",
  "kilogram": "kg",
  "kilo": "kg",
  "miligram": "mg",
  "libre": "lb",
  "celcius": "c",
  "celsius": "c",
  "santigrat": "c",
  "derece": "c",
  "°c": "c",
  "fahrenheit": "f",
  "°f": "f",
  "kelvin": "k",
  "saniye": "s",
  "sn": "s",
  "dakika": "min",
  "dk": "min",
  "saat": "h",
  "gun": "d",
  "gün": "d",
  "hafta": "wk",
  "litre": "l",
  "lt": "l",
  "mililitre": "ml",
  "kmh": "km/h",
  "km/sa": "km/h",
  "km/saat": "km/h",
  "m/sn": "m/s",
  "m/saniye": "m/s",
  "bayt": "b",
  "kilobayt": "kb",
  "megabayt": "mb",
  "gigabayt": "gb",
  "terabayt": "tb",
  "joule": "j",
  "kilojoule": "kj",
  "kalori": "cal",
  "kilokalori": "kcal"
};

  const intents = [
  {
    "id": "greeting",
    "label": "Selamlaşma",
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
      "selamlar onkoc",
      "merhabalar",
      "selamlar",
      "iyi günler dilerim",
      "hoş bulduk selam",
      "hey merhaba",
      "merhaba bugün çalışalım",
      "selam hazır mısın",
      "hey önkoç orada mısın",
      "tünaydın",
      "selamün aleyküm dostum",
      "mrb önkoç",
      "sa"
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
      "halin hatirin nasil",
      "bugün keyfin nasıl",
      "kendini nasıl hissediyorsun",
      "işler nasıl gidiyor",
      "ne yapıyorsun şu an",
      "bugün nasıl geçiyor",
      "senden ne haber",
      "nasıl hissediyorsun önkoç",
      "iyi misin bugün",
      "nasıl gidiyor bakalım",
      "halin keyfin yerinde mi",
      "var mı bir gelişme",
      "durumun nasıl asistan"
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
      "idare eder iyiyim",
      "bugün çok mutluyum",
      "neşem yerinde",
      "sınav iyi geçti mutluyum",
      "bugün acayip enerjik hissediyorum",
      "keyifler tıkırında",
      "çok güzel bir gün",
      "kendimi harika hissediyorum",
      "havam yerinde bugün",
      "süper hissediyorum",
      "moralim tavan",
      "rahat ve iyiyim",
      "bugün şahane geçiyor"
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
      "hic halim yok",
      "bugün berbat hissediyorum",
      "canım hiçbir şey istemiyor",
      "çok sıkıldım ve üzgünüm",
      "kendimi kötü hissediyorum",
      "moralim yerlerde",
      "bugün ağlayacak gibiyim",
      "içim hiç rahat değil",
      "kafam bozuk bugün",
      "hiç mutlu değilim",
      "çok halsizim ve mutsuzum",
      "moral sıfır bugün",
      "bugün çok kötü geçti"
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
      "kralsin tesekkur",
      "çok teşekkürler önkoç",
      "sağ olasın",
      "yardımın için teşekkürler",
      "minnettarım sağ ol",
      "büyük yardımcı oldun",
      "teşekkürler işimi çözdün",
      "süpersin teşekkür ederim",
      "çok iyi oldu sağol",
      "tşk",
      "tşkler",
      "eline sağlık çok güzel",
      "eyv dostum"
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
      "yeni sabah merhaba gunaydin",
      "günaydınlar",
      "sabah sabah günaydın",
      "günaydın bugün yeni gün",
      "güzel bir sabah olsun",
      "günaydın hazır mıyız",
      "günaydın okul vakti",
      "uyandım bile günaydın",
      "sabahı şerifler hayrolsun",
      "günaydınlar önkoç",
      "erken uyandım günaydın",
      "bugüne günaydın",
      "mis gibi sabah günaydın"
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
      "kapatma zamani bay",
      "şimdilik hoşça kal",
      "görüşürüz sonra",
      "ben gidiyorum görüşürüz",
      "iyi geceler önkoç",
      "yarın görüşürüz",
      "oturumu kapatıyorum",
      "iyi akşamlar dostum",
      "çıkıyorum ben hoşça kal",
      "uyuma vakti iyi geceler",
      "sonra devam ederiz bay",
      "kendine dikkat et görüşürüz",
      "hadi ben kaçtım"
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
      "mizah espri yap",
      "bana bir espri yapar mısın",
      "komik bir şaka anlat",
      "biraz gülelim espri patlat",
      "soğuk espri yap",
      "bilim esprisi anlat",
      "matematiksel komik şaka",
      "keyfim yerine gelsin fıkra anlat",
      "yeni bir fıkra söyle",
      "espri zamanı",
      "bir fıkra anlat da gülelim",
      "komik hikaye ya da şaka",
      "espri yok mu"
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
      "kimin asistanisin",
      "seni hangi ekip geliştirdi",
      "ismin nedir asistan",
      "adını söyler misin",
      "kim olduğun hakkında bilgi",
      "çevrimdışı yapay zekâ mısın",
      "hangi amaçla yazıldın",
      "sen bir sohbet robotu musun",
      "kendinden bahseder misin",
      "adın önkoç mu",
      "nerede çalışıyorsun",
      "sunucuya bağlanıyor musun",
      "özelliklerini ve kimliğini anlat"
    ],
    "replies": [
      "Ben ÖnKoç — MEKA35 ekibi tarafından geliştirilen, tamamen tarayıcıda ve cihaz üzerinde çalışan açık mimarili bir yapay sinir ağı asistanıyım.",
      "Adım ÖnKoç! Sunucuya veri göndermeden kendi içimdeki saf JavaScript sinir ağıyla niyet tahmin eder, ders/çalışma koçluğu yapar ve STEM araçları sunarım."
    ]
  },
  {
    "id": "meka35",
    "label": "MEKA35 Takımı",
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
      "takiminiz meka35 mi",
      "meka35 ekibi kimlerden oluşuyor",
      "meka35 ne üretiyor",
      "bu asistanın yapımcısı meka35 mi",
      "meka35 projesi nedir",
      "meka35 hakkında detaylı bilgi",
      "meka35 nasıl bir takım",
      "meka35 neden kuruldu",
      "meka 35 ekibini tanıt",
      "meka35 öğrenci takımı mı",
      "meka35 çalışmaları neler",
      "meka35 stem takımı hakkında",
      "önkoçu meka35 mi yaptı"
    ],
    "replies": [
      "MEKA35; bilim, teknoloji, mühendislik ve matematik (STEM) projeleri üreten öğrenci odaklı bir takım. ÖnKoç da sıfırdan geliştirilen yapay zekâ ve eğitim koçluğu projelerinden biri.",
      "MEKA35 ekibi, gerçek hayatta işe yarayan açık, anlaşılır ve eğitici teknoloji projeleri geliştirmeye odaklanır."
    ]
  },
  {
    "id": "stem",
    "label": "STEM Nedir",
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
      "science technology engineering math stem",
      "stem alanının açılımı nedir",
      "stem eğitim sistemi nasıl işler",
      "stem neden bu kadar popüler",
      "stem ile robotik ilişkisi",
      "fen teknoloji mühendislik matematik",
      "stem kulüplerinde neler öğrenilir",
      "stem becerileri nelerdir",
      "stem yaklaşımı ne kazandırır",
      "stem projelerine nasıl başlanır",
      "okulda stem etkinlikleri",
      "stem kariyer alanları",
      "stem eğitimi nedir açıkla"
    ],
    "replies": [
      "STEM; Science (Bilim), Technology (Teknoloji), Engineering (Mühendislik) ve Mathematics (Matematik) kelimelerinin baş harflerinden oluşur. Teoriyi deney ve projeyle birleştirir.",
      "STEM yaklaşımı ezberlemek yerine problem çözmeye, prototip üretmeye ve ölçerek geliştirmeye dayanır — tıpkı ÖnKoç'un Val skorunu ölçüp iyileştirmek gibi!"
    ]
  },
  {
    "id": "help",
    "label": "Yardım ve Özellikler",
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
      "ne biliyorsun komutlar",
      "seni nasıl kullanacağım",
      "bana kullanabileceğim komutları göster",
      "neler yapabildiğini listeler misin",
      "asistan rehberi",
      "çalışan komutlar hangileri",
      "bana yardım menüsünü aç",
      "bu uygulamada ne araçlar var",
      "hangi sorulara cevap verirsin",
      "işe yarayan komutları yaz",
      "ne tür sorular sorabilirim",
      "kullanım kılavuzu nedir",
      "kısa komut listesi ver"
    ],
    "replies": [
      "Yapabileceklerim: Bilimsel hesap (`sqrt(144)+2^5`), birim dönüşümü (`100 km/h to mph`), zar atma (`2d6`), ders/stres koçluğu, mini quiz (`/quiz`), öz-test (`/test`) ve canlı sinir ağı eğitimi (`Beyin → Ağ`).",
      "Sohbete doğrudan soru yazabilir, yanlış tahminimi `Düzelt` butonuyla eğitebilir, `/test` ile sistem sağlığını kontrol edebilir ya da `Beyin → Veri` sekmesinden yeni örnek ekleyebilirsin."
    ]
  },
  {
    "id": "focus",
    "label": "Odaklanma Desteği",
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
      "masada odaklanamiyorum",
      "bir türlü derse yoğunlaşamıyorum",
      "telefon bildirimleri dikkatimi dağıtıyor",
      "konsantrasyonum çok çabuk bozuluyor",
      "kafam başka şeylere gidiyor",
      "masanın başında odaklanmak zor",
      "dikkatimi uzun süre toplayamıyorum",
      "okuduğumu anlamıyorum dikkatim gidiyor",
      "pomodoro ile odaklanmak istiyorum",
      "odaklanma süremi nasıl artırırım",
      "dalıp gidiyorum çalışırken",
      "dikkatim beş dakikada dağılıyor",
      "sıfır konsantrasyon bugün"
    ],
    "replies": [
      "Hızlı odak sıfırlama: Telefonu başka odaya koy, masada tek bir kitap/sekme bırak ve 25 dakikalık tek görev Pomodoro başlat (sonunda 5 dakika mola).",
      "Dikkat dağıldığında savaşmak yerine not al: aklına gelen düşünceyi kenara yaz ve 'bunu molada kontrol edeceğim' diyerek soruna dön."
    ]
  },
  {
    "id": "planning",
    "label": "Planlama ve Zaman Yönetimi",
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
      "oncelik planlama",
      "bugün için çalışma programı çıkar",
      "sınav haftası planlaması lazım",
      "görevlerimi önceliklendiremiyorum",
      "zamanımı verimli kullanamıyorum",
      "günlük plan nasıl hazırlanır",
      "haftalık ders programı öner",
      "hep son güne bırakıyorum işleri",
      "erteleme alışkanlığını nasıl yenerim",
      "bugünü planlamama yardım et",
      "vakit yetiştiremiyorum",
      "yapılacaklar listesi nasıl sıralanır",
      "çalışma saatlerini bölmek istiyorum"
    ],
    "replies": [
      "3'lü Kural: Bugün için sadece 1 büyük (zorunlu), 2 orta, 3 küçük görev yaz. Hepsini birden düşünmek yerine önce en ağır 1 görevin ilk 10 dakikasını başlat.",
      "Ertelemenin panzehiri küçük başlangıçtır: '2 saat çalışacağım' değil, 'sadece 3 soru çözeceğim' de. Başlayınca devamı çok daha kolay gelir."
    ]
  },
  {
    "id": "stress",
    "label": "Stres Yönetimi",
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
      "kafam patlayacak stres",
      "sınav yaklaşırken çok heyecanlanıyorum",
      "kalbim hızlı çarpıyor stres yaptım",
      "kaygımı nasıl azaltabilirim",
      "rahatlamak için nefes tekniği ver",
      "çok baskı altında hissediyorum",
      "stres yüzünden nefes alamıyorum",
      "aşırı gerginim sakinleşmem lazım",
      "endişelenmekten uyuyamıyorum",
      "sınav kaygısıyla nasıl başa çıkılır",
      "sinirlerim gerildi çok stres",
      "panik yapmadan nasıl sakinleşirim",
      "üzerimde çok büyük stres var"
    ],
    "replies": [
      "Şimdi 4-4-4-4 Kutu Nefesi yapalım: 4 sn burundan nefes al, 4 sn tut, 4 sn yavaşça ver, 4 sn bekle. 3 tur tekrarla; nabzını ve kaygını hızla düşürür.",
      "Stres genelde belirsizlikten büyür. Şu an kontrol edebildiğin tek adımı kağıda yaz, geri kalanını geçici olarak park et."
    ]
  },
  {
    "id": "motivation",
    "label": "Motivasyon",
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
      "pes etmek uzereyim",
      "dersin başına oturmaya üşeniyorum",
      "bugün hiç başlama hevesim yok",
      "pes etmek istemiyorum motive et beni",
      "kendime güvenimi kaybettim gaz ver",
      "hedefime odaklanmak için motivasyon lazım",
      "çalışma şevkim kalmadı",
      "üzerimde tembellik var kalkamıyorum",
      "bana cesaret ver devam edeyim",
      "küçük de olsa başlamak için ilham ver",
      "başaramayacakmışım gibi hissediyorum motive et",
      "zorlanınca bırakıyorum azim ver",
      "haydi beni gaza getir çalışayım"
    ],
    "replies": [
      "Motivasyon eylemden önce değil, çoğu zaman eylemden sonra gelir. 5 dakikalık zamanlayıcı kur ve sadece başla — istemezsen 5. dakikada durma hakkın var.",
      "Büyük sıçrama her gün 15–30 dakika aksatmadan yürümektir. Bugün %100 değil %40'lık bir adım bile sıfırdan çok daha değerlidir."
    ]
  },
  {
    "id": "sleep",
    "label": "Uyku ve Dinlenme",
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
      "erken uyanmak uyku",
      "geceleri gözüme uyku girmiyor",
      "sabahları yorgun uyanıyorum",
      "uyku saatlerim tamamen karıştı",
      "daha kaliteli uyumak için ne yapmalı",
      "gece yarısına kadar ayaktayım",
      "öğrenci günde kaç saat uyumalı",
      "yatmadan önce telefona bakmak uykuyu bozar mı",
      "uyku düzeni nasıl kurulur",
      "erken yatıp erken kalkmak istiyorum",
      "uykusuzluk dersimi etkiliyor",
      "deliksiz uyku önerileri",
      "sabah alarmı duyamıyorum uyku"
    ],
    "replies": [
      "Sağlıklı uyku için 3 kural: Yatmadan 45 dk önce ekranı kıs, odayı serin ve karanlık tut, hafta sonu dâhil uyanma saatini 1 saatten fazla kaydırma.",
      "Öğrendiklerin çalışırken değil, uyurken kalıcı hafızaya taşınır. Geç saatte uykusuz soru çözmek yerine uyuyup sabah taze zihinle çözmek genelde daha yüksek verim verir."
    ]
  },
  {
    "id": "study_method",
    "label": "Verimli Öğrenme Teknikleri",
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
      "ogrenme teknikleri",
      "sınavdan önce konuları nasıl tekrar etmeli",
      "okuduğum bilgiler beynimde kalmıyor",
      "kalıcı öğrenme tekniklerini anlat",
      "feynman yöntemiyle nasıl çalışılır",
      "aralıklı tekrar takvimi nasıl yapılır",
      "soru çözerken deftere not tutma tekniği",
      "ezber yapmadan mantığını kavramak",
      "aktif hatırlama yöntemi örneği",
      "hangi çalışma yöntemi daha etkili",
      "cornell not alma yöntemi nedir",
      "verimli test çözme teknikleri",
      "konuları unutmamak için yöntem"
    ],
    "replies": [
      "En etkili 3 yöntem: 1) Aktif hatırlama (kitabı kapatıp bildiklerini yaz), 2) Feynman Tekniği (konuyu sadeleştirerek anlat), 3) Aralıklı tekrar (1., 3., 7. ve 14. günde kısa kontrol).",
      "Sadece altını çizip tekrar okumak öğrenme illüzyonu yaratır. Bunun yerine kendi kendine soru çıkarıp cevaplamayı dene!"
    ]
  },
  {
    "id": "screen_break",
    "label": "Göz ve Ekran Molası",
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
      "kisa mola egzersiz",
      "bilgisayar ekranından gözlerim yanıyor",
      "uzun süre monitöre bakınca başım ağrıyor",
      "çalışırken kaç dakikada bir mola vermeliyim",
      "sandalyede oturmaktan sırtım tutuldu",
      "masa başı gerinme hareketleri öner",
      "göz yorgunluğu için 20 20 20 kuralı",
      "boynumu nasıl dinlendiririm",
      "ekran molasında neler yapılabilir",
      "gözlerim sulandı çok baktım ekrana",
      "saatlerdir oturuyorum esneme lazım",
      "kısa dinlenme molası taktiği",
      "ekrana bakmaktan yoruldum"
    ],
    "replies": [
      "20-20-20 Kuralı: Her 20 dakikada bir, yaklaşık 6 metre uzağa 20 saniye bak. Kalkıp omuzlarını geriye döndür ve 1 bardak su iç.",
      "Uzun ekran oturumlarında boyun öne düşer; ekranın üst kenarını göz hizana yakın tutmaya çalış ve saat başı 3 dakika ayağa kalk."
    ]
  },
  {
    "id": "ai_basics",
    "label": "Yapay Zekâ ve Sinir Ağları",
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
      "ogrenme orani learning rate",
      "sinir ağındaki gizli katman nedir",
      "relu ve leaky relu farkı",
      "forward propagation nasıl işler",
      "eğitim verisi ile öğrenme mantığı",
      "bias ve weight ne işe yarar",
      "yapay zekâ modelleri nasıl tahmin yapar",
      "öğrenme oranı çok yüksek olursa ne olur",
      "mini batch eğitimi nedir",
      "çapraz entropi kaybı ne demek",
      "makine öğrenmesi ile klasik programlama farkı",
      "vektörleştirme ve tf idf nedir",
      "derin öğrenme temelleri"
    ],
    "replies": [
      "Yapay sinir ağı; giriş verisini ağırlıklarla çarpıp aktivasyon fonksiyonundan geçirerek tahmin üretir. Tahmin ile doğru cevap arasındaki fark (Loss) backpropagation ile geriye yayılır ve Adam/SGD ağırlıkları günceller.",
      "ÖnKoç'taki Beyin → Ağ panelinden Epoch, Öğrenme Oranı ve Gizli Nöron sayısını değiştirip eğitim eğrisini canlı gözlemleyebilirsin!"
    ]
  },
  {
    "id": "overfitting",
    "label": "Overfitting ve Genelleme",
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
      "overfitting nasil cozulur",
      "model eğitimde yüzde yüz doğrulamada düşük",
      "ezberlemeyi önlemek için ne yapılmalı",
      "doğrulama hatası artınca eğitim durdurulur mu",
      "l2 düzenlileştirme ağırlıkları nasıl küçültür",
      "stratified bölme neden önemlidir",
      "k fold çapraz doğrulama nedir",
      "erken durdurma patience ayarı ne işe yarar",
      "underfitting ile overfitting arasındaki fark",
      "etiket yumuşatma neden kullanılır",
      "veri çeşitliliği genellemeyi artırır mı",
      "dropout katmanı eğitimde nasıl çalışır",
      "validation doğruluğu nasıl yükselir"
    ],
    "replies": [
      "Overfitting (ezberleme); modelin eğitim cümlelerini ezberleyip görmediği doğrulama (Val) cümlelerinde düşmesidir. Çözüm: daha çok veri, Dropout, L2 / weight decay ve Early Stopping.",
      "Train %98 ama Val %45 ise ağ kapasitesi veriye göre büyük kalmıştır veya veri çeşitliliği azdır. 16 nöron + daha yüksek Dropout denemek genelde farkı kapatır."
    ]
  },
  {
    "id": "coding",
    "label": "Kodlama ve Yazılım",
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
      "api nedir yazilim",
      "programlama mantığını nasıl geliştirebilirim",
      "değişken türleri ve diziler nedir",
      "fonksiyon yazarken nelere dikkat edilmeli",
      "nesne yönelimli programlama nedir",
      "döngü ile koşul ifadeleri nasıl çalışır",
      "python öğrenmek mi javascript mi",
      "web geliştirmede dom nedir",
      "json veri formatı ne işe yarar",
      "kod yazarken hata ayıklama adımları",
      "veri yapıları ve algoritma başlangıcı",
      "temiz ve okunabilir kod nasıl yazılır",
      "asenkron programlama ne demek"
    ],
    "replies": [
      "Web için HTML iskelet, CSS görünüm, JavaScript ise etkileşim ve mantıktır. İlk dil olarak okunabilirliği yüksek Python veya doğrudan tarayıcıda çalışan JavaScript harika bir başlangıçtır.",
      "İyi bir geliştirme alışkanlığı: önce problemi küçük parçalara böl, tek iş yapan fonksiyonlar yaz, her değişiklikten sonra test et."
    ]
  },
  {
    "id": "git_github",
    "label": "Git ve GitHub",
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
      "acik kaynak github",
      "git add ve git commit komutları",
      "github üzerinden proje nasıl paylaşılır",
      "depo yedeklemek için git kullanılır mı",
      "branch açıp merge etmek nedir",
      "github reposunda readme dosyası neden önemli",
      "gitignore dosyası ne işe yarar",
      "önceki commit noktasına dönmek",
      "git diff ile değişiklikleri görmek",
      "açık kaynak projeye nasıl katkı yapılır",
      "git clone ne işe yarar",
      "pull request kavramı nedir",
      "sürüm kontrol sistemi neden gerekli"
    ],
    "replies": [
      "Git, kodunun zaman makinesidir (commit ile kayıt noktası alırsın). GitHub ise bu depoları bulutta sakladığın, paylaştığın ve GitHub Pages ile ücretsiz yayınladığın platformdur.",
      "Büyük bir güncellemeye başlamadan önce mutlaka `git add -A && git commit -m \"yedek: v0.4 oncesi\"` alarak temiz bir geri dönüş noktası oluştur!"
    ]
  },
  {
    "id": "hardware_mcu",
    "label": "Donanım ve Mikrodenetleyici",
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
      "raspberry pi arduino farki",
      "mikrodenetleyici ile mikroişlemci farkı",
      "esp32 wi fi ve bluetooth özellikleri",
      "deneyap kart teknik özellikleri",
      "arduino ile servo motor sürme",
      "dc motoru l298n ile nasıl kontrol ederim",
      "gpio dijital ve analog pin farkı",
      "breadboard üzerinde devre kurma",
      "uart i2c spi haberleşme protokolleri",
      "robot arabada batarya seçimi",
      "pwm sinyali motor hızını nasıl ayarlar",
      "gömülü yazılımda gecikme ve kesme",
      "3d yazıcı ile robot gövdesi tasarlama"
    ],
    "replies": [
      "Arduino Uno temel öğrenim için sadedir; ESP32 ve Deneyap Kart ise yerleşik Wi-Fi/BLE, daha hızlı işlemci ve daha fazla bellek sunarak kablosuz IoT ve robotik projelerine uygundur.",
      "PWM (Darbe Genişlik Modülasyonu) dijital bir pinin hızlı açılıp kapanmasıyla LED parlaklığı veya motor hızını ortalama voltaj değiştirerek kontrol etmeyi sağlar."
    ]
  },
  {
    "id": "electronics_sensors",
    "label": "Sensörler ve Elektronik Devre",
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
      "buzzer devre baglantisi",
      "ultrasonik mesafe sensörü nasıl ölçüm yapar",
      "gaz sensörü kalibrasyonu nasıl yapılır",
      "sıcaklık ve nem ölçen dht22 bağlantısı",
      "pir sensör hareketi nasıl algılar",
      "ışığa duyarlı ldr devresi",
      "direnç renk kodları nasıl okunur",
      "seri ve paralel direnç hesabı",
      "voltaj bölücü devre nedir",
      "led yanmasın diye kaç ohm direnç gerekir",
      "multimetre ile voltaj ve akım ölçümü",
      "kısa devre tehlikesi nasıl önlenir",
      "transistör ve röle farkı nedir"
    ],
    "replies": [
      "Ohm Kanunu: V = I × R (Gerilim = Akım × Direnç). LED'ler fazla akımdan yanmasın diye seri direnç bağlanır.",
      "Popüler sensörler: HC-SR04 ses dalgasıyla mesafe, DHT22 sıcaklık/nem, MQ-135/MQ-2 gaz kalitesi ve PIR kızılötesi hareket algılar."
    ]
  },
  {
    "id": "physics_light",
    "label": "Fizik: Işık Hızı",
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
      "isigin kirilmasi",
      "ışık boşlukta saniyede kaç km yol alır",
      "ışığın hızı ortama göre değişir mi",
      "güneşten çıkan ışık bize ne kadar sürede ulaşır",
      "bir ışık yılı kaç kilometredir",
      "prizmada ışığın kırılması ve renkler",
      "ışık yansıması ve mercekler",
      "foton kütlesiz midir",
      "ışık hızını geçmek mümkün mü",
      "ışığın sudaki hızı daha mı yavaş",
      "elektromanyetik spektrum ve ışık",
      "c sabiti fizikte neyi ifade eder",
      "ışık hızı yaklaşık kaç metre saniye"
    ],
    "replies": [
      "Işığın boşluktaki hızı saniyede yaklaşık 299.792 km (yaklaşık 3 × 10⁸ m/s)'dir. Güneş ışığı Dünya'ya yaklaşık 8 dakika 20 saniyede ulaşır.",
      "Işık yılı zaman değil mesafe birimidir: ışığın boşlukta 1 yılda aldığı yol (~9,46 trilyon km)."
    ]
  },
  {
    "id": "physics_gravity",
    "label": "Fizik: Yer Çekimi ve Newton",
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
      "dinamometre agirlik olcer",
      "yerçekimi kuvveti formülü nedir",
      "dünyada yerçekimi ivmesi kaçtır",
      "ay üzerinde ağırlığımız neden azalır",
      "serbest düşme hareketinde hız nasıl artar",
      "newtonun birinci yasası eylemsizlik",
      "ikinci yasa f eşittir m çarpı a",
      "etki tepki kuvvetleri aynı cisme mi etki eder",
      "kütle ve ağırlık ölçüm araçları",
      "g sabiti neden 9 81 alınır",
      "çekim kuvveti uzaklığa göre nasıl değişir",
      "newton hareket kanunları nelerdir",
      "ağır ve hafif cisim aynı anda düşer mi"
    ],
    "replies": [
      "Dünya yüzeyinde standart yer çekimi ivmesi g ≈ 9,81 m/s²'dir (sorularda genelde 10 m/s² alınır). Kütle değişmez (terazi), ağırlık ise yere göre değişen kuvvettir (dinamometre).",
      "Newton'un 3 yasası: 1) Eylemsizlik, 2) F = m × a, 3) Etki-Tepki."
    ]
  },
  {
    "id": "physics_sound",
    "label": "Fizik: Ses ve Dalgalar",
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
      "yanki ses dalgasi",
      "ses dalgası havada nasıl ilerler",
      "ses hızı sıcaklığa bağlı mıdır",
      "katı sıvı gazda ses yayılma sırası",
      "boşlukta neden ses duyamayız",
      "yankı oluşması için gereken mesafe",
      "sesin frekansı ile incelik ilişkisi",
      "desibel ölçüm birimi neyi gösterir",
      "ses duvarını aşmak ne demek",
      "mach 1 hızı kaç km saat",
      "ultrasonik ses dalgası nedir",
      "rezonans ve ses dalgaları",
      "ses şiddeti genliğe mi bağlıdır"
    ],
    "replies": [
      "Ses 20°C havada yaklaşık 343 m/s (~1.235 km/s = Mach 1) hızla yayılır. Katılarda en hızlı, gazlarda en yavaş yayılır ve boşlukta (uzayda) yayılamaz.",
      "Sesin yüksekliği (incelik/kalınlık) frekansa (Hz), şiddeti ise desibele (dB) bağlıdır."
    ]
  },
  {
    "id": "chemistry_water",
    "label": "Kimya: Su ve Atom Yapısı",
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
      "bilesik molekul farki",
      "su molekülünde kaç atom vardır",
      "h2o bileşiğinin yapısı nasıldır",
      "suyun kaynama ve donma sıcaklıkları",
      "atom çekirdeğinde hangi tanecikler bulunur",
      "proton ve elektron sayısı nötr atomda eşit mi",
      "kütle numarası nasıl hesaplanır",
      "izotop atomların farkı nedir",
      "fiziksel ve kimyasal değişim örnekleri",
      "element ile bileşik arasındaki fark",
      "karışım ve saf madde farkı",
      "elektron katman dağılımı",
      "molekül kavramını açıkla"
    ],
    "replies": [
      "Su molekülü H₂O: 2 hidrojen + 1 oksijen atomundan oluşur. Deniz seviyesinde 0°C'de donar, 100°C'de kaynar.",
      "Atomun çekirdeğinde proton (+) ve nötron (0), çevresindeki katmanlarda elektron (-) bulunur. Elementi tanımlayan şey proton sayısıdır (atom numarası)."
    ]
  },
  {
    "id": "chemistry_periodic",
    "label": "Kimya: Periyodik Tablo",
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
      "helyum karbon element",
      "modern periyodik tabloyu kim oluşturdu",
      "henry moseley neye göre sıralama yaptı",
      "dmitri mendeleyev periyodik sistem katkısı",
      "döbereiner üçlüleri ve newlands oktavları",
      "ilk yirmi element sırası ve sembolleri",
      "soygazlar hangi grupta bulunur",
      "metal ametal ve yarı metal özellikleri",
      "yatay sıralara periyot mu denir",
      "karbon sembolü c kalsiyum sembolü ca",
      "klor ve sodyum hangi sınıftandır",
      "periyodik tabloda kaç grup ve periyot var",
      "element sembolleri tablosu"
    ],
    "replies": [
      "Modern periyodik tabloda 118 element bulunur. Yatay sıralar periyot (7 tane), dikey sütunlar grup (18 tane) olarak adlandırılır.",
      "Sıralama geçmişi: Mendeleyev atom kütlesine göre sıraladı; Henry Moseley ise modern tabloyu atom numarasına (proton sayısına) göre düzenledi."
    ]
  },
  {
    "id": "chemistry_acids_bases",
    "label": "Kimya: Asit, Baz ve pH",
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
      "notrlesme tepkimesi asit baz",
      "asitlerin tadı ve turnusol etkisi nedir",
      "bazlar ele kayganlık hissi verir mi",
      "ph değeri yediden küçükse asit mi baz mı",
      "sülfürik asit zaç yağı formülü h2so4",
      "nitrik asit kezzap formülü hno3",
      "hidroklorik asit tuz ruhu hcl",
      "sodyum hidroksit naoh sud kostik",
      "potasyum hidroksit koh potas kostik",
      "kalsiyum hidroksit ca oh 2 sönmüş kireç",
      "asit yağmurlarına sebep olan gazlar nelerdir",
      "metil oranj asitte hangi renk olur",
      "fenolftalein bazda pembe renk verir mi"
    ],
    "replies": [
      "pH < 7 asit (mavi turnusolu kırmızıya çevirir), pH = 7 nötr, pH > 7 baz (kırmızı turnusolu maviye çevirir). Örnek: Limon/HCl asit; sabun/NaOH/amonyak baz.",
      "Asit yağmuru gazları: CO₂ (karbonik asit), SO₂ (sülfürik asit / zaç yağı), NO₂ (nitrik asit / kezzap)."
    ]
  },
  {
    "id": "space_astronomy",
    "label": "Uzay ve Astronomi",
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
      "uzay arastirmalari",
      "güneş sistemindeki gezegenlerin sırası",
      "kayasal gezegenler ve gaz devleri",
      "mars kızıl gezegen neden kırmızı",
      "satürn gezegeninin halkaları neden oluşur",
      "venüs gezegeninin sıcak olmasının sebebi",
      "jüpiter en büyük gezegen mi",
      "ay ile dünya arası mesafe kaç km",
      "samanyolu galaksisi özellikleri",
      "karadelik nasıl meydana gelir",
      "plüton neden cüce gezegen sayıldı",
      "ışık yılı ve gökbilim mesafeleri",
      "uydu ve teleskop ile uzay gözlemi"
    ],
    "replies": [
      "Güneş Sistemi'nde 8 gezegen var (yakından uzağa): Merkür, Venüs, Dünya, Mars, Jüpiter, Satürn, Uranüs, Neptün. (Plüton 2006'da cüce gezegen sayıldı.)",
      "En sıcak gezegen Merkür değil, kalın sera atmosferi nedeniyle Venüs'tür. En büyük gezegen Jüpiter, Ay'ın Dünya'ya ortalama uzaklığı ~384.400 km'dir."
    ]
  },
  {
    "id": "biology",
    "label": "Biyoloji ve Hücre",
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
      "kalitim genotip fenotip",
      "bitki hücresinde olup hayvanda olmayan organeller",
      "mitokondri hücrenin enerji santrali midir",
      "ribozom görevi protein sentezi mi",
      "kloroplast ve fotosentez denklemi",
      "çekirdeğin hücredeki yönetim görevi",
      "nükleotit gen dna kromozom sıralaması",
      "mitoz bölünme ile mayoz bölünme farkı",
      "kalıtımda baskın ve çekinik gen",
      "genotip ile fenotip kavramları",
      "dna kendini nasıl eşler",
      "hücre duvarı ve hücre zarı farkı",
      "atp molekülü canlılık için neden gerekli"
    ],
    "replies": [
      "Hücrede mitokondri enerji (ATP) üretir, ribozom protein sentezler, kloroplast (bitki hücresinde) fotosentez yapar, çekirdek yönetir.",
      "Kalıtsal yapı küçükten büyüğe (KeDiGeN): Nükleotit → Gen → DNA → Kromozom. DNA çift zincirli ve sarmaldır."
    ]
  },
  {
    "id": "history_1453",
    "label": "Tarih: İstanbul'un Fethi",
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
      "orta cag ne zaman bitti fetih",
      "istanbulun fethi hangi padişah zamanında oldu",
      "fatih sultan mehmet gemileri karadan nasıl yürüttü",
      "doğu roma imparatorluğu ne zaman son buldu",
      "fetih sırasında kullanılan şahi topları",
      "29 mayıs 1453 tarihinin önemi",
      "yeni çağ ne zaman başladı",
      "osmanlı başkenti ne zaman istanbul oldu",
      "fetih öncesinde rumeli hisarı",
      "istanbulu fetheden komutan kimdir",
      "1453 yılında hangi tarihi olay gerçekleşti",
      "bizans surları nasıl aşıldı",
      "ulubatlı hasan istanbulun fethi"
    ],
    "replies": [
      "İstanbul, 29 Mayıs 1453'te Fatih Sultan Mehmet (II. Mehmet) komutasındaki Osmanlı ordusu tarafından fethedildi. Bu olay Orta Çağ'ın sonu, Yeni Çağ'ın başlangıcı kabul edilir."
    ]
  },
  {
    "id": "history_1923",
    "label": "Tarih: Cumhuriyetin İlanı",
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
      "23 nisan 1920 tbmm",
      "türkiye cumhuriyeti hangi tarihte ilan edildi",
      "cumhuriyet ilanında ilk cumhurbaşkanı kim seçildi",
      "29 ekim 1923 tarihinde ne oldu",
      "tbmm açılışı 23 nisan 1920",
      "saltanatın kaldırılması ve cumhuriyet",
      "egemenlik kayıtsız şartsız milletindir",
      "cumhuriyet bayramının önemi nedir",
      "atatürk cumhuriyeti nasıl kurdu",
      "1923 yılı türk tarihindeki yeri",
      "ankaranın başkent ilan edilmesi 1923",
      "milli egemenlik ve cumhuriyet",
      "kurtuluş savaşı sonrası cumhuriyet"
    ],
    "replies": [
      "Türkiye Cumhuriyeti, Mustafa Kemal Atatürk önderliğinde 29 Ekim 1923'te ilan edildi. TBMM ise 23 Nisan 1920'de açılmıştır."
    ]
  },
  {
    "id": "history_1915",
    "label": "Tarih: Çanakkale Zaferi",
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
      "conkbayiri canakkale",
      "çanakkale kara ve deniz savaşları",
      "18 mart 1915 deniz zaferi nasıl kazanıldı",
      "nusret mayın gemisi görevi neydi",
      "seyit onbaşı top mermisi hikayesi",
      "anafartalar grup komutanı mustafa kemal",
      "conkbayırı ve arıburnu cepheleri",
      "çanakkale geçilmez sözü nereden geliyor",
      "gelibolu yarımadasındaki muharebeler",
      "1915 yılında hangi büyük zafer kazanıldı",
      "çanakkale savaşının dünya tarihindeki önemi",
      "seddülbahir ve kilitbahir tabyaları",
      "18 mart şehitleri anma günü"
    ],
    "replies": [
      "Çanakkale Deniz Zaferi 18 Mart 1915'te kazanıldı. Nusret Mayın Gemisi, Seyit Onbaşı ve Mustafa Kemal'in Anafartalar/Conkbayırı cephesindeki komutanlığı savaşın seyrini değiştirmiştir."
    ]
  },
  {
    "id": "geography",
    "label": "Coğrafya",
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
      "en uzun nehir cografya",
      "türkiyenin yedi coğrafi bölgesi",
      "ağrı dağı yüksekliği kaç metredir",
      "van gölü hangi bölgemizdedir",
      "dünyanın en yüksek zirvesi everest nerede",
      "kıtalar ve okyanuslar hakkında bilgi",
      "en büyük okyanus hangisidir",
      "eksen eğikliği mevsimlerin oluşumunu nasıl etkiler",
      "ekvator çizgisi ve yarım küreler",
      "enlem ve boylam ne işe yarar",
      "iklim tipleri ve hava durumu farkı",
      "dünyanın en uzun nehri nil mi amazon mu",
      "türkiyenin başkenti ve komşuları"
    ],
    "replies": [
      "Türkiye'nin başkenti Ankara, en yüksek dağı Ağrı Dağı (5.137 m), en büyük gölü Van Gölü'dür.",
      "Dünya'da 7 kıta, en büyük okyanus Pasifik, en yüksek dağ Everest (8.848 m)'tir. Mevsimler 23°27' eksen eğikliği ve Dünya'nın Güneş çevresindeki dolanma hareketiyle oluşur."
    ]
  },
  {
    "id": "math_concepts",
    "label": "Matematik Kavramları",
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
      "e sayisi kac matematik",
      "pisagor bağıntısı dik üçgende nasıl uygulanır",
      "asal sayıları nasıl ayırt ederiz",
      "ebob ve ekok problemleri nasıl çözülür",
      "üslü ve köklü ifadelerin özellikleri",
      "birinci dereceden denklem çözme adımları",
      "olasılık hesabı istenen bölü tüm durumlar",
      "yüzde kar zarar hesaplama mantığı",
      "üçgenin iç açıları toplamı kaç derecedir",
      "fibonacci sayı dizisinin kuralı",
      "faktöriyel işareti nasıl hesaplanır",
      "doğru ve ters orantı farkı",
      "çarpanlara ayırma ve özdeşlikler"
    ],
    "replies": [
      "Pi (π) ≈ 3,14159; Pisagor: a² + b² = c²; Üçgen iç açıları toplamı: 180°. Doğrudan hesap yapmak istersen sohbete `sqrt(144) + 2^5` gibi bir ifade yazabilirsin!",
      "Asal sayılar sadece 1'e ve kendisine bölünen 1'den büyük tam sayılardır (2, 3, 5, 7, 11…). 2 tek çift asal sayıdır."
    ]
  },
  {
    "id": "turkish_grammar",
    "label": "Türkçe ve Dil Bilgisi",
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
      "anlam bozuklugu turkce",
      "isim fiil sıfat fiil ve zarf fiil farkları",
      "cümlenin ögeleri nasıl bulunur",
      "özne ve yüklem uyum kuralları",
      "belirtili ve belirtisiz nesne",
      "etken edilgen geçişli geçişsiz çatı",
      "bağlaç olan de ve da nasıl yazılır",
      "soru eki mi nasıl yazılır",
      "anlatım bozuklukları nelerdir",
      "benzetme kişileştirme ve abartma söz sanatları",
      "paragrafta ana düşünce bulma taktiği",
      "virgül ve noktalı virgül kullanım yerleri",
      "fiilimsi eklerini ezberleme yöntemi"
    ],
    "replies": [
      "Fiilimsiler: İsim-fiil (-ma, -ış, -mak), Sıfat-fiil (-an, -ası, -mez, -ar, -dik, -ecek, -miş) ve Zarf-fiil (-ken, -alı, -ınca, -ip…).",
      "de/da kuralı: Cümleden çıkardığında anlam bozulmuyorsa bağlaçtır ve ayrı yazılır; bozuluyorsa hâl ekidir ve bitişik yazılır."
    ]
  },
  {
    "id": "quiz_request",
    "label": "Mini Quiz İsteği",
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
      "mcq soru ver",
      "bana hemen bir mini quiz başlat",
      "birkaç çoktan seçmeli soru sorar mısın",
      "fen bilimlerinden soru sor",
      "tarih ve coğrafyadan beni sına",
      "bilgimi ölçmek için test yapalım",
      "kısa bir soru cevap turu yapalım",
      "yeni öğrendiklerimi test etmek istiyorum",
      "quiz modunu aç",
      "zor bir soru sor bakalım",
      "çalışma testi başlatır mısın",
      "beş soruluk mini sınav ver",
      "bana rasgele bir bilgi sorusu sor"
    ],
    "replies": [
      "Mini quiz için sohbete `/quiz` komutunu yazabilirsin — doğrudan puanlı soru turu başlar!",
      "Harika fikir! İstersen `/quiz` yaz ya da hangi dersten/konudan soru istediğini söyle."
    ]
  },
  {
    "id": "status_report",
    "label": "Sistem ve Model Raporu",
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
      "saglik kontrolu rapor",
      "şu anki doğruluk ve kayıp skorları neler",
      "sinir ağının eğitim raporu nedir",
      "kaç örnek cümleyle eğitildin",
      "toplam kaç niyet sınıfın var",
      "validation doğruluğu kaç çıktı",
      "sistem sağlık raporu ver",
      "beyin istatistiklerini özetle",
      "kayıtlı not ve görev sayım kaç",
      "modelin genel performans özeti",
      "epoch ve loss değerlerini söyle",
      "uygulamadaki mevcut verileri raporla",
      "son eğitim metrikleri neler"
    ],
    "replies": [
      "Canlı metrikler ve Train / Val grafiği için Beyin → Ağ sekmesine bakabilir, sistem sağlığını doğrulamak için sohbete `/test` yazabilirsin."
    ]
  }
];

  // 10 kategorili birim dönüşüm tablosu (v0.4 şeması korundu)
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
   * Birim anahtarını normalize edip varsa Türkçe takma adını çözer.
   */
  function normalizeUnitKey(unit) {
    const raw = String(unit || "").trim().toLowerCase();
    return unitAliases[raw] || raw;
  }

  /**
   * Sayısal bir değeri kaynak birimden hedef birime dönüştürür.
   */
  function convertUnit(value, fromUnit, toUnit) {
    const num = Number(value);
    if (!Number.isFinite(num)) return null;

    const fromKey = normalizeUnitKey(fromUnit);
    const toKey = normalizeUnitKey(toUnit);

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
   * Eğitim için tüm niyet örneklerini ve varsa kullanıcı ek örneklerini düz diziye çevirir.
   */
  function flattenTrainingSamples(extraSamples) {
    const rows = [];
    for (const intent of intents) {
      for (const sample of intent.samples) {
        rows.push({ id: intent.id, text: sample, source: "builtin" });
      }
    }
    if (Array.isArray(extraSamples)) {
      for (const item of extraSamples) {
        if (!item || !item.id || !item.text) continue;
        rows.push({ id: String(item.id), text: String(item.text), source: "user" });
      }
    }
    return rows;
  }

  /**
   * Veri seti özet istatistiklerini döndürür.
   */
  function getDatasetStats(extraSamples) {
    const counts = {};
    let total = 0;
    for (const intent of intents) {
      counts[intent.id] = intent.samples.length;
      total += intent.samples.length;
    }
    if (Array.isArray(extraSamples)) {
      for (const item of extraSamples) {
        if (!item || !item.id || !item.text) continue;
        counts[item.id] = (counts[item.id] || 0) + 1;
        total += 1;
      }
    }
    const vals = Object.values(counts);
    return {
      version: VERSION,
      classCount: intents.length,
      totalSamples: total,
      minPerClass: vals.length ? Math.min(...vals) : 0,
      maxPerClass: vals.length ? Math.max(...vals) : 0,
      counts
    };
  }

  const exported = {
    VERSION,
    ONKOC_INTENTS: intents,
    ONKOC_UNIT_GROUPS: unitGroups,
    ONKOC_STOP_WORDS: stopWords,
    ONKOC_TYPO_ABBREV: typoAbbreviations,
    ONKOC_UNIT_ALIASES: unitAliases,
    intents,
    unitGroups,
    stopWords,
    typoAbbreviations,
    unitAliases,
    normalizeUnitKey,
    convertUnit,
    findIntentById,
    pickIntentReply,
    flattenTrainingSamples,
    getDatasetStats
  };

  if (root && typeof root === "object") {
    root.OnKoc = root.OnKoc || {};
    Object.assign(root.OnKoc, exported);
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
