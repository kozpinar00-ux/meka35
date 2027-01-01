/**
 * ÖnKoç v0.5.0 — Tarayıcı İçi 3-Kanallı Türkçe Sinir Ağı Motoru
 * MEKA35 STEM Kulübü | Saf JavaScript (Float32Array + Int8 niceleme, sıfır dış bağımlılık)
 *
 * v0.5.0 yenilikleri:
 * - Güvenli yazım ön-işleme (tekrar harf kısaltma, sohbet kısaltma sözlüğü, -yom/-yosun dönüşümü).
 * - Olumsuzluk-korumalı Türkçe hafif kök çıkarıcı + ilk-5-harf öneki (p:).
 * - 3 ayrı L2-normalize özellik kanalı: Word/Bigram/Prefix, ASCII-Folded Char 2-5, Türkçe Char 2-5.
 * - Sadece eğitim kümesine uygulanan güvenli yazım hatası çoğaltması (augmentation).
 * - Tahmin anında tekil eşleşmeli Damerau-Levenshtein-1 yedek eşleşmesi ('m' ekleme/silme korumalı).
 * - Linear Softmax baseline + MLP (LeakyReLU + Input/Hidden Dropout + AdamW + Cosine LR + SWA).
 * - Sızıntısız Stratified K-Fold Cross-Validation (crossValidate) ve confusion matrix çıktısı.
 * - İsteğe bağlı katman bazlı simetrik Int8 + Base64 niceleme (toJSON({ quantize: true })).
 */
(function (root) {
  "use strict";

  const VERSION = "0.5.0";

  const DEFAULT_STOP_WORDS = [
    "bir", "ve", "ile", "bu", "su", "o", "en", "de", "da", "te", "ta",
    "nedir", "demek", "sey", "bana", "icin", "gibi", "acaba", "ise"
  ];

  const DEFAULT_ABBREV = {
    slm: "selam", slmm: "selam", mrb: "merhaba", mrblar: "merhaba",
    merhba: "merhaba", meraba: "merhaba", sa: "selam", tmm: "tamam",
    tm: "tamam", nbr: "naber", nsl: "nasil", nslsn: "nasilsin",
    napiyon: "ne yapiyorsun", napiyosun: "ne yapiyorsun",
    tsk: "tesekkur", tskler: "tesekkurler", tesekurler: "tesekkurler",
    saol: "sagol", eyv: "eyvallah", kib: "kendine iyi bak",
    grsrz: "gorusuruz", gnydn: "gunaydin", gunaydn: "gunaydin",
    ck: "cok", bn: "ben", sn: "sen", yk: "yok", bi: "bir",
    hdi: "hadi", iyim: "iyiyim", iyym: "iyiyim", by: "bay", sru: "soru"
  };

  const TR_FOLD_MAP = {
    "ç": "c", "Ç": "c", "ğ": "g", "Ğ": "g",
    "ı": "i", "İ": "i", "I": "i", "ö": "o", "Ö": "o",
    "ş": "s", "Ş": "s", "ü": "u", "Ü": "u",
    "â": "a", "Â": "a", "î": "i", "Î": "i", "û": "u", "Û": "u"
  };

  const Q_NEIGHBORS = {
    a: "sq", s: "adw", d: "sf", e: "wr", r: "et", t: "ry", y: "tu",
    u: "yi", i: "uo", o: "ip", p: "o", g: "fh", h: "gj", k: "jl",
    l: "k", c: "vx", v: "cb", b: "vn", n: "bm", m: "n", z: "x"
  };

  // Olumsuzluk veya kritik soru/kimya belirteci taşıyan kelimeler çoğaltma ve kök kesmede korunur.
  const SAFE_PROTECTED_WORDS = new Set([
    "degil", "yok", "var", "mi", "mu", "asit", "baz", "su", "pi",
    "not", "kac", "kim", "ne", "nasil", "hayir", "evet"
  ]);

  const NEGATION_MARKERS = [
    "miy", "miy", "muy", "muy", "mez", "maz", "mad", "med",
    "miyor", "muyor", "miyo", "muyo"
  ];

  const TR_LIGHT_SUFFIXES = [
    "lari", "leri", "lar", "ler", "nin", "nun", "dan", "den",
    "tan", "ten", "yim", "yum", "yorum", "sin", "sun", "dir", "dur"
  ];

  const DEFAULT_CONFIG = {
    architecture: "mlp",          // "mlp" | "linear"
    hiddenSize: 48,               // 0 ise linear modla eşdeğerdir
    epochs: 55,
    learningRate: 0.003,          // v0.4 (0.008) yerine daha kararlı AdamW oranı
    linearLearningRate: 0.025,
    optimizer: "adamw",           // "adamw" | "sgd"
    lrSchedule: "cosine",         // "cosine" | "inverse"
    weightDecay: 0.01,            // decoupled AdamW weight decay (L2)
    l2Lambda: 0.0005,             // geriye dönük uyumluluk / SGD için
    dropoutRate: 0.40,
    inputDropoutRate: 0.10,
    labelSmoothing: 0.04,
    leakyAlpha: 0.05,
    batchSize: 32,
    gradClipNorm: 5.0,
    validationSplit: 0.2,
    earlyStoppingPatience: 14,
    useSWA: true,                 // En iyi N doğrulama noktasının ağırlık ortalaması
    swaTopK: 5,
    augmentationRatio: 0.30,      // Yalnızca eğitim kümesine uygulanır
    useSpellFallback: true,       // Tahmin anında tekil Damerau-Levenshtein-1
    // 3 ayrı L2-normalize özellik kanalı sınırları ve ağırlıkları
    maxWordFeatures: 2400,
    maxCharFoldFeatures: 3200,
    maxCharTrFeatures: 1200,
    minWordDocFreq: 1,
    minCharDocFreq: 2,
    charMinN: 2,
    charMaxN: 5,
    wordBlockWeight: 1.0,
    charFoldWeight: 1.1,
    charTrWeight: 0.5,
    useCharNgrams: true,
    useTrCharChannel: true,
    seed: 42
  };

  // --- Yardımcı Rastgele Sayı Üreteci (Mulberry32) ---
  function createRng(seed) {
    let state = (Number(seed) || 42) >>> 0;
    return function nextRandom() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gaussianRandom(rng) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  function shuffleArray(items, rng) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  // --- Türkçe Metin Normalizasyonu ve Ön-işleme ---
  function turkishLower(text) {
    return String(text == null ? "" : text)
      .replace(/İ/g, "i")
      .replace(/I/g, "ı")
      .toLowerCase();
  }

  function foldTurkishChars(text) {
    let out = "";
    const str = String(text == null ? "" : text);
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      out += TR_FOLD_MAP[ch] || ch;
    }
    return out;
  }

  function normalizeTurkish(text) {
    return foldTurkishChars(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeTurkishPreserved(text) {
    return turkishLower(text)
      .replace(/â/g, "a")
      .replace(/î/g, "i")
      .replace(/û/g, "u")
      .replace(/[^a-zçğıöşü0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function resolveTypoAbbrevMap() {
    if (root && root.OnKoc && root.OnKoc.typoAbbreviations) {
      return root.OnKoc.typoAbbreviations;
    }
    return DEFAULT_ABBREV;
  }

  /**
   * Güvenli yazım ön-işleme:
   * - 3+ tekrar eden harfi teke indirir (selaaam -> selam, coook -> cok; saat korunur).
   * - Kısaltma sözlüğünü uygular (slm -> selam, tşkler -> tesekkurler).
   * - Günlük -yom / -yosun / -yoz fiil eklerini standartlaştırır.
   */
  function preprocessText(text, customAbbrevMap) {
    const abbrevMap = customAbbrevMap || resolveTypoAbbrevMap();
    let s = turkishLower(text);
    s = s.replace(/([a-zçğıöşü])\1{2,}/g, "$1");
    s = s.replace(/â/g, "a").replace(/î/g, "i").replace(/û/g, "u");
    s = s.replace(/[^a-zçğıöşü0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    if (!s) return "";

    const rawTokens = s.split(" ");
    const out = [];
    for (let i = 0; i < rawTokens.length; i++) {
      let tok = rawTokens[i];
      if (!tok) continue;
      const folded = foldTurkishChars(tok);
      if (Object.prototype.hasOwnProperty.call(abbrevMap, tok)) {
        out.push(abbrevMap[tok]);
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(abbrevMap, folded)) {
        out.push(abbrevMap[folded]);
        continue;
      }
      if (folded.length >= 5 && folded.endsWith("yom")) {
        tok = tok.slice(0, -1) + "rum";
      } else if (folded.length >= 6 && folded.endsWith("yosun")) {
        tok = tok.slice(0, -5) + "yorsun";
      } else if (folded.length >= 5 && folded.endsWith("yoz")) {
        tok = tok.slice(0, -1) + "ruz";
      }
      out.push(tok);
    }
    return out.join(" ").replace(/\s+/g, " ").trim();
  }

  function resolveDefaultStopWords() {
    if (root && root.OnKoc && Array.isArray(root.OnKoc.stopWords)) {
      return root.OnKoc.stopWords;
    }
    return DEFAULT_STOP_WORDS;
  }

  /**
   * Olumsuzluk-korumalı hafif Türkçe kök çıkarıcı (ASCII-katlanmış kelime bekler).
   */
  function lightTurkishStem(word) {
    if (!word || word.length <= 4 || /^\d+$/.test(word)) return word;
    if (SAFE_PROTECTED_WORDS.has(word)) return word;
    for (let i = 0; i < NEGATION_MARKERS.length; i++) {
      if (word.indexOf(NEGATION_MARKERS[i], 1) !== -1) return word;
    }
    for (let i = 0; i < TR_LIGHT_SUFFIXES.length; i++) {
      const suf = TR_LIGHT_SUFFIXES[i];
      if (word.endsWith(suf) && word.length - suf.length >= 3) {
        const stem = word.slice(0, word.length - suf.length);
        // Sınırda olumsuzluk eki (-ma/-me) kesilmesin
        if (stem.length >= 4 && (stem.endsWith("ma") || stem.endsWith("me"))) {
          return word;
        }
        return stem;
      }
    }
    return word;
  }

  /**
   * Damerau-Levenshtein mesafesi <= 1 kontrolü (tek silme/ekleme/değiştirme/komşu takas).
   */
  function isDamerauDistOne(a, b) {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1 || a === b) return false;
    let i = 0;
    let j = 0;
    let diffs = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) {
        i++;
        j++;
        continue;
      }
      diffs++;
      if (diffs > 1) return false;
      if (la === lb) {
        // Komşu iki harfin yer değiştirmesi (transposition)
        if (i + 1 < la && a[i] === b[j + 1] && a[i + 1] === b[j]) {
          i += 2;
          j += 2;
          continue;
        }
        i++;
        j++;
      } else if (la > lb) {
        i++;
      } else {
        j++;
      }
    }
    if (i < la || j < lb) diffs++;
    return diffs === 1;
  }

  /**
   * İstemci tahmininde bilinmeyen (OOV) kelimeleri tekil ve güvenli bir eşleşme varsa düzeltir.
   * Olumsuzluk koruması: 'm' harfi ekleme veya silme farkı reddedilir (calisiyor != calismiyor).
   */
  function resolveOovTypo(word, knownWordSet, knownWordsByLen) {
    if (!word || word.length < 4 || /^\d+$/.test(word) || knownWordSet.has(word)) {
      return word;
    }
    let candidate = null;
    for (let d = -1; d <= 1; d++) {
      const bucket = knownWordsByLen[word.length + d];
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const kw = bucket[i];
        if (kw[0] !== word[0]) continue;
        if (!isDamerauDistOne(word, kw)) continue;
        // 'm' ekleme/silme olumsuzluk anlamını ters çevirebilir
        if (word.length !== kw.length) {
          const mDiff = Math.abs(
            (word.match(/m/g) || []).length - (kw.match(/m/g) || []).length
          );
          if (mDiff > 0) continue;
        }
        if (candidate !== null && candidate !== kw) {
          return word; // Birden fazla aday varsa belirsizlikten dolayı düzeltme yapma
        }
        candidate = kw;
      }
    }
    return candidate || word;
  }

  /**
   * 3 ayrı özellik kanalını çıkarır:
   * - word: w: (kelime), s: (kök), p: (ilk-5-harf öneki), b: (kelime ikilisi)
   * - charFold: f: (ASCII-katlanmış <kelime> 2..5 karakter n-gramları)
   * - charTr: t: (Türkçe karakterleri koruyan <kelime> 2..5 karakter n-gramları)
   */
  function extractFeatureChannels(text, stopWordSet, options) {
    const opts = options || {};
    const cMin = Math.max(2, Number(opts.charMinN) || 2);
    const cMax = Math.max(cMin, Number(opts.charMaxN) || 5);
    const useCharNgrams = opts.useCharNgrams !== false;
    const useTrChar = opts.useTrCharChannel !== false && useCharNgrams;

    const preprocessed = preprocessText(text, opts.typoAbbrevMap);
    const toksTr = normalizeTurkishPreserved(preprocessed).split(" ").filter(Boolean);
    if (toksTr.length === 0) {
      return { word: [], charFold: [], charTr: [] };
    }

    const toksEn = toksTr.map((t) => normalizeTurkish(t));
    const activeIdx = [];
    for (let i = 0; i < toksEn.length; i++) {
      const te = toksEn[i];
      if (!stopWordSet.has(te) && (te.length >= 2 || /^\d+$/.test(te))) {
        activeIdx.push(i);
      }
    }
    const indices = activeIdx.length > 0 ? activeIdx : toksEn.map((_, i) => i);
    const actEn = indices.map((i) => {
      const raw = toksEn[i];
      if (opts.spellContext && !opts.spellContext.wordSet.has(raw)) {
        return resolveOovTypo(raw, opts.spellContext.wordSet, opts.spellContext.wordsByLen);
      }
      return raw;
    });
    const actTr = indices.map((i) => toksTr[i]);

    const word = [];
    const charFold = [];
    const charTr = [];

    for (let i = 0; i < actEn.length; i++) {
      const t = actEn[i];
      word.push("w:" + t);
      const st = lightTurkishStem(t);
      if (st && st !== t) word.push("s:" + st);
      if (t.length >= 5 && !/^\d+$/.test(t)) {
        word.push("p:" + t.slice(0, 5));
      }
    }
    for (let i = 0; i < actEn.length - 1; i++) {
      word.push("b:" + actEn[i] + "_" + actEn[i + 1]);
    }

    if (useCharNgrams) {
      for (let i = 0; i < actEn.length; i++) {
        const t = actEn[i];
        if (/^\d+$/.test(t)) {
          charFold.push("f:#" + t + "#");
          continue;
        }
        if (t.length < 2) continue;
        const padded = "<" + t + ">";
        for (let n = cMin; n <= cMax; n++) {
          if (padded.length < n) continue;
          for (let j = 0; j <= padded.length - n; j++) {
            charFold.push("f:" + padded.slice(j, j + n));
          }
        }
      }
    }

    if (useTrChar) {
      for (let i = 0; i < actTr.length; i++) {
        const t = actTr[i];
        if (/^\d+$/.test(t) || t.length < 2) continue;
        const padded = "<" + t + ">";
        for (let n = cMin; n <= cMax; n++) {
          if (padded.length < n) continue;
          for (let j = 0; j <= padded.length - n; j++) {
            charTr.push("t:" + padded.slice(j, j + n));
          }
        }
      }
    }

    return { word, charFold, charTr };
  }

  // --- Yalnızca Eğitim Kümesi İçin Güvenli Yazım Gürültüsü Çoğaltma ---
  function synthesizeTypo(text, rng) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean);
    const eligible = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const f = normalizeTurkish(w);
      if (f.length >= 4 && !/^\d+$/.test(f) && !SAFE_PROTECTED_WORDS.has(f)) {
        eligible.push(i);
      }
    }
    if (eligible.length === 0) return text;

    const targetIdx = eligible[Math.floor(rng() * eligible.length)];
    let w = words[targetIdx];
    const op = Math.floor(rng() * 5);
    const pos = 1 + Math.floor(rng() * Math.max(1, w.length - 2));

    if (op === 0 && w.length >= 5) {
      // Tek harf silme (olumsuzluk koruması: 'm' harfi silinmez)
      if (w[pos].toLowerCase() !== "m") {
        w = w.slice(0, pos) + w.slice(pos + 1);
      }
    } else if (op === 1 && pos < w.length - 1) {
      // İki komşu harf takası
      w = w.slice(0, pos) + w[pos + 1] + w[pos] + w.slice(pos + 2);
    } else if (op === 2) {
      // Türkçe karakter düşürme veya Q klavye komşu tuş
      const folded = foldTurkishChars(w);
      if (folded !== w) {
        w = folded;
      } else {
        const ch = w[pos].toLowerCase();
        const nb = Q_NEIGHBORS[ch];
        if (nb) {
          w = w.slice(0, pos) + nb[Math.floor(rng() * nb.length)] + w.slice(pos + 1);
        }
      }
    } else if (op === 3) {
      // Sesli harf düşürme (slm / odaklanmyorum benzeri)
      const dropped = w[0] + w.slice(1).replace(/[aeiouıöüAEIOUİÖÜ]/g, "");
      if (dropped.length >= 2) w = dropped;
    } else {
      // Harf uzatma (selaam -> eğitim sırasında ön-işleme sonrası doğal çeşitlilik)
      w = w.slice(0, pos) + w[pos] + w.slice(pos);
    }

    words[targetIdx] = w;
    return words.join(" ");
  }

  function augmentTrainingSamples(trainSamples, ratio, rng) {
    const r = Math.max(0, Math.min(1.0, Number(ratio) || 0));
    if (r <= 0 || trainSamples.length === 0) return trainSamples.slice();
    const out = trainSamples.slice();
    const extraCount = Math.round(trainSamples.length * r);
    for (let i = 0; i < extraCount; i++) {
      const base = trainSamples[Math.floor(rng() * trainSamples.length)];
      const noisy = synthesizeTypo(base.text, rng);
      if (noisy && noisy !== base.text) {
        out.push({ id: base.id, text: noisy, source: "augmented" });
      }
    }
    return out;
  }

  function stratifiedSplit(samples, valSplit, seed) {
    const rng = createRng(seed);
    const groups = new Map();
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (!groups.has(s.id)) groups.set(s.id, []);
      groups.get(s.id).push(s);
    }

    const train = [];
    const val = [];
    for (const key of Array.from(groups.keys()).sort()) {
      const list = shuffleArray(groups.get(key), rng);
      if (list.length <= 1 || valSplit <= 0) {
        train.push(...list);
        continue;
      }
      const valCount = Math.max(1, Math.min(list.length - 1, Math.round(list.length * valSplit)));
      for (let i = 0; i < list.length; i++) {
        if (i < valCount) val.push(list[i]);
        else train.push(list[i]);
      }
    }
    return { train: shuffleArray(train, rng), val: shuffleArray(val, rng) };
  }

  function stratifiedKFoldIndices(samples, k, seed) {
    const rng = createRng(seed);
    const numFolds = Math.max(2, Math.floor(k) || 5);
    const groups = new Map();
    for (let i = 0; i < samples.length; i++) {
      const id = samples[i].id;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(i);
    }
    const folds = Array.from({ length: numFolds }, () => []);
    for (const key of Array.from(groups.keys()).sort()) {
      const idxs = shuffleArray(groups.get(key), rng);
      for (let j = 0; j < idxs.length; j++) {
        folds[j % numFolds].push(idxs[j]);
      }
    }
    return folds;
  }

  // --- Base64 & Simetrik Int8 Niceleme Yardımcıları ---
  function bytesToBase64(bytes) {
    if (typeof Buffer !== "undefined") {
      return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
    }
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    if (typeof Buffer !== "undefined") {
      const buf = Buffer.from(b64, "base64");
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  function quantizeFloat32ToInt8Base64(arr) {
    if (!arr || arr.length === 0) {
      return { q: "int8-b64", len: 0, scale: 1, data: "" };
    }
    let maxAbs = 0;
    for (let i = 0; i < arr.length; i++) {
      const v = Math.abs(arr[i]);
      if (v > maxAbs) maxAbs = v;
    }
    const scale = maxAbs > 0 ? maxAbs / 127.0 : 1.0;
    const inv = maxAbs > 0 ? 127.0 / maxAbs : 0;
    const q = new Int8Array(arr.length);
    for (let i = 0; i < arr.length; i++) {
      const val = Math.round(arr[i] * inv);
      q[i] = val < -127 ? -127 : val > 127 ? 127 : val;
    }
    return {
      q: "int8-b64",
      len: arr.length,
      scale: Number(scale.toPrecision(7)),
      data: bytesToBase64(new Uint8Array(q.buffer))
    };
  }

  function dequantizeOrLoadFloat32(raw, expectedLen) {
    if (!raw) return new Float32Array(expectedLen || 0);
    if (Array.isArray(raw)) {
      return new Float32Array(raw);
    }
    if (raw instanceof Float32Array) {
      return new Float32Array(raw);
    }
    if (typeof raw === "object" && raw.q === "int8-b64") {
      if (!raw.len) return new Float32Array(0);
      const bytes = base64ToBytes(raw.data || "");
      const q = new Int8Array(bytes.buffer, bytes.byteOffset, Math.min(raw.len, bytes.byteLength));
      const scale = Number(raw.scale) || 1;
      const out = new Float32Array(raw.len);
      for (let i = 0; i < q.length; i++) out[i] = q[i] * scale;
      return out;
    }
    return new Float32Array(expectedLen || 0);
  }

  function yieldFrame() {
    if (typeof requestAnimationFrame === "function") {
      return new Promise((resolve) => requestAnimationFrame(() => resolve()));
    }
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  function mean(nums) {
    if (!nums || !nums.length) return 0;
    let s = 0;
    for (let i = 0; i < nums.length; i++) s += nums[i];
    return s / nums.length;
  }

  function std(nums) {
    if (!nums || nums.length < 2) return 0;
    const m = mean(nums);
    let s = 0;
    for (let i = 0; i < nums.length; i++) {
      const d = nums[i] - m;
      s += d * d;
    }
    return Math.sqrt(s / nums.length);
  }

  function softmaxInPlace(logits, outProbs) {
    const n = logits.length;
    let maxVal = logits[0];
    for (let i = 1; i < n; i++) {
      if (logits[i] > maxVal) maxVal = logits[i];
    }
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const e = Math.exp(Math.max(-60, Math.min(60, logits[i] - maxVal)));
      outProbs[i] = e;
      sum += e;
    }
    const inv = sum > 0 ? 1 / sum : 1 / n;
    for (let i = 0; i < n; i++) outProbs[i] *= inv;
    return outProbs;
  }

  // --- Ana Sınıf: NeuralIntentClassifier v0.5.0 ---
  class NeuralIntentClassifier {
    constructor(config) {
      this.config = Object.assign({}, DEFAULT_CONFIG, config || {});
      this.stopWords = resolveDefaultStopWords().slice();
      this.stopWordSet = new Set(this.stopWords.map((w) => normalizeTurkish(w)));

      this.labels = [];
      this.labelToIdx = new Map();

      // 3-kanallı sözlük ve IDF dizileri
      this.vocab = [];               // Tüm kanalların birleşik özellik adı listesi
      this.vocabToIdx = new Map();
      this.idf = new Float32Array(0);
      this.channelOffsets = { word: 0, charFold: 0, charTr: 0 };
      this.channelSizes = { word: 0, charFold: 0, charTr: 0 };
      this.spellContext = { wordSet: new Set(), wordsByLen: {} };

      this.inputSize = 0;
      this.hiddenSize = 0;
      this.outputSize = 0;
      this.isLinear = false;

      // Ağırlıklar (Linear modunda W1 = [V x C], b1 = [C] kullanılır)
      this.W1 = null;
      this.b1 = null;
      this.W2 = null;
      this.b2 = null;

      // Optimizer durumları
      this._mW1 = null; this._vW1 = null; this._mb1 = null; this._vb1 = null;
      this._mW2 = null; this._vW2 = null; this._mb2 = null; this._vb2 = null;
      this._adamStep = 0;

      // Son durum ve geçmiş
      this.lastHistory = [];
      this.lastSummary = null;
      this.lastActivations = null;
      this.lastPrediction = null;
      this._cancelFlag = false;
      this.isTraining = false;
      this.trainedAt = null;
      this.version = VERSION;
    }

    setConfig(partial) {
      Object.assign(this.config, partial || {});
      return this;
    }

    setStopWords(words) {
      if (Array.isArray(words)) {
        this.stopWords = words.slice();
        this.stopWordSet = new Set(this.stopWords.map((w) => normalizeTurkish(w)));
      }
      return this;
    }

    cancelTraining() {
      this._cancelFlag = true;
    }

    reset() {
      this.labels = [];
      this.labelToIdx.clear();
      this.vocab = [];
      this.vocabToIdx.clear();
      this.idf = new Float32Array(0);
      this.channelOffsets = { word: 0, charFold: 0, charTr: 0 };
      this.channelSizes = { word: 0, charFold: 0, charTr: 0 };
      this.spellContext = { wordSet: new Set(), wordsByLen: {} };
      this.inputSize = 0;
      this.hiddenSize = 0;
      this.outputSize = 0;
      this.isLinear = false;
      this.W1 = null; this.b1 = null; this.W2 = null; this.b2 = null;
      this._resetOptimizerState();
      this.lastHistory = [];
      this.lastSummary = null;
      this.lastActivations = null;
      this.lastPrediction = null;
      this.trainedAt = null;
      return this;
    }

    _resetOptimizerState() {
      this._mW1 = null; this._vW1 = null; this._mb1 = null; this._vb1 = null;
      this._mW2 = null; this._vW2 = null; this._mb2 = null; this._vb2 = null;
      this._adamStep = 0;
    }

    _ensureOptimizerState() {
      if (this._mW1 && this._mW1.length === this.W1.length) return;
      this._mW1 = new Float32Array(this.W1.length);
      this._vW1 = new Float32Array(this.W1.length);
      this._mb1 = new Float32Array(this.b1.length);
      this._vb1 = new Float32Array(this.b1.length);
      if (!this.isLinear) {
        this._mW2 = new Float32Array(this.W2.length);
        this._vW2 = new Float32Array(this.W2.length);
        this._mb2 = new Float32Array(this.b2.length);
        this._vb2 = new Float32Array(this.b2.length);
      } else {
        this._mW2 = null; this._vW2 = null; this._mb2 = null; this._vb2 = null;
      }
      this._adamStep = 0;
    }

    _buildSingleChannelVocab(channelLists, maxFeatures, minDf) {
      const df = new Map();
      const docCount = channelLists.length;
      for (let i = 0; i < docCount; i++) {
        const seen = new Set(channelLists[i]);
        for (const feat of seen) {
          df.set(feat, (df.get(feat) || 0) + 1);
        }
      }
      const cands = [];
      for (const [feat, freq] of df.entries()) {
        if (freq >= minDf) cands.push({ feat, freq });
      }
      cands.sort((a, b) => (b.freq !== a.freq ? b.freq - a.freq : a.feat.localeCompare(b.feat)));
      const selected = cands.slice(0, maxFeatures);
      const idfs = new Float32Array(selected.length);
      for (let i = 0; i < selected.length; i++) {
        idfs[i] = Math.log((1 + docCount) / (1 + selected[i].freq)) + 1.0;
      }
      return {
        feats: selected.map((x) => x.feat),
        idfs
      };
    }

    _rebuildSpellContext() {
      const wordSet = new Set();
      const wordsByLen = {};
      const end = this.channelOffsets.word + this.channelSizes.word;
      for (let i = this.channelOffsets.word; i < end; i++) {
        const feat = this.vocab[i];
        if (!feat || !feat.startsWith("w:")) continue;
        const w = feat.slice(2);
        if (w.length < 4 || /^\d+$/.test(w)) continue;
        wordSet.add(w);
        if (!wordsByLen[w.length]) wordsByLen[w.length] = [];
        wordsByLen[w.length].push(w);
      }
      this.spellContext = { wordSet, wordsByLen };
    }

    /**
     * Sadece eğitim örneklerinden 3-kanallı sözlük ve IDF dizisini oluşturur.
     */
    buildVocabulary(trainSamples) {
      const opts = {
        charMinN: this.config.charMinN,
        charMaxN: this.config.charMaxN,
        useCharNgrams: this.config.useCharNgrams,
        useTrCharChannel: this.config.useTrCharChannel
      };
      const wordLists = [];
      const charFoldLists = [];
      const charTrLists = [];

      for (let i = 0; i < trainSamples.length; i++) {
        const ch = extractFeatureChannels(trainSamples[i].text, this.stopWordSet, opts);
        wordLists.push(ch.word);
        charFoldLists.push(ch.charFold);
        charTrLists.push(ch.charTr);
      }

      const vWord = this._buildSingleChannelVocab(
        wordLists,
        Number(this.config.maxWordFeatures) || 2400,
        Math.max(1, Number(this.config.minWordDocFreq) || 1)
      );
      const vFold = this.config.useCharNgrams !== false
        ? this._buildSingleChannelVocab(
            charFoldLists,
            Number(this.config.maxCharFoldFeatures) || 3200,
            Math.max(1, Number(this.config.minCharDocFreq) || 2)
          )
        : { feats: [], idfs: new Float32Array(0) };
      const vTr = this.config.useCharNgrams !== false && this.config.useTrCharChannel !== false
        ? this._buildSingleChannelVocab(
            charTrLists,
            Number(this.config.maxCharTrFeatures) || 1200,
            Math.max(1, Number(this.config.minCharDocFreq) || 2)
          )
        : { feats: [], idfs: new Float32Array(0) };

      this.channelOffsets = {
        word: 0,
        charFold: vWord.feats.length,
        charTr: vWord.feats.length + vFold.feats.length
      };
      this.channelSizes = {
        word: vWord.feats.length,
        charFold: vFold.feats.length,
        charTr: vTr.feats.length
      };

      const totalV = vWord.feats.length + vFold.feats.length + vTr.feats.length;
      this.vocab = vWord.feats.concat(vFold.feats, vTr.feats);
      this.vocabToIdx = new Map();
      for (let i = 0; i < totalV; i++) this.vocabToIdx.set(this.vocab[i], i);

      this.idf = new Float32Array(totalV);
      this.idf.set(vWord.idfs, this.channelOffsets.word);
      this.idf.set(vFold.idfs, this.channelOffsets.charFold);
      this.idf.set(vTr.idfs, this.channelOffsets.charTr);

      this.inputSize = totalV;
      this._rebuildSpellContext();
      return this;
    }

    /**
     * Bir metni 3 ayrı L2-normalize bloğun ağırlıklı birleşimi olarak seyrek vektöre çevirir.
     */
    vectorize(text, useSpellFallback) {
      const ch = extractFeatureChannels(text, this.stopWordSet, {
        charMinN: this.config.charMinN,
        charMaxN: this.config.charMaxN,
        useCharNgrams: this.config.useCharNgrams,
        useTrCharChannel: this.config.useTrCharChannel,
        spellContext: useSpellFallback && this.config.useSpellFallback ? this.spellContext : null
      });
      return this._vectorizeChannels(ch);
    }

    vectorizeFromFeatures(feats) {
      // v0.4 geriye dönük uyumluluk
      const ch = { word: [], charFold: [], charTr: [] };
      for (let i = 0; i < feats.length; i++) {
        const f = feats[i];
        if (f.startsWith("t:")) ch.charTr.push(f);
        else if (f.startsWith("f:") || f.startsWith("c:")) ch.charFold.push(f);
        else ch.word.push(f);
      }
      return this._vectorizeChannels(ch);
    }

    _vectorizeChannels(ch) {
      const indices = [];
      const values = [];

      const encodeBlock = (list, weight) => {
        if (!list || list.length === 0 || weight <= 0) return;
        const counts = new Map();
        for (let i = 0; i < list.length; i++) {
          const idx = this.vocabToIdx.get(list[i]);
          if (idx === undefined) continue;
          counts.set(idx, (counts.get(idx) || 0) + 1);
        }
        if (counts.size === 0) return;
        const tmpIdx = [];
        const tmpVal = [];
        let normSq = 0;
        for (const [idx, count] of counts.entries()) {
          const v = (1.0 + Math.log(count)) * this.idf[idx];
          tmpIdx.push(idx);
          tmpVal.push(v);
          normSq += v * v;
        }
        const norm = Math.sqrt(normSq);
        if (norm <= 0) return;
        const scale = weight / norm;
        for (let i = 0; i < tmpIdx.length; i++) {
          indices.push(tmpIdx[i]);
          values.push(tmpVal[i] * scale);
        }
      };

      encodeBlock(ch.word, Number(this.config.wordBlockWeight) || 1.0);
      encodeBlock(ch.charFold, Number(this.config.charFoldWeight) || 1.1);
      encodeBlock(ch.charTr, Number(this.config.charTrWeight) || 0.0);

      // İndeks sıralaması
      if (indices.length > 1) {
        const pairs = indices.map((idx, i) => ({ idx, val: values[i] }));
        pairs.sort((a, b) => a.idx - b.idx);
        return {
          indices: Int32Array.from(pairs, (p) => p.idx),
          values: Float32Array.from(pairs, (p) => p.val)
        };
      }
      return {
        indices: Int32Array.from(indices),
        values: Float32Array.from(values)
      };
    }

    _initWeights(inputSize, hiddenSize, outputSize, seed) {
      const rng = createRng(seed);
      this.inputSize = inputSize;
      this.outputSize = outputSize;
      this.isLinear = this.config.architecture === "linear" || hiddenSize <= 0;
      this.hiddenSize = this.isLinear ? 0 : hiddenSize;

      if (this.isLinear) {
        this.W1 = new Float32Array(inputSize * outputSize);
        this.b1 = new Float32Array(outputSize);
        this.W2 = null;
        this.b2 = null;
      } else {
        const std1 = Math.sqrt(2.0 / Math.max(1, inputSize));
        const std2 = Math.sqrt(2.0 / Math.max(1, hiddenSize));
        this.W1 = new Float32Array(inputSize * hiddenSize);
        this.b1 = new Float32Array(hiddenSize);
        this.W2 = new Float32Array(hiddenSize * outputSize);
        this.b2 = new Float32Array(outputSize);
        for (let i = 0; i < this.W1.length; i++) this.W1[i] = gaussianRandom(rng) * std1;
        for (let i = 0; i < this.W2.length; i++) this.W2[i] = gaussianRandom(rng) * std2;
      }
      this._resetOptimizerState();
      this._ensureOptimizerState();
    }

    forward(sparseVec, opts) {
      const o = opts || {};
      const training = Boolean(o.training);
      const rng = o.rng || Math.random;
      const inDrop = training ? Math.max(0, Math.min(0.6, Number(this.config.inputDropoutRate) || 0)) : 0;
      const hDrop = training ? Math.max(0, Math.min(0.75, Number(this.config.dropoutRate) || 0)) : 0;
      const alpha = Number(this.config.leakyAlpha) || 0.05;

      const idxArr = sparseVec.indices;
      const valArr = sparseVec.values;
      const C = this.outputSize;

      // Input feature dropout maskesi
      const effVals = inDrop > 0 ? new Float32Array(valArr.length) : valArr;
      if (inDrop > 0) {
        const keep = 1 - inDrop;
        const inv = 1 / keep;
        for (let p = 0; p < idxArr.length; p++) {
          effVals[p] = rng() < keep ? valArr[p] * inv : 0;
        }
      }

      if (this.isLinear) {
        const logits = new Float32Array(C);
        logits.set(this.b1);
        for (let p = 0; p < idxArr.length; p++) {
          const v = effVals[p];
          if (v === 0) continue;
          const row = idxArr[p] * C;
          for (let c = 0; c < C; c++) logits[c] += v * this.W1[row + c];
        }
        const probs = new Float32Array(C);
        softmaxInPlace(logits, probs);
        return { hiddenPre: null, hiddenAct: null, dropMask: null, logits, probs, effVals };
      }

      const H = this.hiddenSize;
      const hiddenPre = new Float32Array(H);
      const hiddenAct = new Float32Array(H);
      const dropMask = training && hDrop > 0 ? new Float32Array(H) : null;
      hiddenPre.set(this.b1);

      for (let p = 0; p < idxArr.length; p++) {
        const v = effVals[p];
        if (v === 0) continue;
        const row = idxArr[p] * H;
        for (let h = 0; h < H; h++) hiddenPre[h] += v * this.W1[row + h];
      }

      if (dropMask) {
        const keep = 1 - hDrop;
        const inv = 1 / keep;
        for (let h = 0; h < H; h++) {
          const m = rng() < keep ? inv : 0;
          dropMask[h] = m;
          const x = hiddenPre[h];
          hiddenAct[h] = (x > 0 ? x : alpha * x) * m;
        }
      } else {
        for (let h = 0; h < H; h++) {
          const x = hiddenPre[h];
          hiddenAct[h] = x > 0 ? x : alpha * x;
        }
      }

      const logits = new Float32Array(C);
      logits.set(this.b2);
      for (let h = 0; h < H; h++) {
        const ha = hiddenAct[h];
        if (ha === 0) continue;
        const row = h * C;
        for (let c = 0; c < C; c++) logits[c] += ha * this.W2[row + c];
      }
      const probs = new Float32Array(C);
      softmaxInPlace(logits, probs);

      return { hiddenPre, hiddenAct, dropMask, logits, probs, effVals };
    }

    _computeBatchGrad(batchItems, rng, acc) {
      const H = this.hiddenSize;
      const C = this.outputSize;
      const ls = Math.max(0, Math.min(0.25, Number(this.config.labelSmoothing) || 0));
      const alpha = Number(this.config.leakyAlpha) || 0.05;
      const invB = 1.0 / Math.max(1, batchItems.length);
      let lossSum = 0;
      let correct = 0;

      const dLogits = new Float32Array(C);
      const dHidden = this.isLinear ? null : new Float32Array(H);

      for (let bi = 0; bi < batchItems.length; bi++) {
        const item = batchItems[bi];
        const f = this.forward(item.vec, { training: true, rng });
        const y = item.labelIdx;

        // Cross-entropy + label smoothing
        let bestC = 0;
        let bestP = f.probs[0];
        for (let c = 1; c < C; c++) {
          if (f.probs[c] > bestP) {
            bestP = f.probs[c];
            bestC = c;
          }
        }
        if (bestC === y) correct++;
        lossSum += -Math.log(Math.max(1e-12, f.probs[y]));

        const offTgt = ls / C;
        for (let c = 0; c < C; c++) {
          const tgt = c === y ? 1 - ls + offTgt : offTgt;
          dLogits[c] = (f.probs[c] - tgt) * invB;
        }

        const idxArr = item.vec.indices;
        const valArr = f.effVals;

        if (this.isLinear) {
          for (let c = 0; c < C; c++) acc.db1[c] += dLogits[c];
          for (let p = 0; p < idxArr.length; p++) {
            const v = valArr[p];
            if (v === 0) continue;
            const row = idxArr[p] * C;
            acc.touchedRows.add(idxArr[p]);
            for (let c = 0; c < C; c++) acc.dW1[row + c] += v * dLogits[c];
          }
        } else {
          for (let c = 0; c < C; c++) acc.db2[c] += dLogits[c];
          for (let h = 0; h < H; h++) {
            const ha = f.hiddenAct[h];
            const row = h * C;
            let s = 0;
            for (let c = 0; c < C; c++) {
              const dl = dLogits[c];
              if (ha !== 0) acc.dW2[row + c] += ha * dl;
              s += dl * this.W2[row + c];
            }
            const dm = f.dropMask ? f.dropMask[h] : 1.0;
            dHidden[h] = s * dm * (f.hiddenPre[h] > 0 ? 1.0 : alpha);
            acc.db1[h] += dHidden[h];
          }
          for (let p = 0; p < idxArr.length; p++) {
            const v = valArr[p];
            if (v === 0) continue;
            const row = idxArr[p] * H;
            acc.touchedRows.add(idxArr[p]);
            for (let h = 0; h < H; h++) acc.dW1[row + h] += v * dHidden[h];
          }
        }
      }

      return { lossSum, correct };
    }

    _applyOptimizerStep(acc, lr) {
      const C = this.outputSize;
      const H = this.hiddenSize;
      const rowWidth = this.isLinear ? C : H;
      const isAdamW = this.config.optimizer !== "sgd";
      const wd = isAdamW ? Number(this.config.weightDecay) || 0 : Number(this.config.l2Lambda) || 0;
      const maxNorm = Number(this.config.gradClipNorm) || 0;

      // Gradient clipping
      let clipScale = 1.0;
      if (maxNorm > 0) {
        let normSq = 0;
        for (const r of acc.touchedRows) {
          const base = r * rowWidth;
          for (let k = 0; k < rowWidth; k++) {
            const g = acc.dW1[base + k];
            normSq += g * g;
          }
        }
        for (let i = 0; i < acc.db1.length; i++) normSq += acc.db1[i] * acc.db1[i];
        if (!this.isLinear) {
          for (let i = 0; i < acc.dW2.length; i++) normSq += acc.dW2[i] * acc.dW2[i];
          for (let i = 0; i < acc.db2.length; i++) normSq += acc.db2[i] * acc.db2[i];
        }
        const norm = Math.sqrt(normSq);
        if (norm > maxNorm) clipScale = maxNorm / norm;
      }

      if (!isAdamW) {
        for (const r of acc.touchedRows) {
          const base = r * rowWidth;
          for (let k = 0; k < rowWidth; k++) {
            const idx = base + k;
            this.W1[idx] -= lr * (acc.dW1[idx] * clipScale + wd * this.W1[idx]);
            acc.dW1[idx] = 0;
          }
        }
        for (let i = 0; i < this.b1.length; i++) {
          this.b1[i] -= lr * acc.db1[i] * clipScale;
          acc.db1[i] = 0;
        }
        if (!this.isLinear) {
          for (let i = 0; i < this.W2.length; i++) {
            this.W2[i] -= lr * (acc.dW2[i] * clipScale + wd * this.W2[i]);
            acc.dW2[i] = 0;
          }
          for (let i = 0; i < this.b2.length; i++) {
            this.b2[i] -= lr * acc.db2[i] * clipScale;
            acc.db2[i] = 0;
          }
        }
        acc.touchedRows.clear();
        return;
      }

      // AdamW: decoupled weight decay + tüm W1 satırları için seyrek hızlandırılmış güncelleme
      this._ensureOptimizerState();
      this._adamStep += 1;
      const b1 = 0.9;
      const b2 = 0.999;
      const eps = 1e-8;
      const bc1 = 1 - Math.pow(b1, this._adamStep);
      const bc2 = 1 - Math.pow(b2, this._adamStep);
      const decayFactor = wd > 0 ? 1 - lr * wd : 1;

      if (decayFactor < 1) {
        for (let i = 0; i < this.W1.length; i++) this.W1[i] *= decayFactor;
      }
      for (const r of acc.touchedRows) {
        const base = r * rowWidth;
        for (let k = 0; k < rowWidth; k++) {
          const idx = base + k;
          const g = acc.dW1[idx] * clipScale;
          const m = b1 * this._mW1[idx] + (1 - b1) * g;
          const v = b2 * this._vW1[idx] + (1 - b2) * g * g;
          this._mW1[idx] = m;
          this._vW1[idx] = v;
          this.W1[idx] -= lr * ((m / bc1) / (Math.sqrt(v / bc2) + eps));
          acc.dW1[idx] = 0;
        }
      }
      for (let i = 0; i < this.b1.length; i++) {
        const g = acc.db1[i] * clipScale;
        const m = b1 * this._mb1[i] + (1 - b1) * g;
        const v = b2 * this._vb1[i] + (1 - b2) * g * g;
        this._mb1[i] = m;
        this._vb1[i] = v;
        this.b1[i] -= lr * ((m / bc1) / (Math.sqrt(v / bc2) + eps));
        acc.db1[i] = 0;
      }
      if (!this.isLinear) {
        for (let i = 0; i < this.W2.length; i++) {
          if (decayFactor < 1) this.W2[i] *= decayFactor;
          const g = acc.dW2[i] * clipScale;
          const m = b1 * this._mW2[i] + (1 - b1) * g;
          const v = b2 * this._vW2[i] + (1 - b2) * g * g;
          this._mW2[i] = m;
          this._vW2[i] = v;
          this.W2[i] -= lr * ((m / bc1) / (Math.sqrt(v / bc2) + eps));
          acc.dW2[i] = 0;
        }
        for (let i = 0; i < this.b2.length; i++) {
          const g = acc.db2[i] * clipScale;
          const m = b1 * this._mb2[i] + (1 - b1) * g;
          const v = b2 * this._vb2[i] + (1 - b2) * g * g;
          this._mb2[i] = m;
          this._vb2[i] = v;
          this.b2[i] -= lr * ((m / bc1) / (Math.sqrt(v / bc2) + eps));
          acc.db2[i] = 0;
        }
      }
      acc.touchedRows.clear();
    }

    _snapshotWeights() {
      return {
        W1: new Float32Array(this.W1),
        b1: new Float32Array(this.b1),
        W2: this.isLinear ? null : new Float32Array(this.W2),
        b2: this.isLinear ? null : new Float32Array(this.b2)
      };
    }

    _restoreWeights(snap) {
      if (!snap) return;
      this.W1.set(snap.W1);
      this.b1.set(snap.b1);
      if (!this.isLinear && snap.W2) {
        this.W2.set(snap.W2);
        this.b2.set(snap.b2);
      }
    }

    _applySwaAverage(checkpoints) {
      if (!checkpoints || checkpoints.length === 0) return;
      const k = checkpoints.length;
      const inv = 1.0 / k;
      this.W1.fill(0);
      this.b1.fill(0);
      if (!this.isLinear) {
        this.W2.fill(0);
        this.b2.fill(0);
      }
      for (let ci = 0; ci < k; ci++) {
        const s = checkpoints[ci].snap;
        for (let i = 0; i < this.W1.length; i++) this.W1[i] += s.W1[i] * inv;
        for (let i = 0; i < this.b1.length; i++) this.b1[i] += s.b1[i] * inv;
        if (!this.isLinear) {
          for (let i = 0; i < this.W2.length; i++) this.W2[i] += s.W2[i] * inv;
          for (let i = 0; i < this.b2.length; i++) this.b2[i] += s.b2[i] * inv;
        }
      }
    }

    _computeEpochLr(epoch, totalEpochs) {
      const base = this.isLinear
        ? Number(this.config.linearLearningRate) || 0.025
        : Number(this.config.learningRate) || 0.003;
      if (this.config.lrSchedule === "inverse") {
        return base / (1 + 0.005 * (epoch - 1));
      }
      const progress = (epoch - 1) / Math.max(1, totalEpochs - 1);
      const cosine = base * 0.5 * (1 + Math.cos(Math.PI * progress));
      return Math.max(cosine, base * 0.05);
    }

    _evaluateVectors(items) {
      if (!items || items.length === 0) {
        return { loss: 0, acc: 0, macroF1: 0, confusionTop: [] };
      }
      const C = this.outputSize;
      const tp = new Int32Array(C);
      const fp = new Int32Array(C);
      const fn = new Int32Array(C);
      const sup = new Int32Array(C);
      const confMap = new Map();
      let lossSum = 0;
      let correct = 0;

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const f = this.forward(it.vec, { training: false });
        const y = it.labelIdx;
        sup[y]++;
        lossSum += -Math.log(Math.max(1e-12, f.probs[y]));
        let pred = 0;
        let bestP = f.probs[0];
        for (let c = 1; c < C; c++) {
          if (f.probs[c] > bestP) {
            bestP = f.probs[c];
            pred = c;
          }
        }
        if (pred === y) {
          correct++;
          tp[y]++;
        } else {
          fp[pred]++;
          fn[y]++;
          const key = this.labels[y] + " -> " + this.labels[pred];
          confMap.set(key, (confMap.get(key) || 0) + 1);
        }
      }

      let f1Sum = 0;
      let f1Count = 0;
      for (let c = 0; c < C; c++) {
        if (sup[c] === 0) continue;
        const p = tp[c] + fp[c] > 0 ? tp[c] / (tp[c] + fp[c]) : 0;
        const r = tp[c] + fn[c] > 0 ? tp[c] / (tp[c] + fn[c]) : 0;
        f1Sum += p + r > 0 ? (2 * p * r) / (p + r) : 0;
        f1Count++;
      }

      const confusionTop = Array.from(confMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([pair, count]) => ({ pair, count }));

      return {
        loss: lossSum / items.length,
        acc: correct / items.length,
        macroF1: f1Count > 0 ? f1Sum / f1Count : 0,
        confusionTop
      };
    }

    _prepareTrainAndVal(rawSamples, customValSamples, seed) {
      const clean = (rawSamples || []).filter((s) => s && s.id && s.text && String(s.text).trim());
      if (clean.length === 0) throw new Error("Eğitim verisi boş olamaz.");

      let trainRaw;
      let valRaw;
      if (Array.isArray(customValSamples)) {
        trainRaw = clean;
        valRaw = customValSamples.filter((s) => s && s.id && s.text && String(s.text).trim());
      } else {
        const split = stratifiedSplit(clean, Number(this.config.validationSplit) || 0.2, seed);
        trainRaw = split.train;
        valRaw = split.val;
      }

      this.labels = Array.from(new Set(clean.map((s) => s.id))).sort();
      this.labelToIdx = new Map();
      this.labels.forEach((lbl, i) => this.labelToIdx.set(lbl, i));

      // Çoğaltma SADECE eğitim bölmesinde yapılır
      const augRng = createRng(seed + 7919);
      const trainAug = augmentTrainingSamples(trainRaw, this.config.augmentationRatio, augRng);

      this.buildVocabulary(trainAug);
      this._initWeights(
        this.inputSize,
        Number(this.config.hiddenSize),
        this.labels.length,
        seed + 131
      );

      const encode = (rows) =>
        rows
          .filter((r) => this.labelToIdx.has(r.id))
          .map((r) => ({
            id: r.id,
            text: r.text,
            labelIdx: this.labelToIdx.get(r.id),
            vec: this.vectorize(r.text, false)
          }));

      return {
        trainCleanCount: trainRaw.length,
        trainAugVecs: encode(trainAug),
        valVecs: encode(valRaw)
      };
    }

    _createGradAccumulator() {
      return {
        dW1: new Float32Array(this.W1.length),
        db1: new Float32Array(this.b1.length),
        dW2: this.isLinear ? null : new Float32Array(this.W2.length),
        db2: this.isLinear ? null : new Float32Array(this.b2.length),
        touchedRows: new Set()
      };
    }

    _finalizeTraining(prep, history, bestEpoch, bestValLoss, swaUsed, stoppedEarly, elapsedMs) {
      const valEval = prep.valVecs.length > 0 ? this._evaluateVectors(prep.valVecs) : null;
      const last = history[history.length - 1] || {};
      this.trainedAt = new Date().toISOString();
      this.lastHistory = history;
      this.lastSummary = {
        version: VERSION,
        architecture: this.isLinear ? "linear" : "mlp",
        epochsRun: history.length,
        bestEpoch,
        stoppedEarly,
        swaUsed,
        trainSamples: prep.trainCleanCount,
        trainAugmentedSamples: prep.trainAugVecs.length,
        valSamples: prep.valVecs.length,
        classCount: this.labels.length,
        vocabSize: this.inputSize,
        channelSizes: Object.assign({}, this.channelSizes),
        hiddenSize: this.hiddenSize,
        finalTrainLoss: Number((last.trainLoss || 0).toFixed(4)),
        finalTrainAcc: Number((last.trainAcc || 0).toFixed(4)),
        bestValLoss: Number((valEval ? valEval.loss : bestValLoss || 0).toFixed(4)),
        bestValAcc: Number((valEval ? valEval.acc : last.valAcc || 0).toFixed(4)),
        bestValMacroF1: Number((valEval ? valEval.macroF1 : 0).toFixed(4)),
        confusionTop: valEval ? valEval.confusionTop : [],
        elapsedMs: Math.round(elapsedMs),
        trainedAt: this.trainedAt
      };
      return this.lastSummary;
    }

    /**
     * Senkron eğitim (test / Node / Cross-Validation için).
     */
    trainSync(rawSamples, opts) {
      const o = opts || {};
      const seed = o.seed != null ? Number(o.seed) : Number(this.config.seed) || 42;
      const totalEpochs = Math.max(1, Number(o.epochs != null ? o.epochs : this.config.epochs) || 55);
      const batchSize = Math.max(1, Number(this.config.batchSize) || 32);
      const patience = Math.max(0, Number(this.config.earlyStoppingPatience) || 0);
      const useSWA = Boolean(this.config.useSWA);
      const swaTopK = Math.max(2, Number(this.config.swaTopK) || 5);
      const rng = createRng(seed + 17);

      const t0 = Date.now();
      const prep = this._prepareTrainAndVal(rawSamples, o.valSamples, seed);
      const acc = this._createGradAccumulator();
      const history = [];

      let bestValLoss = Infinity;
      let bestEpoch = 0;
      let bestSnap = this._snapshotWeights();
      let noImprove = 0;
      let stoppedEarly = false;
      const topCheckpoints = [];

      for (let ep = 1; ep <= totalEpochs; ep++) {
        const lr = this._computeEpochLr(ep, totalEpochs);
        const order = shuffleArray(prep.trainAugVecs, rng);
        let trLoss = 0;
        let trCorrect = 0;

        for (let i = 0; i < order.length; i += batchSize) {
          const batch = order.slice(i, i + batchSize);
          const stat = this._computeBatchGrad(batch, rng, acc);
          trLoss += stat.lossSum;
          trCorrect += stat.correct;
          this._applyOptimizerStep(acc, lr);
        }

        const trainLoss = trLoss / Math.max(1, order.length);
        const trainAcc = trCorrect / Math.max(1, order.length);
        const valM = prep.valVecs.length > 0
          ? this._evaluateVectors(prep.valVecs)
          : { loss: trainLoss, acc: trainAcc, macroF1: 0 };

        history.push({ epoch: ep, lr, trainLoss, trainAcc, valLoss: valM.loss, valAcc: valM.acc, valMacroF1: valM.macroF1 });

        if (prep.valVecs.length > 0) {
          if (valM.loss < bestValLoss - 1e-4) {
            bestValLoss = valM.loss;
            bestEpoch = ep;
            bestSnap = this._snapshotWeights();
            noImprove = 0;
          } else {
            noImprove++;
          }
          if (useSWA && ep >= 5) {
            topCheckpoints.push({ valLoss: valM.loss, snap: this._snapshotWeights() });
            topCheckpoints.sort((a, b) => a.valLoss - b.valLoss);
            if (topCheckpoints.length > swaTopK) topCheckpoints.length = swaTopK;
          }
          if (patience > 0 && noImprove >= patience) {
            stoppedEarly = true;
            break;
          }
        } else {
          bestEpoch = ep;
          bestSnap = this._snapshotWeights();
        }
      }

      let swaUsed = false;
      if (useSWA && topCheckpoints.length >= 3) {
        this._applySwaAverage(topCheckpoints);
        swaUsed = true;
      } else {
        this._restoreWeights(bestSnap);
      }

      return this._finalizeTraining(prep, history, bestEpoch, bestValLoss, swaUsed, stoppedEarly, Date.now() - t0);
    }

    /**
     * Asenkron eğitim (tarayıcı arayüzünü dondurmadan canlı grafik callback'i ile çalışır).
     */
    async trainAsync(rawSamples, opts) {
      const o = opts || {};
      const onEpoch = typeof o.onEpoch === "function" ? o.onEpoch : null;
      const seed = o.seed != null ? Number(o.seed) : Number(this.config.seed) || 42;
      const totalEpochs = Math.max(1, Number(o.epochs != null ? o.epochs : this.config.epochs) || 55);
      const batchSize = Math.max(1, Number(this.config.batchSize) || 32);
      const patience = Math.max(0, Number(this.config.earlyStoppingPatience) || 0);
      const useSWA = Boolean(this.config.useSWA);
      const swaTopK = Math.max(2, Number(this.config.swaTopK) || 5);
      const rng = createRng(seed + 17);

      this._cancelFlag = false;
      this.isTraining = true;
      const t0 = Date.now();
      try {
        const prep = this._prepareTrainAndVal(rawSamples, o.valSamples, seed);
        const acc = this._createGradAccumulator();
        const history = [];

        let bestValLoss = Infinity;
        let bestEpoch = 0;
        let bestSnap = this._snapshotWeights();
        let noImprove = 0;
        let stoppedEarly = false;
        const topCheckpoints = [];

        for (let ep = 1; ep <= totalEpochs; ep++) {
          if (this._cancelFlag) {
            stoppedEarly = true;
            break;
          }
          const lr = this._computeEpochLr(ep, totalEpochs);
          const order = shuffleArray(prep.trainAugVecs, rng);
          let trLoss = 0;
          let trCorrect = 0;

          for (let i = 0; i < order.length; i += batchSize) {
            const batch = order.slice(i, i + batchSize);
            const stat = this._computeBatchGrad(batch, rng, acc);
            trLoss += stat.lossSum;
            trCorrect += stat.correct;
            this._applyOptimizerStep(acc, lr);
          }

          const trainLoss = trLoss / Math.max(1, order.length);
          const trainAcc = trCorrect / Math.max(1, order.length);
          const valM = prep.valVecs.length > 0
            ? this._evaluateVectors(prep.valVecs)
            : { loss: trainLoss, acc: trainAcc, macroF1: 0 };

          const entry = { epoch: ep, totalEpochs, lr, trainLoss, trainAcc, valLoss: valM.loss, valAcc: valM.acc, valMacroF1: valM.macroF1 };
          history.push(entry);
          if (onEpoch) onEpoch(entry, history);

          if (prep.valVecs.length > 0) {
            if (valM.loss < bestValLoss - 1e-4) {
              bestValLoss = valM.loss;
              bestEpoch = ep;
              bestSnap = this._snapshotWeights();
              noImprove = 0;
            } else {
              noImprove++;
            }
            if (useSWA && ep >= 5) {
              topCheckpoints.push({ valLoss: valM.loss, snap: this._snapshotWeights() });
              topCheckpoints.sort((a, b) => a.valLoss - b.valLoss);
              if (topCheckpoints.length > swaTopK) topCheckpoints.length = swaTopK;
            }
            if (patience > 0 && noImprove >= patience) {
              stoppedEarly = true;
              break;
            }
          } else {
            bestEpoch = ep;
            bestSnap = this._snapshotWeights();
          }

          await yieldFrame();
        }

        let swaUsed = false;
        if (useSWA && topCheckpoints.length >= 3) {
          this._applySwaAverage(topCheckpoints);
          swaUsed = true;
        } else {
          this._restoreWeights(bestSnap);
        }

        return this._finalizeTraining(prep, history, bestEpoch, bestValLoss, swaUsed, stoppedEarly, Date.now() - t0);
      } finally {
        this.isTraining = false;
      }
    }

    /**
     * Sızıntısız Stratified K-Fold Çapraz Doğrulama (sözlük, IDF ve çoğaltma her katta sıfırdan kurulur).
     */
    crossValidate(rawSamples, opts) {
      const o = opts || {};
      const k = Math.max(2, Number(o.folds) || 5);
      const seeds = Array.isArray(o.seeds) && o.seeds.length ? o.seeds : [Number(this.config.seed) || 42];
      const clean = (rawSamples || []).filter((s) => s && s.id && s.text && String(s.text).trim());

      const accs = [];
      const macroF1s = [];
      const losses = [];
      const foldDetails = [];
      const confMap = new Map();

      for (let si = 0; si < seeds.length; si++) {
        const seed = seeds[si];
        const folds = stratifiedKFoldIndices(clean, k, seed);
        for (let fi = 0; fi < k; fi++) {
          const valSet = new Set(folds[fi]);
          const trRows = [];
          const vaRows = [];
          for (let i = 0; i < clean.length; i++) {
            if (valSet.has(i)) vaRows.push(clean[i]);
            else trRows.push(clean[i]);
          }
          const m = new NeuralIntentClassifier(Object.assign({}, this.config, o.config || {}));
          m.setStopWords(this.stopWords);
          const sum = m.trainSync(trRows, { valSamples: vaRows, seed: seed * 100 + fi, epochs: o.epochs });
          accs.push(sum.bestValAcc);
          macroF1s.push(sum.bestValMacroF1);
          losses.push(sum.bestValLoss);
          for (const item of sum.confusionTop || []) {
            confMap.set(item.pair, (confMap.get(item.pair) || 0) + item.count);
          }
          foldDetails.push({
            seed,
            fold: fi + 1,
            acc: sum.bestValAcc,
            macroF1: sum.bestValMacroF1,
            loss: sum.bestValLoss,
            bestEpoch: sum.bestEpoch,
            vocabSize: sum.vocabSize
          });
        }
      }

      const topConfusions = Array.from(confMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([pair, count]) => ({ pair, count }));

      return {
        folds: k,
        seeds,
        runs: foldDetails.length,
        meanAccuracy: Number((mean(accs) * 100).toFixed(2)),
        stdAccuracy: Number((std(accs) * 100).toFixed(2)),
        meanMacroF1: Number((mean(macroF1s) * 100).toFixed(2)),
        meanValLoss: Number(mean(losses).toFixed(4)),
        foldDetails,
        topConfusions
      };
    }

    /**
     * Tek metin için niyet tahmini yapar ve top-K sonuçları + aktivasyon özetini saklar.
     */
    predict(text, topK) {
      if (!this.W1 || this.labels.length === 0) {
        return { intentId: null, confidence: 0, secondBest: 0, margin: 0, topK: [], preprocessed: "", activeFeatures: 0 };
      }
      const k = Math.max(1, Number(topK) || 3);
      const preprocessed = preprocessText(text);
      const vec = this.vectorize(text, true);
      const fwd = this.forward(vec, { training: false });

      const ranked = [];
      for (let c = 0; c < this.outputSize; c++) {
        ranked.push({ id: this.labels[c], prob: fwd.probs[c], logit: fwd.logits[c] });
      }
      ranked.sort((a, b) => b.prob - a.prob);

      const best = ranked[0] || { id: null, prob: 0 };
      const second = ranked[1] || { id: null, prob: 0 };

      this.lastActivations = {
        inputNonZero: vec.indices.length,
        hidden: fwd.hiddenAct ? Array.from(fwd.hiddenAct) : [],
        probs: Array.from(fwd.probs),
        labels: this.labels.slice(),
        topIntent: best.id,
        confidence: best.prob
      };

      const res = {
        intentId: best.id,
        confidence: best.prob,
        secondBest: second.prob,
        margin: Math.max(0, best.prob - second.prob),
        topK: ranked.slice(0, k),
        preprocessed,
        activeFeatures: vec.indices.length
      };
      this.lastPrediction = res;
      return res;
    }

    /**
     * Kullanıcı düzeltmesiyle tek örnek üzerinden düşük oranlı ince ayar yapar.
     */
    fineTuneExample(text, targetIntentId, steps, lr) {
      if (!this.W1 || !this.labelToIdx.has(targetIntentId)) return false;
      const nSteps = Math.max(1, Math.min(10, Number(steps) || 3));
      const tuneLr = Math.max(0.0005, Math.min(0.02, Number(lr) || (this.isLinear ? 0.015 : 0.003)));
      const item = { labelIdx: this.labelToIdx.get(targetIntentId), vec: this.vectorize(text, true) };
      if (item.vec.indices.length === 0) return false;

      const acc = this._createGradAccumulator();
      const rng = createRng(Date.now() & 0xffff);
      for (let s = 0; s < nSteps; s++) {
        this._computeBatchGrad([item], rng, acc);
        this._applyOptimizerStep(acc, tuneLr);
      }
      return true;
    }

    evaluate(samples) {
      const valid = (samples || [])
        .filter((s) => s && s.id && s.text && this.labelToIdx.has(s.id))
        .map((s) => ({
          id: s.id,
          labelIdx: this.labelToIdx.get(s.id),
          vec: this.vectorize(s.text, true)
        }));
      return this._evaluateVectors(valid);
    }

    evaluateNoisySet(pairs) {
      const valid = (pairs || [])
        .filter((p) => p && (p.id || p[0]) && (p.text || p[1]))
        .map((p) => ({
          id: p.id || p[0],
          text: p.text || p[1]
        }))
        .filter((p) => this.labelToIdx.has(p.id))
        .map((p) => ({
          id: p.id,
          labelIdx: this.labelToIdx.get(p.id),
          vec: this.vectorize(p.text, true)
        }));
      return this._evaluateVectors(valid);
    }

    getActivationSnapshot() {
      return this.lastActivations;
    }

    getSummary() {
      return this.lastSummary;
    }

    getArchitectureInfo() {
      const w1Params = this.W1 ? this.W1.length : 0;
      const b1Params = this.b1 ? this.b1.length : 0;
      const w2Params = this.W2 ? this.W2.length : 0;
      const b2Params = this.b2 ? this.b2.length : 0;
      return {
        version: VERSION,
        architecture: this.isLinear ? "linear" : "mlp",
        inputSize: this.inputSize,
        hiddenSize: this.hiddenSize,
        outputSize: this.outputSize,
        channelSizes: Object.assign({}, this.channelSizes),
        totalParameters: w1Params + b1Params + w2Params + b2Params,
        vocabSize: this.vocab.length,
        optimizer: this.config.optimizer,
        lrSchedule: this.config.lrSchedule,
        useSWA: Boolean(this.config.useSWA)
      };
    }

    toJSON(opts) {
      const o = opts || {};
      const quantize = Boolean(o.quantize);
      const pack = (arr) => {
        if (!arr) return null;
        return quantize ? quantizeFloat32ToInt8Base64(arr) : Array.from(arr);
      };
      return {
        format: "onkoc-nn",
        version: VERSION,
        quantized: quantize,
        config: Object.assign({}, this.config),
        stopWords: this.stopWords.slice(),
        labels: this.labels.slice(),
        vocab: this.vocab.slice(),
        idf: pack(this.idf),
        channelOffsets: Object.assign({}, this.channelOffsets),
        channelSizes: Object.assign({}, this.channelSizes),
        inputSize: this.inputSize,
        hiddenSize: this.hiddenSize,
        outputSize: this.outputSize,
        isLinear: this.isLinear,
        W1: pack(this.W1),
        b1: pack(this.b1),
        W2: pack(this.W2),
        b2: pack(this.b2),
        lastHistory: this.lastHistory,
        lastSummary: this.lastSummary,
        trainedAt: this.trainedAt
      };
    }

    exportModel(opts) {
      return JSON.stringify(this.toJSON(opts));
    }

    fromJSON(payload) {
      const data = typeof payload === "string" ? JSON.parse(payload) : payload;
      if (!data || !Array.isArray(data.labels) || !Array.isArray(data.vocab)) {
        throw new Error("Geçersiz model JSON verisi.");
      }
      this.config = Object.assign({}, DEFAULT_CONFIG, data.config || {});
      this.setStopWords(Array.isArray(data.stopWords) ? data.stopWords : resolveDefaultStopWords());
      this.labels = data.labels.slice();
      this.labelToIdx = new Map();
      this.labels.forEach((lbl, i) => this.labelToIdx.set(lbl, i));

      this.vocab = data.vocab.slice();
      this.vocabToIdx = new Map();
      this.vocab.forEach((f, i) => this.vocabToIdx.set(f, i));

      this.inputSize = Number(data.inputSize) || this.vocab.length;
      this.outputSize = Number(data.outputSize) || this.labels.length;
      this.isLinear = Boolean(data.isLinear) || Number(data.hiddenSize) === 0;
      this.hiddenSize = this.isLinear ? 0 : Number(data.hiddenSize) || this.config.hiddenSize;

      // v0.4 geri uyumluluğu: channelOffsets yoksa tüm sözlük tek kanal gibi kabul edilir
      if (data.channelOffsets && data.channelSizes) {
        this.channelOffsets = Object.assign({}, data.channelOffsets);
        this.channelSizes = Object.assign({}, data.channelSizes);
      } else {
        this.channelOffsets = { word: 0, charFold: 0, charTr: 0 };
        this.channelSizes = { word: this.vocab.length, charFold: 0, charTr: 0 };
      }

      this.idf = dequantizeOrLoadFloat32(data.idf, this.inputSize);
      this.W1 = dequantizeOrLoadFloat32(data.W1, this.inputSize * (this.isLinear ? this.outputSize : this.hiddenSize));
      this.b1 = dequantizeOrLoadFloat32(data.b1, this.isLinear ? this.outputSize : this.hiddenSize);
      this.W2 = this.isLinear ? null : dequantizeOrLoadFloat32(data.W2, this.hiddenSize * this.outputSize);
      this.b2 = this.isLinear ? null : dequantizeOrLoadFloat32(data.b2, this.outputSize);

      this._resetOptimizerState();
      this._ensureOptimizerState();
      this._rebuildSpellContext();

      this.lastHistory = Array.isArray(data.lastHistory) ? data.lastHistory : [];
      this.lastSummary = data.lastSummary || null;
      this.trainedAt = data.trainedAt || null;
      return this;
    }
  }

  function createClassifier(config) {
    return new NeuralIntentClassifier(config);
  }

  const exported = {
    VERSION,
    DEFAULT_CONFIG,
    DEFAULT_STOP_WORDS,
    DEFAULT_ABBREV,
    NeuralIntentClassifier,
    createClassifier,
    normalizeTurkish,
    normalizeTurkishPreserved,
    preprocessText,
    lightTurkishStem,
    extractFeatureChannels,
    isDamerauDistOne,
    quantizeFloat32ToInt8Base64,
    dequantizeOrLoadFloat32
  };

  if (root && typeof root === "object") {
    root.OnKoc = root.OnKoc || {};
    Object.assign(root.OnKoc, exported);
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
