// ÖnKoç v0.3: Sıfır bağımlılıklı saf JS MLP yapay sinir ağı motoru
// Özellikler: TF-IDF n-gram + Türkçe gövde kırpma, Leaky ReLU, Dropout, Adam/Momentum, Train/Val Split
(function () {
  function normalizeTurkish(text) {
    return String(text)
      .toLocaleLowerCase("tr-TR")
      .trim()
      .replaceAll("ı", "i")
      .replaceAll("ş", "s")
      .replaceAll("ğ", "g")
      .replaceAll("ü", "u")
      .replaceAll("ö", "o")
      .replaceAll("ç", "c")
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Hafif Türkçe son ek kırpma sezgiseli (kök yakalama gücünü artırır)
  const TURKISH_SUFFIXES = [
    "miyorum", "miyorsun", "iyoruz", "iyorum", "iyorsun",
    "abilir", "ebilir", "malisin", "melisin", "dikim",
    "larimiz", "lerimiz", "lerden", "lardan", "lerin", "larin",
    "yorum", "yorsun", "dikta", "misin", "musun",
    "lari", "leri", "imda", "imde", "inda", "inde",
    "dan", "den", "tan", "ten", "yim", "yum", "sun", "sin",
    "lar", "ler", "lik", "luk", "dir", "tir", "mis", "mus",
    "im", "in", "um", "un", "da", "de", "ta", "te", "ya", "ye"
  ];

  function stemTurkishWord(word) {
    if (word.length < 5 || /^\d+$/.test(word)) return word;
    for (let i = 0; i < TURKISH_SUFFIXES.length; i++) {
      const suf = TURKISH_SUFFIXES[i];
      if (word.endsWith(suf) && word.length - suf.length >= 3) {
        return word.slice(0, word.length - suf.length);
      }
    }
    return word;
  }

  // Kelime, kök, önek ve yazım hatası toleranslı 3'lü karakter n-gramları üretir
  function extractFeatures(rawText) {
    const clean = normalizeTurkish(rawText);
    if (!clean) return [];

    const words = clean.split(" ").filter(Boolean);
    const featureMap = new Map();

    for (const word of words) {
      featureMap.set(`w:${word}`, 1.8);

      if (/^\d+$/.test(word)) continue;

      const stem = stemTurkishWord(word);
      if (stem !== word && stem.length >= 3) {
        featureMap.set(`s:${stem}`, 1.35);
      }

      if (word.length >= 5) {
        featureMap.set(`p4:${word.slice(0, 4)}`, 0.95);
      }
      if (word.length >= 6) {
        featureMap.set(`p5:${word.slice(0, 5)}`, 0.9);
      }

      if (word.length >= 3) {
        for (let i = 0; i <= word.length - 3; i++) {
          const tri = word.slice(i, i + 3);
          const key = `c3:${tri}`;
          if (!featureMap.has(key)) featureMap.set(key, 0.58);
        }
      }
    }

    return Array.from(featureMap.entries()).map(([key, weight]) => ({
      key,
      weight,
      isCore: key.startsWith("w:") || key.startsWith("s:") || key.startsWith("p4:") || key.startsWith("p5:")
    }));
  }

  // Deterministik rastgele sayı üreteci (Mulberry32)
  function createSeededRandom(seed) {
    let state = seed >>> 0;
    return function () {
      state += 0x6d2b79f5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clampGrad(value, limit = 5) {
    if (value > limit) return limit;
    if (value < -limit) return -limit;
    return value;
  }

  class NeuralIntentClassifier {
    constructor(options = {}) {
      this.hiddenSize = Math.min(48, Math.max(8, Number(options.hiddenSize) || 24));
      this.vocab = new Map();
      this.idf = [];
      this.labels = [];
      this.labelToIndex = new Map();
      this.inputSize = 0;
      this.outputSize = 0;

      // Ağırlık matrisleri ve optimizer durum dizileri
      this.w1 = new Float64Array(0);
      this.b1 = new Float64Array(0);
      this.w2 = new Float64Array(0);
      this.b2 = new Float64Array(0);

      // Adam moment vektörleri
      this.mW1 = new Float64Array(0);
      this.vW1 = new Float64Array(0);
      this.mB1 = new Float64Array(0);
      this.vB1 = new Float64Array(0);
      this.mW2 = new Float64Array(0);
      this.vW2 = new Float64Array(0);
      this.mB2 = new Float64Array(0);
      this.vB2 = new Float64Array(0);

      // SGD Momentum hız vektörleri
      this.velW1 = new Float64Array(0);
      this.velB1 = new Float64Array(0);
      this.velW2 = new Float64Array(0);
      this.velB2 = new Float64Array(0);

      this.adamStep = 0;
      this.lossHistory = [];
      this.valLossHistory = [];
      this.accHistory = [];
      this.valAccHistory = [];
      this.epochsCompleted = 0;
      this.lastAccuracy = 0;
      this.lastValAccuracy = 0;
      this.trainToken = 0;
      this.isTraining = false;

      // Canlı ağ görselleştirmesi için son aktivasyon izi
      this.lastSnapshot = null;
    }

    getParamCount() {
      return this.w1.length + this.b1.length + this.w2.length + this.b2.length;
    }

    setHiddenSize(size) {
      this.hiddenSize = Math.min(48, Math.max(8, Number(size) || 24));
    }

    splitStratified(samples, seed = 2027) {
      const rng = createSeededRandom(seed);
      const byLabel = new Map();

      for (const sample of samples) {
        if (!byLabel.has(sample.label)) byLabel.set(sample.label, []);
        byLabel.get(sample.label).push(sample);
      }

      const trainSet = [];
      const valSet = [];

      for (const [, group] of byLabel.entries()) {
        // Kullanıcı düzeltmeleri her zaman doğrudan eğitim setine girer
        const pinned = group.filter((s) => s.isCustom);
        const base = group.filter((s) => !s.isCustom).slice();

        for (let i = base.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = base[i];
          base[i] = base[j];
          base[j] = tmp;
        }

        const valCount = base.length >= 6 ? Math.max(1, Math.round(base.length * 0.16)) : 0;
        for (let i = 0; i < valCount; i++) valSet.push(base[i]);
        for (let i = valCount; i < base.length; i++) trainSet.push(base[i]);
        for (const custom of pinned) trainSet.push(custom);
      }

      return { trainSet, valSet };
    }

    buildVocabulary(trainSamples) {
      this.vocab.clear();
      this.labelToIndex.clear();
      this.labels = [];

      const docFreq = new Map();
      const extracted = [];

      for (const sample of trainSamples) {
        if (!this.labelToIndex.has(sample.label)) {
          this.labelToIndex.set(sample.label, this.labels.length);
          this.labels.push(sample.label);
        }
        const feats = extractFeatures(sample.text);
        extracted.push({ feats, labelIdx: this.labelToIndex.get(sample.label) });

        for (const f of feats) {
          if (!this.vocab.has(f.key)) {
            this.vocab.set(f.key, this.vocab.size);
          }
          docFreq.set(f.key, (docFreq.get(f.key) || 0) + 1);
        }
      }

      this.inputSize = this.vocab.size;
      this.outputSize = this.labels.length;
      this.idf = new Array(this.inputSize);
      const totalDocs = trainSamples.length;

      for (const [key, idx] of this.vocab.entries()) {
        const df = docFreq.get(key) || 0;
        this.idf[idx] = Math.log((totalDocs + 1) / (df + 1)) + 1;
      }

      return extracted.map((item) => ({
        active: this.vectorizeFromFeatures(item.feats).active,
        labelIdx: item.labelIdx
      }));
    }

    encodeSamples(samples) {
      const encoded = [];
      for (const sample of samples) {
        const labelIdx = this.labelToIndex.get(sample.label);
        if (labelIdx === undefined) continue;
        const feats = extractFeatures(sample.text);
        encoded.push({
          active: this.vectorizeFromFeatures(feats).active,
          labelIdx
        });
      }
      return encoded;
    }

    vectorizeFromFeatures(feats) {
      const active = [];
      let sumSq = 0;
      let coreHits = 0;

      for (const f of feats) {
        const idx = this.vocab.get(f.key);
        if (idx === undefined) continue;
        const val = f.weight * this.idf[idx];
        active.push({ idx, val, key: f.key });
        sumSq += val * val;
        if (f.isCore) coreHits += 1;
      }

      if (sumSq > 0) {
        const norm = Math.sqrt(sumSq);
        for (let i = 0; i < active.length; i++) active[i].val /= norm;
      }

      return {
        active,
        coreHits,
        activeCount: active.length,
        totalCount: feats.length
      };
    }

    initWeights(seed = 2027) {
      const rng = createSeededRandom(seed);
      const w1Len = this.inputSize * this.hiddenSize;
      const w2Len = this.hiddenSize * this.outputSize;

      // He/Xavier esintili ölçekli başlangıç ağırlıkları
      const scale1 = Math.sqrt(2 / Math.max(8, Math.min(this.inputSize, 64)));
      const scale2 = Math.sqrt(1 / Math.max(4, this.hiddenSize));

      this.w1 = new Float64Array(w1Len);
      this.b1 = new Float64Array(this.hiddenSize);
      this.w2 = new Float64Array(w2Len);
      this.b2 = new Float64Array(this.outputSize);

      for (let i = 0; i < w1Len; i++) this.w1[i] = (rng() * 2 - 1) * scale1;
      for (let i = 0; i < w2Len; i++) this.w2[i] = (rng() * 2 - 1) * scale2;

      this.mW1 = new Float64Array(w1Len);
      this.vW1 = new Float64Array(w1Len);
      this.mB1 = new Float64Array(this.hiddenSize);
      this.vB1 = new Float64Array(this.hiddenSize);
      this.mW2 = new Float64Array(w2Len);
      this.vW2 = new Float64Array(w2Len);
      this.mB2 = new Float64Array(this.outputSize);
      this.vB2 = new Float64Array(this.outputSize);

      this.velW1 = new Float64Array(w1Len);
      this.velB1 = new Float64Array(this.hiddenSize);
      this.velW2 = new Float64Array(w2Len);
      this.velB2 = new Float64Array(this.outputSize);
      this.adamStep = 0;
    }

    forward(active, dropoutRate = 0, rng = null) {
      const H = this.hiddenSize;
      const O = this.outputSize;
      const z1 = new Float64Array(H);
      const a1 = new Float64Array(H);
      const dropMask = dropoutRate > 0 && rng ? new Float64Array(H) : null;
      const invKeep = dropoutRate > 0 ? 1 / (1 - dropoutRate) : 1;

      for (let h = 0; h < H; h++) {
        let sum = this.b1[h];
        for (let i = 0; i < active.length; i++) {
          const f = active[i];
          sum += f.val * this.w1[f.idx * H + h];
        }
        z1[h] = sum;
        let act = sum > 0 ? sum : 0.05 * sum; // Leaky ReLU

        if (dropMask) {
          if (rng() < dropoutRate) {
            dropMask[h] = 0;
            act = 0;
          } else {
            dropMask[h] = invKeep;
            act *= invKeep;
          }
        }
        a1[h] = act;
      }

      const z2 = new Float64Array(O);
      let maxLogit = -Infinity;
      for (let o = 0; o < O; o++) {
        let sum = this.b2[o];
        for (let h = 0; h < H; h++) {
          sum += a1[h] * this.w2[h * O + o];
        }
        z2[o] = sum;
        if (sum > maxLogit) maxLogit = sum;
      }

      const probs = new Float64Array(O);
      let expSum = 0;
      for (let o = 0; o < O; o++) {
        const e = Math.exp(z2[o] - maxLogit);
        probs[o] = e;
        expSum += e;
      }
      if (expSum > 0) {
        for (let o = 0; o < O; o++) probs[o] /= expSum;
      }

      return { z1, a1, probs, dropMask };
    }

    backward(active, targetIdx, cache, cfg) {
      const { learningRate, l2Lambda, optimizer } = cfg;
      const H = this.hiddenSize;
      const O = this.outputSize;
      const { z1, a1, probs, dropMask } = cache;

      const dZ2 = new Float64Array(O);
      for (let o = 0; o < O; o++) {
        dZ2[o] = clampGrad(probs[o] - (o === targetIdx ? 1 : 0));
      }

      const dA1 = new Float64Array(H);
      for (let h = 0; h < H; h++) {
        let gradSum = 0;
        const offset = h * O;
        for (let o = 0; o < O; o++) {
          gradSum += dZ2[o] * this.w2[offset + o];
        }
        if (dropMask) gradSum *= dropMask[h];
        dA1[h] = gradSum;
      }

      if (optimizer === "adam") {
        this.adamStep += 1;
        const b1 = 0.9;
        const b2 = 0.999;
        const eps = 1e-8;
        const bc1 = 1 - Math.pow(b1, this.adamStep);
        const bc2 = 1 - Math.pow(b2, this.adamStep);

        for (let h = 0; h < H; h++) {
          const offset = h * O;
          for (let o = 0; o < O; o++) {
            const idx = offset + o;
            const g = clampGrad(a1[h] * dZ2[o] + l2Lambda * this.w2[idx]);
            this.mW2[idx] = b1 * this.mW2[idx] + (1 - b1) * g;
            this.vW2[idx] = b2 * this.vW2[idx] + (1 - b2) * g * g;
            const mHat = this.mW2[idx] / bc1;
            const vHat = this.vW2[idx] / bc2;
            this.w2[idx] -= (learningRate * mHat) / (Math.sqrt(vHat) + eps);
          }
        }

        for (let o = 0; o < O; o++) {
          const g = dZ2[o];
          this.mB2[o] = b1 * this.mB2[o] + (1 - b1) * g;
          this.vB2[o] = b2 * this.vB2[o] + (1 - b2) * g * g;
          this.b2[o] -= (learningRate * (this.mB2[o] / bc1)) / (Math.sqrt(this.vB2[o] / bc2) + eps);
        }

        for (let h = 0; h < H; h++) {
          const deriv = z1[h] > 0 ? 1 : 0.05;
          const dZ1 = clampGrad(dA1[h] * deriv);
          this.mB1[h] = b1 * this.mB1[h] + (1 - b1) * dZ1;
          this.vB1[h] = b2 * this.vB1[h] + (1 - b2) * dZ1 * dZ1;
          this.b1[h] -= (learningRate * (this.mB1[h] / bc1)) / (Math.sqrt(this.vB1[h] / bc2) + eps);

          for (let i = 0; i < active.length; i++) {
            const f = active[i];
            const wIdx = f.idx * H + h;
            const g = clampGrad(f.val * dZ1 + l2Lambda * this.w1[wIdx]);
            this.mW1[wIdx] = b1 * this.mW1[wIdx] + (1 - b1) * g;
            this.vW1[wIdx] = b2 * this.vW1[wIdx] + (1 - b2) * g * g;
            this.w1[wIdx] -= (learningRate * (this.mW1[wIdx] / bc1)) / (Math.sqrt(this.vW1[wIdx] / bc2) + eps);
          }
        }
        return;
      }

      // SGD + Momentum güncellemesi
      const mom = 0.85;
      for (let h = 0; h < H; h++) {
        const offset = h * O;
        for (let o = 0; o < O; o++) {
          const idx = offset + o;
          const g = clampGrad(a1[h] * dZ2[o] + l2Lambda * this.w2[idx]);
          this.velW2[idx] = mom * this.velW2[idx] - learningRate * g;
          this.w2[idx] += this.velW2[idx];
        }
      }

      for (let o = 0; o < O; o++) {
        this.velB2[o] = mom * this.velB2[o] - learningRate * dZ2[o];
        this.b2[o] += this.velB2[o];
      }

      for (let h = 0; h < H; h++) {
        const deriv = z1[h] > 0 ? 1 : 0.05;
        const dZ1 = clampGrad(dA1[h] * deriv);
        this.velB1[h] = mom * this.velB1[h] - learningRate * dZ1;
        this.b1[h] += this.velB1[h];

        for (let i = 0; i < active.length; i++) {
          const f = active[i];
          const wIdx = f.idx * H + h;
          const g = clampGrad(f.val * dZ1 + l2Lambda * this.w1[wIdx]);
          this.velW1[wIdx] = mom * this.velW1[wIdx] - learningRate * g;
          this.w1[wIdx] += this.velW1[wIdx];
        }
      }
    }

    evaluateEncoded(encodedSet) {
      if (!encodedSet.length) return { loss: 0, accuracy: 0 };
      let totalLoss = 0;
      let correct = 0;
      let counted = 0;

      for (let i = 0; i < encodedSet.length; i++) {
        const item = encodedSet[i];
        if (!item.active.length) continue;
        const { probs } = this.forward(item.active, 0, null);
        totalLoss += -Math.log(Math.max(probs[item.labelIdx], 1e-12));

        let bestIdx = 0;
        for (let o = 1; o < this.outputSize; o++) {
          if (probs[o] > probs[bestIdx]) bestIdx = o;
        }
        if (bestIdx === item.labelIdx) correct += 1;
        counted += 1;
      }

      if (!counted) return { loss: 0, accuracy: 0 };
      return {
        loss: totalLoss / counted,
        accuracy: Math.round((correct / counted) * 100)
      };
    }

    trainSyncForTest(samples, options = {}) {
      const epochs = options.epochs || 20;
      const learningRate = options.learningRate || 0.04;
      const optimizer = options.optimizer || "adam";
      const encoded = this.buildVocabulary(samples);
      this.initWeights(77);

      const rng = createSeededRandom(11);
      for (let e = 0; e < epochs; e++) {
        for (let i = 0; i < encoded.length; i++) {
          const item = encoded[i];
          if (!item.active.length) continue;
          const cache = this.forward(item.active, 0, rng);
          this.backward(item.active, item.labelIdx, cache, {
            learningRate,
            l2Lambda: 0.0005,
            optimizer
          });
        }
      }
      return this.evaluateEncoded(encoded);
    }

    trainAsync(samples, options = {}, onEpoch = null, onComplete = null) {
      const epochs = Math.min(120, Math.max(5, Number(options.epochs) || 55));
      const optimizer = options.optimizer === "momentum" ? "momentum" : "adam";
      const learningRate = Math.min(0.25, Math.max(0.002, Number(options.learningRate) || 0.03));
      const dropoutRate = Math.min(0.45, Math.max(0, Number(options.dropoutRate) || 0));
      const l2Lambda = 0.0004;

      if (options.hiddenSize) this.setHiddenSize(options.hiddenSize);

      const currentToken = ++this.trainToken;
      this.isTraining = true;
      this.lossHistory = [];
      this.valLossHistory = [];
      this.accHistory = [];
      this.valAccHistory = [];
      this.epochsCompleted = 0;
      this.lastAccuracy = 0;
      this.lastValAccuracy = 0;

      const { trainSet, valSet } = this.splitStratified(samples, 2027);
      const encodedTrain = this.buildVocabulary(trainSet);
      const encodedVal = this.encodeSamples(valSet);
      this.initWeights(2027);

      const indices = encodedTrain.map((_, idx) => idx);
      const rng = createSeededRandom(42);
      let epoch = 0;

      const runChunk = () => {
        if (currentToken !== this.trainToken) return;
        const chunkEnd = Math.min(epochs, epoch + 3);

        while (epoch < chunkEnd) {
          for (let i = indices.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = indices[i];
            indices[i] = indices[j];
            indices[j] = tmp;
          }

          let totalLoss = 0;
          let correct = 0;
          let counted = 0;

          for (let k = 0; k < indices.length; k++) {
            const item = encodedTrain[indices[k]];
            if (!item.active.length) continue;

            const cache = this.forward(item.active, dropoutRate, rng);
            const targetProb = Math.max(cache.probs[item.labelIdx], 1e-12);
            const sampleLoss = -Math.log(targetProb);
            if (!Number.isFinite(sampleLoss)) {
              this.isTraining = false;
              if (onComplete) onComplete({ aborted: true, reason: "nan-loss" });
              return;
            }
            totalLoss += sampleLoss;

            let bestIdx = 0;
            for (let o = 1; o < this.outputSize; o++) {
              if (cache.probs[o] > cache.probs[bestIdx]) bestIdx = o;
            }
            if (bestIdx === item.labelIdx) correct += 1;
            counted += 1;

            this.backward(item.active, item.labelIdx, cache, {
              learningRate,
              l2Lambda,
              optimizer
            });
          }

          const avgLoss = counted ? totalLoss / counted : 0;
          const trainAcc = counted ? Math.round((correct / counted) * 100) : 0;
          const valMetrics = this.evaluateEncoded(encodedVal);

          epoch += 1;
          this.lossHistory.push(avgLoss);
          this.valLossHistory.push(valMetrics.loss);
          this.accHistory.push(trainAcc);
          this.valAccHistory.push(valMetrics.accuracy);
          this.epochsCompleted = epoch;
          this.lastAccuracy = trainAcc;
          this.lastValAccuracy = valMetrics.accuracy;

          if (onEpoch) {
            onEpoch({
              epoch,
              totalEpochs: epochs,
              loss: avgLoss,
              valLoss: valMetrics.loss,
              accuracy: trainAcc,
              valAccuracy: valMetrics.accuracy,
              vocabSize: this.inputSize,
              paramCount: this.getParamCount(),
              trainCount: encodedTrain.length,
              valCount: encodedVal.length
            });
          }
        }

        if (epoch < epochs) {
          setTimeout(runChunk, 16);
        } else {
          this.isTraining = false;
          if (onComplete) {
            onComplete({
              aborted: false,
              epochs,
              loss: this.lossHistory[this.lossHistory.length - 1] || 0,
              valLoss: this.valLossHistory[this.valLossHistory.length - 1] || 0,
              accuracy: this.lastAccuracy,
              valAccuracy: this.lastValAccuracy,
              vocabSize: this.inputSize,
              paramCount: this.getParamCount()
            });
          }
        }
      };

      runChunk();
    }

    predict(rawText) {
      if (!this.outputSize || !this.inputSize) {
        return { top: [], confidence: 0, coverage: 0, coreHits: 0, activeCount: 0 };
      }

      const feats = extractFeatures(rawText);
      if (!feats.length) {
        return { top: [], confidence: 0, coverage: 0, coreHits: 0, activeCount: 0 };
      }

      const vec = this.vectorizeFromFeatures(feats);
      if (!vec.activeCount) {
        return { top: [], confidence: 0, coverage: 0, coreHits: 0, activeCount: 0 };
      }

      const { a1, probs } = this.forward(vec.active, 0, null);
      const ranked = this.labels
        .map((label, idx) => ({ label, prob: probs[idx] }))
        .sort((a, b) => b.prob - a.prob)
        .slice(0, 5);

      // Görselleştirme için en güçlü 6 giriş özelliği ve gizli katman çıktısı
      const topInputs = vec.active
        .slice()
        .sort((a, b) => b.val - a.val)
        .slice(0, 6)
        .map((f) => ({
          name: f.key.replace(/^[a-z0-9]+:/, ""),
          val: f.val
        }));

      this.lastSnapshot = {
        topInputs,
        hidden: Array.from(a1),
        topOutputs: ranked.slice(0, 5)
      };

      return {
        top: ranked,
        confidence: ranked[0] ? ranked[0].prob : 0,
        coverage: vec.totalCount ? vec.activeCount / vec.totalCount : 0,
        coreHits: vec.coreHits,
        activeCount: vec.activeCount
      };
    }
  }

  window.OnKocNeuralNet = {
    NeuralIntentClassifier,
    normalizeTurkish,
    stemTurkishWord,
    extractFeatures
  };
})();
