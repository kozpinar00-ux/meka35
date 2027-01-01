/**
 * ÖnKoç v0.4 — Yapay Sinir Ağı Niyet Sınıflandırma Motoru (MEKA35)
 *
 * Güncelleme Özeti (v0.3 -> v0.4):
 * - Türkçe karakter normalizasyonu, hafif kök çıkarma, kelime ikilisi (bigram)
 *   ve karakter n-gram (3-4) destekli TF-IDF özellik çıkarımı eklendi.
 * - Kelime ve ikili özelliklere öncelik veren sözlük sınırlandırması (maxFeatures)
 *   ile yazım hatalarına ve nadir teknik terimlere karşı genelleme güçlendirildi.
 * - Adam, Momentum ve SGD optimize edicileri; ters ölçekli Dropout, L2 ağırlık
 *   azaltımı, Label Smoothing ve gradyan kırpma (gradClip) desteklendi.
 * - Katmanlı (stratified) Train / Validation ayrımı ve Early Stopping ile
 *   ezberleme (overfitting) kontrol altına alındı; en iyi ağırlık kopyası saklanır.
 * - Flat Float32Array bellek düzeni ve seyrek (sparse) girdi çarpımı ile tarayıcıda
 *   düşük bellek ve hızlı canlı eğitim sağlandı.
 * - Canlı 'Düzelt' desteği (fineTuneExample), aktivasyon görüntüsü
 *   (getActivationSnapshot) ve localStorage uyumlu toJSON / fromJSON eklendi.
 *
 * Uyumluluk Notu:
 * - Hem tarayıcıda (`window.OnKoc.NeuralIntentClassifier`, `window.NeuralIntentClassifier`)
 *   hem de Node ortamında (`module.exports`) çalışır.
 * - `stopWords` listesini `intents.js` v0.4 üzerinden otomatik alır; tek başına
 *   yüklendiğinde gömülü varsayılan listeyi kullanır.
 */
(function (root, factory) {
  let sharedStopWords = null;

  if (root && root.OnKoc && Array.isArray(root.OnKoc.stopWords)) {
    sharedStopWords = root.OnKoc.stopWords;
  } else if (root && Array.isArray(root.ONKOC_STOP_WORDS)) {
    sharedStopWords = root.ONKOC_STOP_WORDS;
  } else if (typeof require === "function" && typeof module !== "undefined" && module.exports) {
    try {
      const intentsModule = require("./intents.js");
      if (intentsModule && Array.isArray(intentsModule.stopWords)) {
        sharedStopWords = intentsModule.stopWords;
      }
    } catch (_err) {
      sharedStopWords = null;
    }
  }

  const api = factory(sharedStopWords);

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (root) {
    root.OnKoc = root.OnKoc || {};
    root.OnKoc.version = "0.4.0";
    root.OnKoc.NeuralIntentClassifier = api.NeuralIntentClassifier;
    root.OnKoc.createClassifier = api.createClassifier;
    root.OnKoc.textUtils = {
      normalizeTurkishText: api.normalizeTurkishText,
      tokenizeText: api.tokenizeText,
      lightTurkishStem: api.lightTurkishStem,
      extractFeatureTokens: api.extractFeatureTokens,
      resolveStopWords: api.resolveStopWords
    };
    // v0.3 geriye uyumluluk global erişimi
    root.NeuralIntentClassifier = api.NeuralIntentClassifier;
  }
})(typeof window !== "undefined" ? window : globalThis, function (injectedStopWords) {
  "use strict";

  const MODEL_VERSION = "0.4.0";

  // intents.js bulunamadığında kullanılan yedek Türkçe etkisiz kelime listesi
  const DEFAULT_STOP_WORDS = [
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

  // Varsayılan hiperparametreler (intents.js v0.4.0 üzerinde doğrulanan dengeli ayarlar)
  const DEFAULT_CONFIG = Object.freeze({
    hiddenSize: 48,
    epochs: 60,
    batchSize: 32,
    learningRate: 0.008,
    lrDecay: 0.004,
    optimizer: "adam", // "adam" | "momentum" | "sgd"
    beta1: 0.9,
    beta2: 0.999,
    epsilon: 1e-8,
    momentum: 0.9,
    dropoutRate: 0.35,
    l2Lambda: 0.0005,
    labelSmoothing: 0.05,
    leakyAlpha: 0.05,
    gradClip: 5.0,
    validationSplit: 0.2,
    earlyStopping: true,
    patience: 12,
    minDelta: 1e-4,
    threshold: 0.38,
    topK: 4,
    maxFeatures: 6000,
    minDocFreq: 1,
    useStemming: true,
    useWordBigrams: true,
    useCharNgrams: true,
    charNgramRange: [3, 4],
    wordWeight: 1.6,
    bigramWeight: 1.3,
    stemWeight: 1.1,
    charWeight: 0.7,
    enableAugmentation: false,
    augmentationRatio: 0.2,
    seed: 42,
    serializePrecision: 5
  });

  // Türkçe -> sade ASCII dönüşüm haritası
  const TURKISH_CHAR_MAP = {
    "ç": "c", "Ç": "c",
    "ğ": "g", "Ğ": "g",
    "ı": "i", "İ": "i", "I": "i",
    "ö": "o", "Ö": "o",
    "ş": "s", "Ş": "s",
    "ü": "u", "Ü": "u",
    "â": "a", "Â": "a",
    "î": "i", "Î": "i",
    "û": "u", "Û": "u"
  };

  // Kısa teknik terimleri (asit, baz, git, 1453 vb.) bozmamak için muhafazakâr ek listesi
  const TR_LIGHT_SUFFIXES = [
    "lari", "leri",
    "lar", "ler",
    "nin", "nun",
    "dan", "den", "tan", "ten",
    "yim", "yum",
    "yor",
    "sin", "sun",
    "dir", "dur"
  ];

  // =========================================================================
  // Yardımcı Sayısal ve Rastgelelik Araçları
  // =========================================================================

  function clampNumber(value, min, max, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  }

  /**
   * Tekrarlanabilir (seed tabanlı) hafif PRNG — Mulberry32.
   */
  function createSeededRandom(seed) {
    let state = (Number(seed) || 42) >>> 0;
    return function nextRandom() {
      state += 0x6D2B79F5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Box-Muller yöntemiyle standart normal dağılımdan sayı üretir.
   */
  function sampleGaussian(rng) {
    let u = 0;
    let v = 0;
    while (u <= 1e-12) u = rng();
    while (v <= 1e-12) v = rng();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  /**
   * Fisher-Yates dizilim karıştırma.
   */
  function shuffleInPlace(array, rng) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }

  /**
   * Float32Array içeriğini belirtilen ondalık basamağa yuvarlayıp düz diziye çevirir.
   */
  function serializeTypedArray(typedArray, precision) {
    const scale = Math.pow(10, precision);
    const out = new Array(typedArray.length);
    for (let i = 0; i < typedArray.length; i++) {
      const val = typedArray[i];
      out[i] = Number.isFinite(val) ? Math.round(val * scale) / scale : 0;
    }
    return out;
  }

  function yieldToEventLoop(customYieldFn) {
    if (typeof customYieldFn === "function") {
      return Promise.resolve(customYieldFn());
    }
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  // =========================================================================
  // Türkçe Metin Ön İşleme ve Özellik Çıkarımı
  // =========================================================================

  function resolveStopWords(customStopWords) {
    if (customStopWords instanceof Set) return customStopWords;
    if (Array.isArray(customStopWords) && customStopWords.length > 0) {
      return new Set(customStopWords.map((word) => normalizeTurkishText(word)).filter(Boolean));
    }
    if (Array.isArray(injectedStopWords) && injectedStopWords.length > 0) {
      return new Set(injectedStopWords.map((word) => normalizeTurkishText(word)).filter(Boolean));
    }
    return new Set(DEFAULT_STOP_WORDS);
  }

  /**
   * Metni küçük harfe indirir, Türkçe karakterleri sadeleştirir ve noktalama işaretlerini temizler.
   */
  function normalizeTurkishText(text) {
    const raw = String(text == null ? "" : text);
    let mapped = "";
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      mapped += Object.prototype.hasOwnProperty.call(TURKISH_CHAR_MAP, ch)
        ? TURKISH_CHAR_MAP[ch]
        : ch;
    }
    return mapped
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Normalize edilmiş Türkçe metni boşluklara göre kelime dizisine böler.
   */
  function tokenizeText(text) {
    const normalized = normalizeTurkishText(text);
    if (!normalized) return [];
    return normalized.split(" ").filter(Boolean);
  }

  /**
   * Uzun kelimeler için muhafazakâr ek kırpma yapar; kısa veya sayısal kelimelere dokunmaz.
   */
  function lightTurkishStem(word) {
    if (!word || word.length <= 4 || /^\d+$/.test(word)) {
      return word;
    }
    for (let i = 0; i < TR_LIGHT_SUFFIXES.length; i++) {
      const suffix = TR_LIGHT_SUFFIXES[i];
      if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
        return word.slice(0, word.length - suffix.length);
      }
    }
    return word;
  }

  /**
   * Öneki belirlenmiş TF-IDF özellik jetonlarını üretir:
   * - `w:` tam kelime
   * - `s:` hafif kök
   * - `b:` kelime ikilisi (bigram)
   * - `c:` kelime sınırlı karakter n-gramı (yazım hatası toleransı)
   */
  function extractFeatureTokens(text, options) {
    const opts = options || {};
    const stopWords = resolveStopWords(opts.stopWords);
    const useStemming = opts.useStemming !== false;
    const useWordBigrams = opts.useWordBigrams !== false;
    const useCharNgrams = opts.useCharNgrams !== false;
    const charRange = Array.isArray(opts.charNgramRange) && opts.charNgramRange.length === 2
      ? opts.charNgramRange
      : [3, 4];

    const tokens = tokenizeText(text);
    if (tokens.length === 0) return [];

    const filtered = tokens.filter((tok) => {
      if (stopWords.has(tok)) return false;
      return tok.length >= 2 || /^\d+$/.test(tok);
    });
    const active = filtered.length > 0 ? filtered : tokens;

    const features = [];

    for (let i = 0; i < active.length; i++) {
      const token = active[i];
      features.push("w:" + token);

      if (useStemming) {
        const stem = lightTurkishStem(token);
        if (stem && stem !== token) {
          features.push("s:" + stem);
        }
      }
    }

    if (useWordBigrams && active.length >= 2) {
      for (let i = 0; i < active.length - 1; i++) {
        features.push("b:" + active[i] + "_" + active[i + 1]);
      }
    }

    if (useCharNgrams) {
      const minN = Math.max(2, Math.floor(charRange[0]));
      const maxN = Math.max(minN, Math.floor(charRange[1]));

      for (let i = 0; i < active.length; i++) {
        const token = active[i];
        if (/^\d+$/.test(token)) {
          features.push("c:#" + token + "#");
          continue;
        }
        if (token.length < 2) continue;

        const padded = "^" + token + "$";
        for (let n = minN; n <= maxN; n++) {
          if (padded.length < n) continue;
          for (let j = 0; j <= padded.length - n; j++) {
            features.push("c:" + padded.slice(j, j + n));
          }
        }
      }
    }

    return features;
  }

  /**
   * Yalnızca eğitim seti için hafif Türkçe yazım hatası üretici (karakter silme / komşu yer değişimi).
   */
  function applyLightTypoNoise(text, rng) {
    const tokens = tokenizeText(text);
    if (tokens.length === 0) return text;

    const candidateIndices = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].length >= 5 && !/^\d+$/.test(tokens[i])) {
        candidateIndices.push(i);
      }
    }
    if (candidateIndices.length === 0) return text;

    const targetIdx = candidateIndices[Math.floor(rng() * candidateIndices.length)];
    const word = tokens[targetIdx];
    const pos = 1 + Math.floor(rng() * (word.length - 2));

    if (rng() < 0.5) {
      tokens[targetIdx] = word.slice(0, pos) + word.slice(pos + 1);
    } else {
      tokens[targetIdx] =
        word.slice(0, pos) + word[pos + 1] + word[pos] + word.slice(pos + 2);
    }
    return tokens.join(" ");
  }

  // =========================================================================
  // Veri Seti Normalizasyonu ve Katmanlı Bölme
  // =========================================================================

  function normalizeSamples(rawSamples) {
    if (!Array.isArray(rawSamples)) return [];
    const rows = [];

    for (let i = 0; i < rawSamples.length; i++) {
      const item = rawSamples[i];
      if (!item) continue;

      // intents.js biçimindeki { id, label, samples: [...] } girdilerini de kabul et
      if (Array.isArray(item.samples) && item.id) {
        const labelText = String(item.label || item.id);
        for (let j = 0; j < item.samples.length; j++) {
          const text = String(item.samples[j] || "").trim();
          if (text) {
            rows.push({
              id: String(item.id),
              label: labelText,
              text
            });
          }
        }
        continue;
      }

      const id = item.id || item.intentId || item.intent;
      const text = String(item.text || item.sample || item.input || "").trim();
      if (id && text) {
        rows.push({
          id: String(id),
          label: String(item.label || id),
          text
        });
      }
    }

    return rows;
  }

  /**
   * Her niyet sınıfının Train ve Validation setinde dengeli temsil edilmesi için katmanlı bölme yapar.
   */
  function stratifiedSplit(rows, valRatio, rng) {
    const ratio = clampNumber(valRatio, 0, 0.5, 0.2);
    const groups = new Map();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!groups.has(row.id)) groups.set(row.id, []);
      groups.get(row.id).push(row);
    }

    const trainRows = [];
    const valRows = [];
    const sortedIds = Array.from(groups.keys()).sort();

    for (let i = 0; i < sortedIds.length; i++) {
      const items = groups.get(sortedIds[i]).slice();
      shuffleInPlace(items, rng);

      let valCount = 0;
      if (ratio > 0 && items.length >= 5) {
        valCount = Math.max(1, Math.round(items.length * ratio));
      } else if (ratio > 0 && items.length >= 3) {
        valCount = 1;
      }

      for (let j = 0; j < items.length; j++) {
        if (j < valCount) valRows.push(items[j]);
        else trainRows.push(items[j]);
      }
    }

    shuffleInPlace(trainRows, rng);
    shuffleInPlace(valRows, rng);

    return { trainRows, valRows };
  }

  // =========================================================================
  // Ana Sinir Ağı Sınıfı
  // =========================================================================

  class NeuralIntentClassifier {
    constructor(config) {
      this.version = MODEL_VERSION;
      this.config = this._sanitizeConfig(config);
      this.stopWords = resolveStopWords(config && config.stopWords);
      this.reset();
    }

    _sanitizeConfig(partial) {
      const merged = Object.assign({}, DEFAULT_CONFIG, partial || {});
      const validOptimizers = ["adam", "momentum", "sgd"];
      const optimizer = validOptimizers.includes(String(merged.optimizer).toLowerCase())
        ? String(merged.optimizer).toLowerCase()
        : DEFAULT_CONFIG.optimizer;

      return {
        hiddenSize: Math.round(clampNumber(merged.hiddenSize, 8, 256, DEFAULT_CONFIG.hiddenSize)),
        epochs: Math.round(clampNumber(merged.epochs, 1, 500, DEFAULT_CONFIG.epochs)),
        batchSize: Math.round(clampNumber(merged.batchSize, 1, 256, DEFAULT_CONFIG.batchSize)),
        learningRate: clampNumber(merged.learningRate, 1e-5, 1.0, DEFAULT_CONFIG.learningRate),
        lrDecay: clampNumber(merged.lrDecay, 0, 0.2, DEFAULT_CONFIG.lrDecay),
        optimizer,
        beta1: clampNumber(merged.beta1, 0.5, 0.999, DEFAULT_CONFIG.beta1),
        beta2: clampNumber(merged.beta2, 0.8, 0.99999, DEFAULT_CONFIG.beta2),
        epsilon: clampNumber(merged.epsilon, 1e-12, 1e-4, DEFAULT_CONFIG.epsilon),
        momentum: clampNumber(merged.momentum, 0, 0.99, DEFAULT_CONFIG.momentum),
        dropoutRate: clampNumber(merged.dropoutRate, 0, 0.8, DEFAULT_CONFIG.dropoutRate),
        l2Lambda: clampNumber(merged.l2Lambda, 0, 0.1, DEFAULT_CONFIG.l2Lambda),
        labelSmoothing: clampNumber(merged.labelSmoothing, 0, 0.3, DEFAULT_CONFIG.labelSmoothing),
        leakyAlpha: clampNumber(merged.leakyAlpha, 0, 0.5, DEFAULT_CONFIG.leakyAlpha),
        gradClip: clampNumber(merged.gradClip, 0.1, 100, DEFAULT_CONFIG.gradClip),
        validationSplit: clampNumber(merged.validationSplit, 0, 0.45, DEFAULT_CONFIG.validationSplit),
        earlyStopping: merged.earlyStopping !== false,
        patience: Math.round(clampNumber(merged.patience, 1, 100, DEFAULT_CONFIG.patience)),
        minDelta: clampNumber(merged.minDelta, 0, 0.1, DEFAULT_CONFIG.minDelta),
        threshold: clampNumber(merged.threshold, 0.05, 0.98, DEFAULT_CONFIG.threshold),
        topK: Math.round(clampNumber(merged.topK, 1, 10, DEFAULT_CONFIG.topK)),
        maxFeatures: Math.round(clampNumber(merged.maxFeatures, 200, 20000, DEFAULT_CONFIG.maxFeatures)),
        minDocFreq: Math.round(clampNumber(merged.minDocFreq, 1, 20, DEFAULT_CONFIG.minDocFreq)),
        useStemming: merged.useStemming !== false,
        useWordBigrams: merged.useWordBigrams !== false,
        useCharNgrams: merged.useCharNgrams !== false,
        charNgramRange: Array.isArray(merged.charNgramRange) && merged.charNgramRange.length === 2
          ? [
              Math.round(clampNumber(merged.charNgramRange[0], 2, 5, 3)),
              Math.round(clampNumber(merged.charNgramRange[1], 2, 6, 4))
            ]
          : [3, 4],
        wordWeight: clampNumber(merged.wordWeight, 0.1, 5.0, DEFAULT_CONFIG.wordWeight),
        bigramWeight: clampNumber(merged.bigramWeight, 0.1, 5.0, DEFAULT_CONFIG.bigramWeight),
        stemWeight: clampNumber(merged.stemWeight, 0.1, 5.0, DEFAULT_CONFIG.stemWeight),
        charWeight: clampNumber(merged.charWeight, 0.1, 5.0, DEFAULT_CONFIG.charWeight),
        enableAugmentation: Boolean(merged.enableAugmentation),
        augmentationRatio: clampNumber(merged.augmentationRatio, 0, 1.0, DEFAULT_CONFIG.augmentationRatio),
        seed: Math.round(Number(merged.seed) || DEFAULT_CONFIG.seed),
        serializePrecision: Math.round(clampNumber(merged.serializePrecision, 2, 10, DEFAULT_CONFIG.serializePrecision))
      };
    }

    setConfig(partialConfig) {
      if (!partialConfig || typeof partialConfig !== "object") return this.config;
      this.config = this._sanitizeConfig(Object.assign({}, this.config, partialConfig));
      if (partialConfig.stopWords) {
        this.stopWords = resolveStopWords(partialConfig.stopWords);
      }
      return this.config;
    }

    reset() {
      this.vocab = [];
      this.vocabMap = new Map();
      this.idf = new Float32Array(0);
      this.labels = [];
      this.labelNames = {};
      this.labelIndex = new Map();

      this.inputSize = 0;
      this.hiddenSize = this.config.hiddenSize;
      this.outputSize = 0;

      this.W1 = new Float32Array(0);
      this.b1 = new Float32Array(0);
      this.W2 = new Float32Array(0);
      this.b2 = new Float32Array(0);

      this.optState = null;
      this.adamStep = 0;

      this.history = [];
      this.lastMetrics = null;
      this.isTrained = false;
      this.trainingSamplesCount = 0;
      this.validationSamplesCount = 0;
      this.bestEpoch = 0;
      this.stoppedEarly = false;
      this._cancelRequested = false;
    }

    cancelTraining() {
      this._cancelRequested = true;
    }

    // -----------------------------------------------------------------------
    // Sözlük (Vocabulary) ve TF-IDF Vektörleştirme
    // -----------------------------------------------------------------------

    _extract(text) {
      return extractFeatureTokens(text, {
        stopWords: this.stopWords,
        useStemming: this.config.useStemming,
        useWordBigrams: this.config.useWordBigrams,
        useCharNgrams: this.config.useCharNgrams,
        charNgramRange: this.config.charNgramRange
      });
    }

    _getFeatureTypeWeight(feature) {
      const prefix = feature.slice(0, 2);
      if (prefix === "w:") return this.config.wordWeight;
      if (prefix === "b:") return this.config.bigramWeight;
      if (prefix === "s:") return this.config.stemWeight;
      return this.config.charWeight;
    }

    /**
     * Eğitim örneklerinden sınıf listesini, özellik sözlüğünü ve düzeltilmiş IDF ağırlıklarını üretir.
     */
    buildVocabulary(rawSamples, options) {
      const opts = options || {};
      const rows = normalizeSamples(rawSamples);
      if (rows.length === 0) {
        throw new Error("Sözlük oluşturmak için en az bir geçerli eğitim örneği gerekiyor.");
      }

      const maxFeatures = Math.round(
        clampNumber(opts.maxFeatures, 100, 20000, this.config.maxFeatures)
      );
      const minDocFreq = Math.round(
        clampNumber(opts.minDocFreq, 1, 20, this.config.minDocFreq)
      );

      // Sınıf etiketleri (deterministik sıralama)
      const labelSet = new Map();
      const docFreq = new Map();

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (!labelSet.has(row.id)) {
          labelSet.set(row.id, row.label || row.id);
        }

        const uniqueFeats = new Set(this._extract(row.text));
        uniqueFeats.forEach((feat) => {
          docFreq.set(feat, (docFreq.get(feat) || 0) + 1);
        });
      }

      this.labels = Array.from(labelSet.keys()).sort();
      this.labelNames = {};
      this.labelIndex = new Map();
      for (let i = 0; i < this.labels.length; i++) {
        const id = this.labels[i];
        this.labelNames[id] = labelSet.get(id);
        this.labelIndex.set(id, i);
      }

      // Sözlük sınırına takılırken kelime/kök/ikili özellikler karakter n-gramlarından önce korunur
      const typePriority = { w: 0, s: 1, b: 2, c: 3 };
      const candidates = [];
      docFreq.forEach((freq, feat) => {
        if (freq >= minDocFreq || feat.startsWith("w:")) {
          candidates.push([feat, freq]);
        }
      });

      candidates.sort((a, b) => {
        const aCommon = a[1] >= 2 ? 0 : 1;
        const bCommon = b[1] >= 2 ? 0 : 1;
        if (aCommon !== bCommon) return aCommon - bCommon;

        const pa = Object.prototype.hasOwnProperty.call(typePriority, a[0][0])
          ? typePriority[a[0][0]]
          : 4;
        const pb = Object.prototype.hasOwnProperty.call(typePriority, b[0][0])
          ? typePriority[b[0][0]]
          : 4;
        if (aCommon === 1 && pa !== pb) return pa - pb;

        if (b[1] !== a[1]) return b[1] - a[1];
        return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
      });

      const selected = candidates.slice(0, maxFeatures);
      const totalDocs = rows.length;

      this.vocab = new Array(selected.length);
      this.vocabMap = new Map();
      this.idf = new Float32Array(selected.length);

      for (let i = 0; i < selected.length; i++) {
        const feat = selected[i][0];
        const freq = selected[i][1];
        this.vocab[i] = feat;
        this.vocabMap.set(feat, i);
        this.idf[i] = Math.log((1 + totalDocs) / (1 + freq)) + 1.0;
      }

      this.inputSize = this.vocab.length;
      this.outputSize = this.labels.length;

      return {
        vocabSize: this.inputSize,
        intentCount: this.outputSize,
        labels: this.labels.slice()
      };
    }

    /**
     * Önceden çıkarılmış özellik listesinden L2-normalize seyrek TF-IDF vektörü üretir.
     */
    vectorizeFromFeatures(features) {
      if (!Array.isArray(features) || features.length === 0 || this.vocabMap.size === 0) {
        return { indices: new Int32Array(0), values: new Float32Array(0) };
      }

      const counts = new Map();
      for (let i = 0; i < features.length; i++) {
        const feat = features[i];
        const idx = this.vocabMap.get(feat);
        if (idx === undefined) continue;
        const prev = counts.get(idx);
        if (prev) {
          prev.count += 1;
        } else {
          counts.set(idx, { count: 1, weight: this._getFeatureTypeWeight(feat) });
        }
      }

      const size = counts.size;
      if (size === 0) {
        return { indices: new Int32Array(0), values: new Float32Array(0) };
      }

      const indices = new Int32Array(size);
      const values = new Float32Array(size);
      let normSq = 0;
      let cursor = 0;

      counts.forEach((entry, idx) => {
        const tf = 1.0 + Math.log(entry.count);
        const val = tf * this.idf[idx] * entry.weight;
        indices[cursor] = idx;
        values[cursor] = val;
        normSq += val * val;
        cursor += 1;
      });

      if (normSq > 0) {
        const invNorm = 1.0 / Math.sqrt(normSq);
        for (let i = 0; i < size; i++) {
          values[i] *= invNorm;
        }
      }

      return { indices, values };
    }

    vectorize(text) {
      return this.vectorizeFromFeatures(this._extract(text));
    }

    // -----------------------------------------------------------------------
    // Ağırlık Başlatma ve Optimize Edici Durumu
    // -----------------------------------------------------------------------

    /**
     * Leaky ReLU için He başlatması ile ağırlık matrislerini düz Float32Array olarak kurar.
     */
    initWeights(inputSize, hiddenSize, outputSize, seed) {
      const inSz = Math.max(1, Math.round(inputSize || this.inputSize));
      const hidSz = Math.max(1, Math.round(hiddenSize || this.config.hiddenSize));
      const outSz = Math.max(1, Math.round(outputSize || this.outputSize));

      this.inputSize = inSz;
      this.hiddenSize = hidSz;
      this.outputSize = outSz;

      const rng = createSeededRandom(seed !== undefined ? seed : this.config.seed);

      const scale1 = Math.sqrt(2.0 / inSz);
      const scale2 = Math.sqrt(2.0 / hidSz);

      this.W1 = new Float32Array(inSz * hidSz);
      this.b1 = new Float32Array(hidSz);
      this.W2 = new Float32Array(hidSz * outSz);
      this.b2 = new Float32Array(outSz);

      for (let i = 0; i < this.W1.length; i++) {
        this.W1[i] = sampleGaussian(rng) * scale1;
      }
      for (let i = 0; i < this.W2.length; i++) {
        this.W2[i] = sampleGaussian(rng) * scale2;
      }

      this._initOptimizerState();
      this.adamStep = 0;
    }

    _initOptimizerState() {
      const w1Len = this.W1.length;
      const b1Len = this.b1.length;
      const w2Len = this.W2.length;
      const b2Len = this.b2.length;

      this.optState = {
        mW1: new Float32Array(w1Len),
        vW1: new Float32Array(w1Len),
        mb1: new Float32Array(b1Len),
        vb1: new Float32Array(b1Len),
        mW2: new Float32Array(w2Len),
        vW2: new Float32Array(w2Len),
        mb2: new Float32Array(b2Len),
        vb2: new Float32Array(b2Len)
      };
    }

    _createGradientBuffer() {
      return {
        dW1: new Float32Array(this.W1.length),
        db1: new Float32Array(this.b1.length),
        dW2: new Float32Array(this.W2.length),
        db2: new Float32Array(this.b2.length)
      };
    }

    _clearGradientBuffer(gradState) {
      gradState.dW1.fill(0);
      gradState.db1.fill(0);
      gradState.dW2.fill(0);
      gradState.db2.fill(0);
    }

    // -----------------------------------------------------------------------
    // İleri Yayılım (Forward) ve Geri Yayılım (Backward)
    // -----------------------------------------------------------------------

    /**
     * Seyrek girdi vektörü üzerinde ileri yayılım yapar (Leaky ReLU + isteğe bağlı Dropout + Softmax).
     */
    forward(sparseVec, options) {
      const opts = options || {};
      const training = Boolean(opts.training);
      const dropoutRate = opts.dropoutRate !== undefined ? opts.dropoutRate : this.config.dropoutRate;
      const rng = opts.rng || Math.random;
      const alpha = this.config.leakyAlpha;

      const H = this.hiddenSize;
      const C = this.outputSize;

      const hiddenPre = new Float32Array(H);
      hiddenPre.set(this.b1);

      const indices = sparseVec && sparseVec.indices ? sparseVec.indices : [];
      const values = sparseVec && sparseVec.values ? sparseVec.values : [];

      for (let i = 0; i < indices.length; i++) {
        const val = values[i];
        const rowOffset = indices[i] * H;
        for (let h = 0; h < H; h++) {
          hiddenPre[h] += val * this.W1[rowOffset + h];
        }
      }

      const hiddenAct = new Float32Array(H);
      let dropoutMask = null;
      const useDropout = training && dropoutRate > 0;
      const keepProb = 1.0 - dropoutRate;
      const invKeep = useDropout ? 1.0 / keepProb : 1.0;

      if (useDropout) {
        dropoutMask = new Float32Array(H);
      }

      for (let h = 0; h < H; h++) {
        const pre = hiddenPre[h];
        let act = pre > 0 ? pre : alpha * pre;
        if (useDropout) {
          const m = rng() < keepProb ? invKeep : 0.0;
          dropoutMask[h] = m;
          act *= m;
        }
        hiddenAct[h] = act;
      }

      const logits = new Float32Array(C);
      logits.set(this.b2);

      for (let h = 0; h < H; h++) {
        const act = hiddenAct[h];
        if (act === 0) continue;
        const rowOffset = h * C;
        for (let c = 0; c < C; c++) {
          logits[c] += act * this.W2[rowOffset + c];
        }
      }

      // Sayısal kararlılık için max çıkarılmış Softmax
      let maxLogit = -Infinity;
      for (let c = 0; c < C; c++) {
        if (logits[c] > maxLogit) maxLogit = logits[c];
      }

      const probs = new Float32Array(C);
      let expSum = 0;
      for (let c = 0; c < C; c++) {
        const e = Math.exp(logits[c] - maxLogit);
        probs[c] = e;
        expSum += e;
      }

      if (expSum > 0) {
        const invSum = 1.0 / expSum;
        for (let c = 0; c < C; c++) {
          probs[c] *= invSum;
        }
      }

      return {
        sparseVec,
        hiddenPre,
        hiddenAct,
        dropoutMask,
        logits,
        probs
      };
    }

    /**
     * Softmax çapraz entropi (+ Label Smoothing) gradyanını geriye yayar.
     * - `accumulate: true` verilirse gradyanları `gradState` içinde biriktirir (mini-batch modu).
     * - Aksi hâlde ağırlıkları hemen günceller (tekil örnek / 'Düzelt' modu).
     */
    backward(cache, targetIndex, learningRate, options) {
      const opts = options || {};
      const lr = learningRate !== undefined ? learningRate : this.config.learningRate;
      const smoothing = opts.labelSmoothing !== undefined ? opts.labelSmoothing : this.config.labelSmoothing;
      const alpha = this.config.leakyAlpha;
      const H = this.hiddenSize;
      const C = this.outputSize;

      const smoothBase = smoothing / C;
      const dLogits = new Float32Array(C);

      for (let c = 0; c < C; c++) {
        const target = c === targetIndex ? 1.0 - smoothing + smoothBase : smoothBase;
        dLogits[c] = cache.probs[c] - target;
      }

      const dHidden = new Float32Array(H);
      for (let h = 0; h < H; h++) {
        const rowOffset = h * C;
        let gradSum = 0;
        for (let c = 0; c < C; c++) {
          gradSum += dLogits[c] * this.W2[rowOffset + c];
        }
        if (cache.dropoutMask !== null) {
          gradSum *= cache.dropoutMask[h];
        }
        dHidden[h] = gradSum * (cache.hiddenPre[h] > 0 ? 1.0 : alpha);
      }

      const indices = cache.sparseVec && cache.sparseVec.indices ? cache.sparseVec.indices : [];
      const values = cache.sparseVec && cache.sparseVec.values ? cache.sparseVec.values : [];

      if (opts.accumulate && opts.gradState) {
        const gs = opts.gradState;

        for (let c = 0; c < C; c++) {
          gs.db2[c] += dLogits[c];
        }

        for (let h = 0; h < H; h++) {
          const act = cache.hiddenAct[h];
          if (act === 0) continue;
          const rowOffset = h * C;
          for (let c = 0; c < C; c++) {
            gs.dW2[rowOffset + c] += act * dLogits[c];
          }
        }

        for (let h = 0; h < H; h++) {
          gs.db1[h] += dHidden[h];
        }

        for (let i = 0; i < indices.length; i++) {
          const val = values[i];
          const rowOffset = indices[i] * H;
          for (let h = 0; h < H; h++) {
            gs.dW1[rowOffset + h] += val * dHidden[h];
          }
        }

        return -Math.log(Math.max(cache.probs[targetIndex], 1e-12));
      }

      // Tekil örnek doğrudan güncelleme (ör. Düzelt butonu veya doğrudan API çağrısı)
      if (!this.optState) this._initOptimizerState();
      const gradState = this._createGradientBuffer();
      this.backward(cache, targetIndex, lr, {
        accumulate: true,
        gradState,
        labelSmoothing: smoothing
      });
      this._applyGradients(gradState, 1, lr);

      return -Math.log(Math.max(cache.probs[targetIndex], 1e-12));
    }

    _applyGradients(gradState, batchSize, lr) {
      const invBatch = 1.0 / Math.max(1, batchSize);
      const l2 = this.config.l2Lambda;
      const clip = this.config.gradClip;
      const opt = this.config.optimizer;
      const s = this.optState;

      // Toplam L2 gradyan normuna göre kırpma (gradyan patlamasına karşı koruma)
      let normSq = 0;
      const arrays = [gradState.dW1, gradState.db1, gradState.dW2, gradState.db2];
      for (let a = 0; a < arrays.length; a++) {
        const arr = arrays[a];
        for (let i = 0; i < arr.length; i++) {
          const g = arr[i] * invBatch;
          normSq += g * g;
        }
      }
      const totalNorm = Math.sqrt(normSq);
      const clipScale = totalNorm > clip ? clip / totalNorm : 1.0;
      const effScale = invBatch * clipScale;

      if (opt === "adam") {
        this.adamStep += 1;
        const b1 = this.config.beta1;
        const b2 = this.config.beta2;
        const eps = this.config.epsilon;
        const oneMinusB1 = 1.0 - b1;
        const oneMinusB2 = 1.0 - b2;
        const invBc1 = 1.0 / (1.0 - Math.pow(b1, this.adamStep));
        const invBc2 = 1.0 / (1.0 - Math.pow(b2, this.adamStep));

        this._stepAdam(this.W1, gradState.dW1, s.mW1, s.vW1, effScale, l2, lr, b1, oneMinusB1, b2, oneMinusB2, invBc1, invBc2, eps);
        this._stepAdam(this.b1, gradState.db1, s.mb1, s.vb1, effScale, 0, lr, b1, oneMinusB1, b2, oneMinusB2, invBc1, invBc2, eps);
        this._stepAdam(this.W2, gradState.dW2, s.mW2, s.vW2, effScale, l2, lr, b1, oneMinusB1, b2, oneMinusB2, invBc1, invBc2, eps);
        this._stepAdam(this.b2, gradState.db2, s.mb2, s.vb2, effScale, 0, lr, b1, oneMinusB1, b2, oneMinusB2, invBc1, invBc2, eps);
      } else if (opt === "momentum") {
        const mom = this.config.momentum;
        this._stepMomentum(this.W1, gradState.dW1, s.mW1, effScale, l2, lr, mom);
        this._stepMomentum(this.b1, gradState.db1, s.mb1, effScale, 0, lr, mom);
        this._stepMomentum(this.W2, gradState.dW2, s.mW2, effScale, l2, lr, mom);
        this._stepMomentum(this.b2, gradState.db2, s.mb2, effScale, 0, lr, mom);
      } else {
        this._stepSGD(this.W1, gradState.dW1, effScale, l2, lr);
        this._stepSGD(this.b1, gradState.db1, effScale, 0, lr);
        this._stepSGD(this.W2, gradState.dW2, effScale, l2, lr);
        this._stepSGD(this.b2, gradState.db2, effScale, 0, lr);
      }
    }

    _stepAdam(params, grads, m, v, effScale, l2, lr, b1, oneMinusB1, b2, oneMinusB2, invBc1, invBc2, eps) {
      for (let i = 0; i < params.length; i++) {
        const p = params[i];
        const g = grads[i] * effScale + (l2 > 0 ? l2 * p : 0);
        const mi = b1 * m[i] + oneMinusB1 * g;
        const vi = b2 * v[i] + oneMinusB2 * g * g;
        m[i] = mi;
        v[i] = vi;
        const mHat = mi * invBc1;
        const vHat = vi * invBc2;
        params[i] = p - lr * (mHat / (Math.sqrt(vHat) + eps));
      }
    }

    _stepMomentum(params, grads, velocity, effScale, l2, lr, momentum) {
      for (let i = 0; i < params.length; i++) {
        const p = params[i];
        const g = grads[i] * effScale + (l2 > 0 ? l2 * p : 0);
        const vi = momentum * velocity[i] + g;
        velocity[i] = vi;
        params[i] = p - lr * vi;
      }
    }

    _stepSGD(params, grads, effScale, l2, lr) {
      for (let i = 0; i < params.length; i++) {
        const p = params[i];
        const g = grads[i] * effScale + (l2 > 0 ? l2 * p : 0);
        params[i] = p - lr * g;
      }
    }

    _snapshotWeights() {
      return {
        W1: new Float32Array(this.W1),
        b1: new Float32Array(this.b1),
        W2: new Float32Array(this.W2),
        b2: new Float32Array(this.b2)
      };
    }

    _restoreWeights(snapshot) {
      if (!snapshot) return;
      this.W1.set(snapshot.W1);
      this.b1.set(snapshot.b1);
      this.W2.set(snapshot.W2);
      this.b2.set(snapshot.b2);
    }

    // -----------------------------------------------------------------------
    // Veri Hazırlığı ve Değerlendirme Yardımcıları
    // -----------------------------------------------------------------------

    _prepareTrainingContext(rawSamples, options) {
      const opts = options || {};
      if (opts.config) this.setConfig(opts.config);
      if (opts.stopWords) this.stopWords = resolveStopWords(opts.stopWords);

      const allRows = normalizeSamples(rawSamples);
      if (allRows.length < 2) {
        throw new Error("Eğitim için en az 2 geçerli örnek gerekiyor.");
      }

      const seed = opts.seed !== undefined ? Number(opts.seed) : this.config.seed;
      const rng = createSeededRandom(seed);
      const valRatio = opts.validationSplit !== undefined
        ? Number(opts.validationSplit)
        : this.config.validationSplit;

      const split = stratifiedSplit(allRows, valRatio, rng);
      const trainRows = split.trainRows;
      const valRows = split.valRows;

      // Sızıntıyı önlemek için sözlük ve IDF yalnızca Train setinden öğrenilir
      this.buildVocabulary(trainRows, {
        maxFeatures: this.config.maxFeatures,
        minDocFreq: this.config.minDocFreq
      });
      this.initWeights(this.inputSize, this.config.hiddenSize, this.outputSize, seed);

      // İsteğe bağlı Türkçe yazım hatası çoğaltma (yalnızca Train setinde)
      const expandedTrain = trainRows.slice();
      if (this.config.enableAugmentation && this.config.augmentationRatio > 0) {
        const augCount = Math.round(trainRows.length * this.config.augmentationRatio);
        for (let i = 0; i < augCount; i++) {
          const src = trainRows[Math.floor(rng() * trainRows.length)];
          const noisy = applyLightTypoNoise(src.text, rng);
          if (noisy && noisy !== src.text) {
            expandedTrain.push({
              id: src.id,
              label: src.label,
              text: noisy
            });
          }
        }
      }

      const encodeRows = (rows) => {
        const out = [];
        for (let i = 0; i < rows.length; i++) {
          const labelIdx = this.labelIndex.get(rows[i].id);
          if (labelIdx === undefined) continue;
          out.push({
            id: rows[i].id,
            vec: this.vectorize(rows[i].text),
            labelIdx
          });
        }
        return out;
      };

      const trainData = encodeRows(expandedTrain);
      const valData = encodeRows(valRows);

      return {
        rng,
        trainData,
        valData,
        epochs: Math.round(clampNumber(opts.epochs, 1, 500, this.config.epochs)),
        batchSize: Math.round(clampNumber(opts.batchSize, 1, 256, this.config.batchSize)),
        baseLr: clampNumber(opts.learningRate, 1e-5, 1.0, this.config.learningRate),
        earlyStopping: opts.earlyStopping !== undefined
          ? Boolean(opts.earlyStopping)
          : this.config.earlyStopping,
        patience: Math.round(clampNumber(opts.patience, 1, 100, this.config.patience)),
        minDelta: clampNumber(opts.minDelta, 0, 0.1, this.config.minDelta),
        valRows
      };
    }

    _evaluateEncoded(dataset) {
      if (!dataset || dataset.length === 0) {
        return { loss: 0, accuracy: 0, total: 0, correct: 0 };
      }

      let lossSum = 0;
      let correct = 0;
      const C = this.outputSize;

      for (let i = 0; i < dataset.length; i++) {
        const item = dataset[i];
        const out = this.forward(item.vec, { training: false });
        const prob = Math.max(out.probs[item.labelIdx], 1e-12);
        lossSum += -Math.log(prob);

        let predIdx = 0;
        let maxProb = out.probs[0];
        for (let c = 1; c < C; c++) {
          if (out.probs[c] > maxProb) {
            maxProb = out.probs[c];
            predIdx = c;
          }
        }
        if (predIdx === item.labelIdx) correct += 1;
      }

      return {
        loss: lossSum / dataset.length,
        accuracy: correct / dataset.length,
        total: dataset.length,
        correct
      };
    }

    _runEpoch(ctx, epoch, gradState, order) {
      shuffleInPlace(order, ctx.rng);

      const lr = ctx.baseLr / (1.0 + this.config.lrDecay * (epoch - 1));
      const bs = ctx.batchSize;

      for (let start = 0; start < order.length; start += bs) {
        const end = Math.min(order.length, start + bs);
        this._clearGradientBuffer(gradState);

        for (let p = start; p < end; p++) {
          const item = ctx.trainData[order[p]];
          const cache = this.forward(item.vec, {
            training: true,
            dropoutRate: this.config.dropoutRate,
            rng: ctx.rng
          });
          this.backward(cache, item.labelIdx, lr, {
            accumulate: true,
            gradState
          });
        }

        this._applyGradients(gradState, end - start, lr);
      }

      const trainEval = this._evaluateEncoded(ctx.trainData);
      const valEval = ctx.valData.length > 0
        ? this._evaluateEncoded(ctx.valData)
        : trainEval;

      return {
        epoch,
        totalEpochs: ctx.epochs,
        trainLoss: trainEval.loss,
        trainAcc: trainEval.accuracy,
        valLoss: valEval.loss,
        valAcc: valEval.accuracy,
        lr
      };
    }

    _finalizeTraining(ctx, startedAt, bestState, stoppedEarly) {
      if (bestState.snapshot) {
        this._restoreWeights(bestState.snapshot);
      }

      const finalTrain = this._evaluateEncoded(ctx.trainData);
      const finalValReport = ctx.valRows.length > 0 ? this.evaluate(ctx.valRows) : null;

      this.isTrained = true;
      this.trainingSamplesCount = ctx.trainData.length;
      this.validationSamplesCount = ctx.valData.length;
      this.bestEpoch = bestState.epoch;
      this.stoppedEarly = stoppedEarly;

      this.lastMetrics = {
        trainLoss: finalTrain.loss,
        trainAcc: finalTrain.accuracy,
        valLoss: finalValReport ? finalValReport.loss : finalTrain.loss,
        valAcc: finalValReport ? finalValReport.accuracy : finalTrain.accuracy,
        macroF1: finalValReport ? finalValReport.macroF1 : finalTrain.accuracy,
        bestEpoch: bestState.epoch,
        totalEpochsRan: this.history.length,
        stoppedEarly,
        elapsedMs: Date.now() - startedAt,
        confusionTop: finalValReport ? finalValReport.confusionTop : []
      };

      return {
        metrics: Object.assign({}, this.lastMetrics),
        history: this.history.slice(),
        summary: this.getSummary(),
        evaluation: finalValReport
      };
    }

    // -----------------------------------------------------------------------
    // Eğitim (Asenkron ve Senkron)
    // -----------------------------------------------------------------------

    /**
     * Arayüzü kilitlemeden epoch bazlı asenkron eğitim yapar.
     * `options.onEpoch` ve `options.shouldCancel` geri çağrılarıyla canlı grafik ve iptal desteklenir.
     */
    async trainAsync(rawSamples, options) {
      const opts = options || {};
      const startedAt = Date.now();
      this._cancelRequested = false;
      this.history = [];

      const ctx = this._prepareTrainingContext(rawSamples, opts);
      const gradState = this._createGradientBuffer();
      const order = new Array(ctx.trainData.length);
      for (let i = 0; i < order.length; i++) order[i] = i;

      const bestState = {
        valLoss: Infinity,
        valAcc: -1,
        epoch: 0,
        snapshot: null
      };

      let noImproveCount = 0;
      let stoppedEarly = false;

      for (let epoch = 1; epoch <= ctx.epochs; epoch++) {
        if (this._cancelRequested || (typeof opts.shouldCancel === "function" && opts.shouldCancel())) {
          stoppedEarly = true;
          break;
        }

        const metrics = this._runEpoch(ctx, epoch, gradState, order);
        const improved =
          metrics.valLoss < bestState.valLoss - ctx.minDelta ||
          (Math.abs(metrics.valLoss - bestState.valLoss) <= ctx.minDelta &&
            metrics.valAcc > bestState.valAcc);

        if (improved) {
          bestState.valLoss = metrics.valLoss;
          bestState.valAcc = metrics.valAcc;
          bestState.epoch = epoch;
          bestState.snapshot = this._snapshotWeights();
          noImproveCount = 0;
        } else {
          noImproveCount += 1;
        }

        metrics.bestEpoch = bestState.epoch;
        metrics.bestValLoss = bestState.valLoss;
        metrics.bestValAcc = bestState.valAcc;
        metrics.elapsedMs = Date.now() - startedAt;
        metrics.stoppedEarly = false;

        this.history.push(metrics);

        if (typeof opts.onEpoch === "function") {
          opts.onEpoch(Object.assign({}, metrics));
        }

        if (ctx.earlyStopping && ctx.valData.length > 0 && noImproveCount >= ctx.patience) {
          stoppedEarly = true;
          metrics.stoppedEarly = true;
          break;
        }

        await yieldToEventLoop(opts.yieldFn);
      }

      return this._finalizeTraining(ctx, startedAt, bestState, stoppedEarly);
    }

    /**
     * Birim testleri veya hızlı Node/CLI çalıştırmaları için senkron eğitim.
     */
    trainSync(rawSamples, options) {
      const opts = options || {};
      const startedAt = Date.now();
      this.history = [];

      const ctx = this._prepareTrainingContext(rawSamples, opts);
      const gradState = this._createGradientBuffer();
      const order = new Array(ctx.trainData.length);
      for (let i = 0; i < order.length; i++) order[i] = i;

      const bestState = {
        valLoss: Infinity,
        valAcc: -1,
        epoch: 0,
        snapshot: null
      };

      let noImproveCount = 0;
      let stoppedEarly = false;

      for (let epoch = 1; epoch <= ctx.epochs; epoch++) {
        const metrics = this._runEpoch(ctx, epoch, gradState, order);
        const improved =
          metrics.valLoss < bestState.valLoss - ctx.minDelta ||
          (Math.abs(metrics.valLoss - bestState.valLoss) <= ctx.minDelta &&
            metrics.valAcc > bestState.valAcc);

        if (improved) {
          bestState.valLoss = metrics.valLoss;
          bestState.valAcc = metrics.valAcc;
          bestState.epoch = epoch;
          bestState.snapshot = this._snapshotWeights();
          noImproveCount = 0;
        } else {
          noImproveCount += 1;
        }

        metrics.bestEpoch = bestState.epoch;
        metrics.bestValLoss = bestState.valLoss;
        metrics.bestValAcc = bestState.valAcc;
        metrics.elapsedMs = Date.now() - startedAt;
        metrics.stoppedEarly = false;

        this.history.push(metrics);

        if (typeof opts.onEpoch === "function") {
          opts.onEpoch(Object.assign({}, metrics));
        }

        if (ctx.earlyStopping && ctx.valData.length > 0 && noImproveCount >= ctx.patience) {
          stoppedEarly = true;
          metrics.stoppedEarly = true;
          break;
        }
      }

      return this._finalizeTraining(ctx, startedAt, bestState, stoppedEarly);
    }

    // -----------------------------------------------------------------------
    // Tahmin, Canlı Düzeltme ve Değerlendirme
    // -----------------------------------------------------------------------

    /**
     * Girilen metin için en olası niyeti, güven skorunu ve Top-K olasılık dağılımını döndürür.
     */
    predict(text, options) {
      const opts = options || {};
      const threshold = opts.threshold !== undefined
        ? clampNumber(opts.threshold, 0.01, 0.99, this.config.threshold)
        : this.config.threshold;
      const topKLimit = Math.round(clampNumber(opts.topK, 1, 10, this.config.topK));

      if (!this.isTrained || this.outputSize === 0 || this.inputSize === 0) {
        return {
          intentId: null,
          label: "Model eğitilmedi",
          confidence: 0,
          isFallback: true,
          threshold,
          topK: [],
          probs: [],
          features: [],
          hiddenAct: [],
          logits: []
        };
      }

      const features = this._extract(text);
      const vec = this.vectorizeFromFeatures(features);
      if (vec.indices.length === 0) {
        return {
          intentId: null,
          label: "Anlaşılamadı",
          confidence: 0,
          isFallback: true,
          threshold,
          topK: [],
          probs: Array.from(new Float32Array(this.outputSize)),
          features,
          hiddenAct: Array.from(new Float32Array(this.hiddenSize)),
          logits: Array.from(new Float32Array(this.outputSize))
        };
      }

      const out = this.forward(vec, { training: false });
      const ranked = new Array(this.outputSize);

      for (let c = 0; c < this.outputSize; c++) {
        const id = this.labels[c];
        ranked[c] = {
          id,
          label: this.labelNames[id] || id,
          score: out.probs[c]
        };
      }

      ranked.sort((a, b) => b.score - a.score);
      const best = ranked[0];
      const isFallback = !best || best.score < threshold;

      return {
        intentId: isFallback ? null : best.id,
        rawIntentId: best ? best.id : null,
        label: best ? best.label : "Bilinmiyor",
        confidence: best ? best.score : 0,
        isFallback,
        threshold,
        topK: ranked.slice(0, topKLimit),
        probs: Array.from(out.probs),
        features,
        hiddenAct: Array.from(out.hiddenAct),
        logits: Array.from(out.logits)
      };
    }

    /**
     * 'Düzelt' butonu için düşük öğrenme oranıyla anlık ince ayar (incremental fine-tune).
     * Yeni bir sınıf eklenmişse tam yeniden eğitim gerektiğini belirten sonuç döndürür.
     */
    fineTuneExample(text, intentId, options) {
      const opts = options || {};
      if (!this.isTrained) {
        return { ok: false, reason: "model_not_trained" };
      }

      const targetIdx = this.labelIndex.get(String(intentId));
      if (targetIdx === undefined) {
        return { ok: false, reason: "unknown_intent_needs_retrain" };
      }

      const vec = this.vectorize(text);
      if (vec.indices.length === 0) {
        return { ok: false, reason: "no_known_features_needs_retrain" };
      }

      const steps = Math.round(clampNumber(opts.steps, 1, 15, 4));
      const lr = clampNumber(opts.learningRate, 1e-5, 0.1, this.config.learningRate * 0.5);
      const replaySamples = normalizeSamples(opts.replaySamples || []);
      const beforePred = this.predict(text);

      for (let step = 0; step < steps; step++) {
        const cache = this.forward(vec, { training: false });
        this.backward(cache, targetIdx, lr, { labelSmoothing: 0.02 });

        // Eski bilgilerin silinmesini önlemek için isteğe bağlı küçük tekrar (replay) adımı
        if (replaySamples.length > 0) {
          const replayItem = replaySamples[step % replaySamples.length];
          const rIdx = this.labelIndex.get(replayItem.id);
          if (rIdx !== undefined) {
            const rVec = this.vectorize(replayItem.text);
            if (rVec.indices.length > 0) {
              const rCache = this.forward(rVec, { training: false });
              this.backward(rCache, rIdx, lr * 0.35, { labelSmoothing: 0.02 });
            }
          }
        }
      }

      const afterPred = this.predict(text);
      return {
        ok: true,
        intentId: String(intentId),
        steps,
        beforeConfidence: beforePred.probs[targetIdx] || 0,
        afterConfidence: afterPred.probs[targetIdx] || 0,
        predictedAfter: afterPred.rawIntentId
      };
    }

    /**
     * Verilen etiketli örnek kümesi üzerinde doğruluk, kayıp, sınıf bazlı skor ve Macro-F1 hesaplar.
     */
    evaluate(rawSamples) {
      const rows = normalizeSamples(rawSamples);
      const C = this.outputSize;
      if (!this.isTrained || C === 0 || rows.length === 0) {
        return {
          loss: 0,
          accuracy: 0,
          macroF1: 0,
          total: 0,
          correct: 0,
          perIntent: {},
          confusionTop: []
        };
      }

      const tp = new Int32Array(C);
      const fp = new Int32Array(C);
      const fn = new Int32Array(C);
      const support = new Int32Array(C);
      const confusionMap = new Map();

      let lossSum = 0;
      let correct = 0;
      let total = 0;

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const actualIdx = this.labelIndex.get(row.id);
        if (actualIdx === undefined) continue;

        const vec = this.vectorize(row.text);
        const out = this.forward(vec, { training: false });
        const prob = Math.max(out.probs[actualIdx], 1e-12);
        lossSum += -Math.log(prob);

        let predIdx = 0;
        let maxProb = out.probs[0];
        for (let c = 1; c < C; c++) {
          if (out.probs[c] > maxProb) {
            maxProb = out.probs[c];
            predIdx = c;
          }
        }

        support[actualIdx] += 1;
        total += 1;

        if (predIdx === actualIdx) {
          correct += 1;
          tp[actualIdx] += 1;
        } else {
          fn[actualIdx] += 1;
          fp[predIdx] += 1;
          const pairKey = this.labels[actualIdx] + "->" + this.labels[predIdx];
          confusionMap.set(pairKey, (confusionMap.get(pairKey) || 0) + 1);
        }
      }

      const perIntent = {};
      let f1Sum = 0;
      let activeClasses = 0;

      for (let c = 0; c < C; c++) {
        if (support[c] === 0 && fp[c] === 0) continue;
        const precision = tp[c] + fp[c] > 0 ? tp[c] / (tp[c] + fp[c]) : 0;
        const recall = tp[c] + fn[c] > 0 ? tp[c] / (tp[c] + fn[c]) : 0;
        const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

        perIntent[this.labels[c]] = {
          label: this.labelNames[this.labels[c]],
          support: support[c],
          correct: tp[c],
          precision,
          recall,
          f1
        };

        if (support[c] > 0) {
          f1Sum += f1;
          activeClasses += 1;
        }
      }

      const confusionTop = Array.from(confusionMap.entries())
        .map(([pair, count]) => {
          const parts = pair.split("->");
          return { actual: parts[0], predicted: parts[1], count };
        })
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      return {
        loss: total > 0 ? lossSum / total : 0,
        accuracy: total > 0 ? correct / total : 0,
        macroF1: activeClasses > 0 ? f1Sum / activeClasses : 0,
        total,
        correct,
        perIntent,
        confusionTop
      };
    }

    // -----------------------------------------------------------------------
    // Görselleştirme ve Durum Özeti
    // -----------------------------------------------------------------------

    /**
     * `Beyin -> Ağ` canlı aktivasyon grafiği için en etkili girdi, gizli katman ve çıktı değerlerini döndürür.
     */
    getActivationSnapshot(text, topInputLimit, topOutputLimit) {
      const inLimit = Math.round(clampNumber(topInputLimit, 1, 20, 8));
      const outLimit = Math.round(clampNumber(topOutputLimit, 1, 20, 6));
      const pred = this.predict(text, { topK: outLimit });
      const vec = this.vectorize(text);

      const inputTopFeatures = [];
      for (let i = 0; i < vec.indices.length; i++) {
        const idx = vec.indices[i];
        inputTopFeatures.push({
          feature: this.vocab[idx],
          weight: vec.values[i]
        });
      }
      inputTopFeatures.sort((a, b) => b.weight - a.weight);

      return {
        predictedId: pred.intentId,
        rawIntentId: pred.rawIntentId,
        label: pred.label,
        confidence: pred.confidence,
        isFallback: pred.isFallback,
        inputTopFeatures: inputTopFeatures.slice(0, inLimit),
        hiddenActivations: pred.hiddenAct,
        outputTopProbs: pred.topK
      };
    }

    getSummary() {
      const paramCount =
        this.W1.length + this.b1.length + this.W2.length + this.b2.length;

      return {
        version: this.version,
        isTrained: this.isTrained,
        optimizer: this.config.optimizer,
        inputSize: this.inputSize,
        hiddenSize: this.hiddenSize,
        outputSize: this.outputSize,
        paramCount,
        vocabSize: this.vocab.length,
        intentCount: this.labels.length,
        trainingSamplesCount: this.trainingSamplesCount,
        validationSamplesCount: this.validationSamplesCount,
        dropoutRate: this.config.dropoutRate,
        l2Lambda: this.config.l2Lambda,
        labelSmoothing: this.config.labelSmoothing,
        threshold: this.config.threshold,
        bestEpoch: this.bestEpoch,
        stoppedEarly: this.stoppedEarly,
        lastMetrics: this.lastMetrics ? Object.assign({}, this.lastMetrics) : null
      };
    }

    getArchitectureInfo() {
      return this.getSummary();
    }

    // -----------------------------------------------------------------------
    // localStorage Uyumlu Dışa / İçe Aktarma (Serileştirme)
    // -----------------------------------------------------------------------

    toJSON() {
      const p = this.config.serializePrecision;
      return {
        version: this.version,
        config: Object.assign({}, this.config),
        stopWords: Array.from(this.stopWords),
        vocab: this.vocab.slice(),
        idf: serializeTypedArray(this.idf, p),
        labels: this.labels.slice(),
        labelNames: Object.assign({}, this.labelNames),
        inputSize: this.inputSize,
        hiddenSize: this.hiddenSize,
        outputSize: this.outputSize,
        W1: serializeTypedArray(this.W1, p),
        b1: serializeTypedArray(this.b1, p),
        W2: serializeTypedArray(this.W2, p),
        b2: serializeTypedArray(this.b2, p),
        isTrained: this.isTrained,
        trainingSamplesCount: this.trainingSamplesCount,
        validationSamplesCount: this.validationSamplesCount,
        bestEpoch: this.bestEpoch,
        stoppedEarly: this.stoppedEarly,
        lastMetrics: this.lastMetrics ? Object.assign({}, this.lastMetrics) : null,
        history: this.history.slice(-120)
      };
    }

    exportModel() {
      return this.toJSON();
    }

    static fromJSON(rawData) {
      const data = typeof rawData === "string" ? JSON.parse(rawData) : rawData;
      if (!data || typeof data !== "object" || !Array.isArray(data.vocab) || !Array.isArray(data.labels)) {
        throw new Error("Geçersiz ÖnKoç model JSON verisi.");
      }

      const model = new NeuralIntentClassifier(data.config || {});
      if (Array.isArray(data.stopWords) && data.stopWords.length > 0) {
        model.stopWords = resolveStopWords(data.stopWords);
      }

      model.vocab = data.vocab.slice();
      model.vocabMap = new Map();
      for (let i = 0; i < model.vocab.length; i++) {
        model.vocabMap.set(model.vocab[i], i);
      }

      model.idf = Float32Array.from(data.idf || []);
      model.labels = data.labels.slice();
      model.labelNames = Object.assign({}, data.labelNames || {});
      model.labelIndex = new Map();
      for (let i = 0; i < model.labels.length; i++) {
        model.labelIndex.set(model.labels[i], i);
      }

      model.inputSize = model.vocab.length;
      model.outputSize = model.labels.length;
      model.hiddenSize = Number(data.hiddenSize) || model.config.hiddenSize;

      model.W1 = Float32Array.from(data.W1 || []);
      model.b1 = Float32Array.from(data.b1 || []);
      model.W2 = Float32Array.from(data.W2 || []);
      model.b2 = Float32Array.from(data.b2 || []);

      if (
        model.W1.length !== model.inputSize * model.hiddenSize ||
        model.b1.length !== model.hiddenSize ||
        model.W2.length !== model.hiddenSize * model.outputSize ||
        model.b2.length !== model.outputSize
      ) {
        throw new Error("Model ağırlık boyutları sözlük/sınıf yapısıyla uyuşmuyor.");
      }

      model._initOptimizerState();
      model.isTrained = Boolean(data.isTrained);
      model.trainingSamplesCount = Number(data.trainingSamplesCount) || 0;
      model.validationSamplesCount = Number(data.validationSamplesCount) || 0;
      model.bestEpoch = Number(data.bestEpoch) || 0;
      model.stoppedEarly = Boolean(data.stoppedEarly);
      model.lastMetrics = data.lastMetrics ? Object.assign({}, data.lastMetrics) : null;
      model.history = Array.isArray(data.history) ? data.history.slice() : [];

      return model;
    }
  }

  function createClassifier(config) {
    return new NeuralIntentClassifier(config);
  }

  return {
    MODEL_VERSION,
    DEFAULT_CONFIG,
    DEFAULT_STOP_WORDS,
    NeuralIntentClassifier,
    createClassifier,
    normalizeTurkishText,
    tokenizeText,
    lightTurkishStem,
    extractFeatureTokens,
    resolveStopWords
  };
});
