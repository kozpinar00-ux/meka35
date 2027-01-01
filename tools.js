// ÖnKoç v0.3 araç motoru: güvenli matematik ayrıştırıcısı, 8 kategorili çevirici ve öz-testler
(function () {
  const MATH_CONSTANTS = {
    pi: Math.PI,
    e: Math.E
  };

  const MATH_FUNCTIONS = {
    sqrt: (x) => Math.sqrt(x),
    abs: (x) => Math.abs(x),
    round: (x) => Math.round(x),
    floor: (x) => Math.floor(x),
    ceil: (x) => Math.ceil(x),
    sin: (x) => Math.sin(x),
    cos: (x) => Math.cos(x),
    tan: (x) => Math.tan(x),
    sind: (x) => Math.sin((x * Math.PI) / 180),
    cosd: (x) => Math.cos((x * Math.PI) / 180),
    tand: (x) => Math.tan((x * Math.PI) / 180),
    log: (x) => Math.log10(x),
    ln: (x) => Math.log(x),
    pow: (a, b) => Math.pow(a, b),
    min: (...args) => Math.min(...args),
    max: (...args) => Math.max(...args)
  };

  // eval() veya Function() olmadan recursive-descent bilimsel ifade ayrıştırıcısı
  function evaluateMathExpression(rawInput) {
    const cleaned = String(rawInput)
      .trim()
      .toLocaleLowerCase("en-US")
      .replaceAll(",", ".")
      .replaceAll("×", "*")
      .replaceAll("÷", "/")
      .replaceAll("π", "pi");

    if (!cleaned) return null;
    // Tek başına pozitif sayı bilgi bankasına düşer (örn. 1453, 1923, 1915)
    if (/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
    if (!/^[a-z0-9+\-*/%^().,\s]+$/.test(cleaned)) return null;
    // En az bir operatör veya fonksiyon çağrısı içermeli; normal kelimeleri reddet
    const hasOperator = /[+\-*/%^]/.test(cleaned);
    const hasFnCall = /[a-z]+\s*\(/.test(cleaned);
    if (!hasOperator && !hasFnCall) return null;
    if (!/\d|\bpi\b|\be\b/.test(cleaned)) return null;

    const tokens = [];
    let i = 0;
    while (i < cleaned.length) {
      const ch = cleaned[i];
      if (/\s/.test(ch)) { i += 1; continue; }

      if (/[0-9.]/.test(ch)) {
        let numStr = "";
        while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
          numStr += cleaned[i++];
        }
        if ((numStr.match(/\./g) || []).length > 1) {
          return { ok: false, message: "Sayı biçimi hatalı görünüyor." };
        }
        tokens.push({ type: "num", value: parseFloat(numStr) });
        continue;
      }

      if (/[a-z]/.test(ch)) {
        let name = "";
        while (i < cleaned.length && /[a-z]/.test(cleaned[i])) {
          name += cleaned[i++];
        }
        tokens.push({ type: "id", value: name });
        continue;
      }

      if ("+-*/%^(),".includes(ch)) {
        tokens.push({ type: "op", value: ch });
        i += 1;
        continue;
      }

      return null;
    }

    // Tüm kimlikler tanımlı sabit veya fonksiyon değilse normal sohbet metnidir
    for (const t of tokens) {
      if (t.type === "id" && !(t.value in MATH_CONSTANTS) && !(t.value in MATH_FUNCTIONS)) {
        return null;
      }
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpression() {
      let left = parseTerm();
      while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseUnary();
      while (peek() && peek().type === "op" && ["*", "/", "%"].includes(peek().value)) {
        const op = consume().value;
        const right = parseUnary();
        if (op === "*") left *= right;
        else {
          if (right === 0) throw new Error("zero-div");
          left = op === "/" ? left / right : left % right;
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const val = parseUnary();
        return op === "-" ? -val : val;
      }
      return parsePower();
    }

    // Sağdan ilişkili üs alma: 2^3^2 = 512
    function parsePower() {
      let base = parsePrimary();
      if (peek() && peek().type === "op" && peek().value === "^") {
        consume();
        const exp = parseUnary();
        base = Math.pow(base, exp);
      }
      return base;
    }

    function parsePrimary() {
      const token = peek();
      if (!token) throw new Error("unexpected-end");

      if (token.type === "num") {
        consume();
        return token.value;
      }

      if (token.type === "id") {
        consume();
        if (token.value in MATH_CONSTANTS && (!peek() || peek().value !== "(")) {
          return MATH_CONSTANTS[token.value];
        }
        if (token.value in MATH_FUNCTIONS) {
          if (!peek() || peek().value !== "(") throw new Error("missing-paren");
          consume();
          const args = [];
          if (!peek() || peek().value !== ")") {
            args.push(parseExpression());
            while (peek() && peek().type === "op" && peek().value === ",") {
              consume();
              args.push(parseExpression());
            }
          }
          if (!peek() || peek().value !== ")") throw new Error("unclosed-paren");
          consume();
          return MATH_FUNCTIONS[token.value](...args);
        }
        throw new Error("unknown-id");
      }

      if (token.type === "op" && token.value === "(") {
        consume();
        const value = parseExpression();
        if (!peek() || peek().value !== ")") throw new Error("unclosed-paren");
        consume();
        return value;
      }

      throw new Error("unexpected-token");
    }

    try {
      const result = parseExpression();
      if (pos !== tokens.length || !Number.isFinite(result)) throw new Error("invalid-expr");
      const cleanVal = Math.abs(result) < 1e-12 ? 0 : Number(result.toFixed(10));
      return { ok: true, value: cleanVal };
    } catch (err) {
      if (err.message === "zero-div") return { ok: false, message: "Sıfıra bölme yapılamaz." };
      return { ok: false, message: "İşlem hatalı görünüyor, kontrol edip tekrar yazar mısın?" };
    }
  }

  // Birim takma adlarını kanonik anahtarlara dönüştürür
  const UNIT_ALIASES = {
    "°c": "c", celsius: "c", santigrat: "c",
    "°f": "f", fahrenheit: "f",
    kelvin: "k",
    inc: "inch", "inç": "inch", in: "inch",
    foot: "ft", feet: "ft",
    mile: "mil", mi: "mil",
    l: "lt", litre: "lt",
    m3: "m3", "m³": "m3",
    byte: "b",
    s: "sn", sec: "sn", saniye: "sn",
    dakika: "dk", min: "dk",
    sa: "saat", hr: "saat", h: "saat",
    "gün": "gun", day: "gun",
    "km/h": "kmh", "km/sa": "kmh", kmh: "kmh",
    "m/s": "ms", ms: "ms",
    mph: "mph",
    derece: "deg", "°": "deg",
    radyan: "rad"
  };

  function canonicalUnit(token) {
    const lower = String(token).trim().toLocaleLowerCase("tr-TR");
    return UNIT_ALIASES[lower] || lower;
  }

  function findUnitGroup(fromUnit, toUnit) {
    const groups = window.OnKocData.unitGroups;
    for (const key of Object.keys(groups)) {
      const group = groups[key];
      if (fromUnit in group.units && toUnit in group.units) return { key, group };
    }
    return null;
  }

  function convertUnitStructured(value, fromRaw, toRaw) {
    if (!Number.isFinite(value)) return { ok: false, message: "Geçerli bir sayı gir." };
    const from = canonicalUnit(fromRaw);
    const to = canonicalUnit(toRaw);
    const match = findUnitGroup(from, to);

    if (!match) {
      return { ok: false, message: "Bu iki birim aynı kategoride değil veya desteklenmiyor." };
    }

    const { group } = match;
    let result = value;

    if (group.special) {
      let celsius = value;
      if (from === "f") celsius = ((value - 32) * 5) / 9;
      else if (from === "k") celsius = value - 273.15;

      if (to === "c") result = celsius;
      else if (to === "f") result = (celsius * 9) / 5 + 32;
      else if (to === "k") result = celsius + 273.15;

      return {
        ok: true,
        result: Number(result.toFixed(4)),
        fromLabel: group.units[from],
        toLabel: group.units[to]
      };
    }

    const baseVal = value * group.units[from].factor;
    result = baseVal / group.units[to].factor;

    return {
      ok: true,
      result: Number(result.toFixed(6)),
      fromLabel: group.units[from].label,
      toLabel: group.units[to].label
    };
  }

  function convertUnit(rawText) {
    const match = String(rawText)
      .trim()
      .toLocaleLowerCase("tr-TR")
      .match(/^(-?\d+(?:[.,]\d+)?)\s*([a-z0-9°çğıöşü/³]+)\s*(?:to|->|>|kaç|kac)\s*([a-z0-9°çğıöşü/³]+)$/);

    if (!match) return null;
    const value = parseFloat(match[1].replace(",", "."));
    const conv = convertUnitStructured(value, match[2], match[3]);
    if (!conv.ok) return null;
    return `🔄 ${value} ${conv.fromLabel} = ${conv.result} ${conv.toLabel}`;
  }

  function calculateEntropy(password, poolSize) {
    if (!password || poolSize <= 1) return { bits: 0, label: "Zayıf" };
    const bits = Math.round(password.length * Math.log2(poolSize));
    if (bits < 45) return { bits, label: "Zayıf" };
    if (bits < 65) return { bits, label: "Orta" };
    if (bits < 85) return { bits, label: "Güçlü" };
    return { bits, label: "Çok Güçlü" };
  }

  function generatePassword(options = {}) {
    const length = Math.min(32, Math.max(8, Number(options.length) || 14));
    let pool = "abcdefghijkmnopqrstuvwxyz";
    if (options.upper !== false) pool += "ABCDEFGHJKLMNPQRSTUVWXYZ";
    if (options.digits !== false) pool += "23456789";
    if (options.symbols !== false) pool += "!@#$%&*?-_";

    let password = "";
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const buf = new Uint32Array(length);
      window.crypto.getRandomValues(buf);
      for (let i = 0; i < length; i++) password += pool[buf[i] % pool.length];
    } else {
      for (let i = 0; i < length; i++) password += pool[Math.floor(Math.random() * pool.length)];
    }

    return {
      password,
      entropy: calculateEntropy(password, pool.length)
    };
  }

  // Çoklu zar atışı: zar, zar at, d20, 2d6, 3d10
  function rollDiceExpr(rawText) {
    const clean = String(rawText).trim().toLocaleLowerCase("tr-TR");
    if (clean === "zar" || clean === "zar at") {
      const roll = Math.floor(Math.random() * 6) + 1;
      return `🎲 Zar sonucu (1d6): ${roll}`;
    }

    const match = clean.match(/^(\d{1,2})?d(\d{1,4})$/);
    if (!match) return null;

    const count = Math.min(12, Math.max(1, match[1] ? parseInt(match[1], 10) : 1));
    const sides = Math.min(1000, Math.max(2, parseInt(match[2], 10)));
    const rolls = [];
    let sum = 0;
    for (let i = 0; i < count; i++) {
      const val = Math.floor(Math.random() * sides) + 1;
      rolls.push(val);
      sum += val;
    }

    if (count === 1) return `🎲 Zar sonucu (1d${sides}): ${rolls[0]}`;
    return `🎲 Zar (${count}d${sides}): [${rolls.join(", ")}] → Toplam: ${sum}`;
  }

  function calculatePercentage(rawText) {
    const m = String(rawText).trim().match(/^%\s*(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)$/);
    if (!m) return null;
    const pct = parseFloat(m[1].replace(",", "."));
    const total = parseFloat(m[2].replace(",", "."));
    const val = Number(((total * pct) / 100).toFixed(4));
    return `📊 ${total} sayısının %${pct} kadarı = ${val}`;
  }

  function analyzeText(rawText) {
    const text = String(rawText).trim();
    if (!text) return null;
    const words = text.split(/\s+/).filter(Boolean);
    const charsWithSpaces = text.length;
    const charsNoSpaces = text.replace(/\s+/g, "").length;
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length || 1;
    const readSec = Math.max(1, Math.round((words.length / 200) * 60));
    return (
      `📄 Metin Analizi:\n` +
      `• Kelime: ${words.length}\n` +
      `• Karakter (boşluklu / boşluksuz): ${charsWithSpaces} / ${charsNoSpaces}\n` +
      `• Cümle tahmini: ${sentences}\n` +
      `• Tahmini okuma süresi: ~${readSec} sn`
    );
  }

  function pickFromList(rawList) {
    const items = String(rawList)
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (items.length < 2) {
      return "En az 2 seçenek yazmalısın. Örnek: seç: pizza, makarna, tost";
    }
    const chosen = items[Math.floor(Math.random() * items.length)];
    return `🎯 ${items.length} seçenek arasından seçimim: ${chosen}`;
  }

  // Yan etkisiz otomatik öz-test (Self-Test) paketi
  function runDiagnostics() {
    const results = [];

    function assertTest(name, fn) {
      try {
        const detail = fn();
        results.push({ name, passed: true, detail: detail || "OK" });
      } catch (err) {
        results.push({ name, passed: false, detail: err.message || String(err) });
      }
    }

    assertTest("Türkçe normalize (İ/ı/ş/ğ)", () => {
      const out = window.OnKocNeuralNet.normalizeTurkish("Işık Hızı Şehir ĞÜÖÇ");
      if (out !== "isik hizi sehir guoc") throw new Error(`Beklenen 'isik hizi sehir guoc', gelen '${out}'`);
      return out;
    });

    assertTest("Tek sayı yılda işlem yok (1453)", () => {
      const res = evaluateMathExpression("1453");
      if (res !== null) throw new Error("1453 matematik olarak yorumlandı");
      return "Bilgi bankasına paslandı";
    });

    assertTest("Bilimsel matematik (sqrt + üs)", () => {
      const res = evaluateMathExpression("sqrt(144) + 2^5");
      if (!res || !res.ok || res.value !== 44) throw new Error(`Beklenen 44, gelen ${JSON.stringify(res)}`);
      return "sqrt(144)+2^5 = 44";
    });

    assertTest("Sağdan ilişkili üs (2^3^2)", () => {
      const res = evaluateMathExpression("2^3^2");
      if (!res || !res.ok || res.value !== 512) throw new Error(`Beklenen 512, gelen ${JSON.stringify(res)}`);
      return "2^3^2 = 512";
    });

    assertTest("Sıfıra bölme koruması", () => {
      const res = evaluateMathExpression("10 / 0");
      if (!res || res.ok) throw new Error("Sıfıra bölme engellenmedi");
      return res.message;
    });

    assertTest("Sıcaklık çevirimi (0 C → F)", () => {
      const res = convertUnitStructured(0, "c", "f");
      if (!res.ok || res.result !== 32) throw new Error(`Beklenen 32, gelen ${JSON.stringify(res)}`);
      return "0 °C = 32 °F";
    });

    assertTest("Veri çevirimi (2 GB → MB)", () => {
      const res = convertUnitStructured(2, "gb", "mb");
      if (!res.ok || res.result !== 2048) throw new Error(`Beklenen 2048, gelen ${JSON.stringify(res)}`);
      return "2 GB = 2048 MB";
    });

    assertTest("Hız çevirimi (36 km/h → m/s)", () => {
      const res = convertUnitStructured(36, "km/h", "m/s");
      if (!res.ok || Math.abs(res.result - 10) > 0.001) throw new Error(`Beklenen 10, gelen ${JSON.stringify(res)}`);
      return "36 km/h = 10 m/s";
    });

    assertTest("Yüzde hesabı (%20 150)", () => {
      const out = calculatePercentage("%20 150");
      if (!out || !out.includes("30")) throw new Error(`Hatalı çıktı: ${out}`);
      return out;
    });

    assertTest("Şifre entropisi (16 karakter)", () => {
      const { password, entropy } = generatePassword({ length: 16 });
      if (password.length !== 16 || entropy.bits < 70) throw new Error(`Beklenmeyen değer: ${entropy.bits} bit`);
      return `${entropy.bits} bit (${entropy.label})`;
    });

    assertTest("Sinir ağı Softmax & öğrenme", () => {
      const testNet = new window.OnKocNeuralNet.NeuralIntentClassifier({ hiddenSize: 8 });
      const sampleData = [
        { label: "a", text: "elma armut meyve" },
        { label: "a", text: "muz elma sepeti" },
        { label: "b", text: "araba motor teker" },
        { label: "b", text: "hizli araba yarisi" }
      ];
      const metrics = testNet.trainSyncForTest(sampleData, { epochs: 25, learningRate: 0.05 });
      const pred = testNet.predict("taze elma");
      const probSum = pred.top.reduce((acc, item) => acc + item.prob, 0);
      if (Math.abs(probSum - 1) > 0.02) throw new Error(`Olasılık toplamı 1 değil: ${probSum}`);
      if (metrics.accuracy < 75) throw new Error(`Eğitim doğruluğu düşük: %${metrics.accuracy}`);
      return `Doğruluk %${metrics.accuracy}, P(elma→a)=%${Math.round(pred.top[0].prob * 100)}`;
    });

    const passed = results.filter((r) => r.passed).length;
    return {
      total: results.length,
      passed,
      failed: results.length - passed,
      results
    };
  }

  window.OnKocTools = {
    evaluateMathExpression,
    convertUnit,
    convertUnitStructured,
    generatePassword,
    calculateEntropy,
    rollDiceExpr,
    calculatePercentage,
    analyzeText,
    pickFromList,
    runDiagnostics
  };
})();
