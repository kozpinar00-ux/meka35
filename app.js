// ================== SABİTLER ==================
const STORAGE_KEYS = {
  history: "meka35_onkoc_v02_history",
  theme: "meka35_onkoc_theme",
  memory: "meka35_onkoc_hafiza",
  notes: "meka35_onkoc_notlar"
};

const WELCOME_MESSAGE =
  "Merhaba! Ben ÖnKoç v0.2 🤖\n" +
  "Yenilikler: Canlı Pomodoro barı, tam kelime eşleştirme, güvenli hesap makinesi, tekil not silme ('not sil 2'), sesli okuma ve .txt indirme.\n" +
  "Tüm komutlar için 'yardım' yazabilirsin.";

const pomodoroState = {
  intervalId: null,
  endTime: 0,
  remainingSeconds: 0,
  paused: false
};

let activeSpeechBtn = null;

// ================== DOM ELEMENTLERİ ==================
const chatContainer = document.getElementById("chatContainer");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const themeBtn = document.getElementById("themeBtn");
const exportBtn = document.getElementById("exportBtn");
const clearBtn = document.getElementById("clearBtn");
const quickActions = document.getElementById("quickActions");
const pomodoroBar = document.getElementById("pomodoroBar");
const pomodoroTime = document.getElementById("pomodoroTime");
const pomodoroPauseBtn = document.getElementById("pomodoroPauseBtn");
const pomodoroStopBtn = document.getElementById("pomodoroStopBtn");

// ================== GÜVENLİ DEPOLAMA ==================
function safeReadJson(key, fallback, validator) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (validator && !validator(parsed)) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Depolama dolu veya gizli mod engelli olabilir; arayüzü kırma
  }
}

function safeReadText(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWriteText(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sessizce atla
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Sessizce atla
  }
}

function isPlainObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}

// ================== METİN & ZAMAN YARDIMCILARI ==================
function normalizeText(text) {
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

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function getCurrentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function formatCountdown(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

// ================== GÜVENLİ MATEMATİK AYRIŞTIRICISI ==================
// eval() veya Function() kullanmadan +, -, *, /, %, () işlemlerini çözer
function evaluateMathExpression(rawInput) {
  const cleaned = rawInput
    .trim()
    .replaceAll(",", ".")
    .replaceAll("×", "*")
    .replaceAll("÷", "/");

  if (!cleaned || !/^[0-9+\-*/().%\s]+$/.test(cleaned)) return null;
  if (!/\d/.test(cleaned)) return null;
  // Tek başına sayı (örn. 1453, 1923) işlem sayılmaz, bilgi bankasına geçer
  if (/^\d+(?:\.\d+)?$/.test(cleaned)) return null;

  const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()%]/g);
  const compact = cleaned.replace(/\s+/g, "");
  if (!tokens || tokens.join("") !== compact) {
    return { ok: false, message: "İşlem hatalı görünüyor, kontrol edip tekrar yazar mısın?" };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression() {
    let left = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseFactor();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const right = parseFactor();
      if (op === "*") {
        left *= right;
      } else {
        if (right === 0) throw new Error("zero-div");
        left = op === "/" ? left / right : left % right;
      }
    }
    return left;
  }

  function parseFactor() {
    const token = peek();
    if (token === "+" || token === "-") {
      consume();
      const value = parseFactor();
      return token === "-" ? -value : value;
    }
    if (token === "(") {
      consume();
      const value = parseExpression();
      if (consume() !== ")") throw new Error("unclosed-paren");
      return value;
    }
    if (token !== undefined && /^\d+(?:\.\d+)?$/.test(token)) {
      consume();
      return parseFloat(token);
    }
    throw new Error("unexpected-token");
  }

  try {
    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) {
      throw new Error("invalid-expr");
    }
    return { ok: true, value: Number(result.toFixed(10)) };
  } catch (err) {
    if (err.message === "zero-div") {
      return { ok: false, message: "Sıfıra bölme yapılamaz." };
    }
    return { ok: false, message: "İşlem hatalı görünüyor, kontrol edip tekrar yazar mısın?" };
  }
}

// ================== ARAÇLAR ==================
function convertUnit(rawText) {
  const match = rawText
    .trim()
    .toLocaleLowerCase("tr-TR")
    .match(/^(-?\d+(?:[.,]\d+)?)\s*(km|mil|cm|kg|lb|lt|ml|c|f|k|m|g)\s*(?:to|->|>|kaç|kac)\s*(km|mil|cm|kg|lb|lt|ml|c|f|k|m|g)$/);

  if (!match) return null;

  const value = parseFloat(match[1].replace(",", "."));
  const from = match[2];
  const to = match[3];
  const converter = window.OnKocData.unitConversions[`${from}->${to}`];

  if (!converter) {
    return "Desteklenen dönüşümler: C↔F, C↔K, km↔mil, km↔m, m↔cm, kg↔lb, kg↔g, lt↔ml.";
  }
  return `🔄 ${value} ${from.toUpperCase()} = ${converter(value)}`;
}

function generatePassword(length = 14) {
  const safeLen = Math.min(32, Math.max(8, length));
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
  let password = "";

  if (window.crypto && typeof window.crypto.getRandomValues === "function") {
    const buffer = new Uint32Array(safeLen);
    window.crypto.getRandomValues(buffer);
    for (let i = 0; i < safeLen; i++) {
      password += chars[buffer[i] % chars.length];
    }
  } else {
    for (let i = 0; i < safeLen; i++) {
      password += chars[Math.floor(Math.random() * chars.length)];
    }
  }

  return `🔐 Güçlü şifre önerisi (${safeLen} karakter):\n${password}`;
}

// ================== CANLI POMODORO ==================
function playCompletionBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ses engellenmişse sessizce geç
  }
}

function startPomodoro(minutes) {
  stopPomodoro();
  const safeMinutes = Math.min(120, Math.max(1, minutes));
  pomodoroState.remainingSeconds = safeMinutes * 60;
  pomodoroState.endTime = Date.now() + pomodoroState.remainingSeconds * 1000;
  pomodoroState.paused = false;

  pomodoroTime.textContent = formatCountdown(pomodoroState.remainingSeconds);
  pomodoroPauseBtn.textContent = "Duraklat";
  pomodoroBar.classList.remove("hidden");

  pomodoroState.intervalId = setInterval(tickPomodoro, 500);
  return `⏱️ ${safeMinutes} dakikalık Pomodoro başlatıldı! Üst çubuktan takip edebilir, duraklatabilir veya iptal edebilirsin.`;
}

function tickPomodoro() {
  if (pomodoroState.paused) return;
  const remaining = Math.max(0, Math.ceil((pomodoroState.endTime - Date.now()) / 1000));
  pomodoroState.remainingSeconds = remaining;
  pomodoroTime.textContent = formatCountdown(remaining);

  if (remaining === 0) {
    stopPomodoro();
    playCompletionBeep();
    addMessage("⏰ Pomodoro süresi doldu! Şimdi kısa bir mola verebilirsin.", "ai");
  }
}

function togglePausePomodoro() {
  if (!pomodoroState.intervalId) return;
  if (!pomodoroState.paused) {
    pomodoroState.paused = true;
    pomodoroPauseBtn.textContent = "Devam";
  } else {
    pomodoroState.paused = false;
    pomodoroState.endTime = Date.now() + pomodoroState.remainingSeconds * 1000;
    pomodoroPauseBtn.textContent = "Duraklat";
  }
}

function stopPomodoro() {
  if (pomodoroState.intervalId) {
    clearInterval(pomodoroState.intervalId);
    pomodoroState.intervalId = null;
  }
  pomodoroState.remainingSeconds = 0;
  pomodoroState.paused = false;
  pomodoroPauseBtn.textContent = "Duraklat";
  pomodoroBar.classList.add("hidden");
}

// ================== NİYET PUANLAMA MOTORU ==================
// Alt dize yerine kelime sınırı kontrolü yaparak kısa kelime hatalarını önler
function findBestIntent(normalizedText) {
  const padded = ` ${normalizedText} `;
  const inputWords = normalizedText.split(" ").filter(Boolean);
  let bestScore = 0;
  let bestIntent = null;

  for (const intent of window.OnKocData.intents) {
    let score = 0;
    for (const keyword of intent.keywords) {
      if (keyword.includes(" ")) {
        if (padded.includes(` ${keyword} `)) score += 4;
      } else if (inputWords.includes(keyword)) {
        score += 3;
      } else if (keyword.length >= 4) {
        const hasPrefixMatch = inputWords.some(
          (word) => word.length >= 4 && (word.startsWith(keyword) || keyword.startsWith(word))
        );
        if (hasPrefixMatch) score += 1.5;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
    }
  }

  return bestScore >= 1.5 ? bestIntent : null;
}

// ================== ÖĞRENME & NOT KOMUTLARI ==================
function handleMemoryCommand(rawText, normalizedText) {
  const learnMatch = rawText.match(/^(?:öğren|ogren)\s*:\s*([\s\S]+)$/i);
  if (learnMatch) {
    const content = learnMatch[1];
    const eqIndex = content.indexOf("=");
    if (eqIndex === -1) return "Örnek kullanım: öğren: favori rengim = mavi";

    const questionRaw = content.slice(0, eqIndex).trim();
    const answerRaw = content.slice(eqIndex + 1).trim();
    const questionKey = normalizeText(questionRaw);
    if (!questionKey || !answerRaw) return "Örnek kullanım: öğren: favori rengim = mavi";

    const memory = safeReadJson(STORAGE_KEYS.memory, {}, isPlainObject);
    memory[questionKey] = answerRaw;
    safeWriteJson(STORAGE_KEYS.memory, memory);
    return `✅ Öğrendim! "${questionRaw}" dediğinde "${answerRaw}" diyeceğim.`;
  }

  if (normalizedText === "hafiza" || normalizedText === "hafizam") {
    const memory = safeReadJson(STORAGE_KEYS.memory, {}, isPlainObject);
    const keys = Object.keys(memory);
    if (!keys.length) return "Hafızamda henüz özel bir bilgi yok. 'öğren: soru = cevap' yazarak öğretebilirsin.";
    return "🧠 Öğrendiklerim:\n" + keys.map((k, i) => `${i + 1}. ${k} → ${memory[k]}`).join("\n");
  }

  if (["hafiza sil", "hafizayi sil", "hafizayi temizle"].includes(normalizedText)) {
    safeRemove(STORAGE_KEYS.memory);
    return "🗑️ Öğrenilmiş hafıza temizlendi.";
  }

  const memory = safeReadJson(STORAGE_KEYS.memory, {}, isPlainObject);
  const padded = ` ${normalizedText} `;
  for (const savedKey of Object.keys(memory)) {
    if (savedKey && padded.includes(` ${savedKey} `)) {
      return memory[savedKey];
    }
  }

  return null;
}

function handleNoteCommand(rawText, normalizedText) {
  const noteMatch = rawText.match(/^not\s*:\s*([\s\S]*)$/i);
  if (noteMatch) {
    const noteText = noteMatch[1].trim();
    if (!noteText) return "Kaydedecek bir not yazmadın. Örnek: not: proje dosyasını güncelle";
    const notes = safeReadJson(STORAGE_KEYS.notes, [], Array.isArray);
    notes.push({ text: noteText, time: getCurrentTime() });
    safeWriteJson(STORAGE_KEYS.notes, notes);
    return `📝 Not kaydedildi (${notes.length}. not): "${noteText}"`;
  }

  if (normalizedText === "notlar" || normalizedText === "notlarim" || normalizedText.includes("notlari goster")) {
    const notes = safeReadJson(STORAGE_KEYS.notes, [], Array.isArray);
    if (!notes.length) return "Henüz kayıtlı notun yok. Eklemek için 'not: ...' yazabilirsin.";
    return "📝 Kayıtlı Notların:\n" + notes.map((n, i) => `${i + 1}. ${n.text} (${n.time})`).join("\n");
  }

  // Tekil not silme: "not sil 2"
  const deleteOneMatch = normalizedText.match(/^not sil (\d+)$/);
  if (deleteOneMatch) {
    const index = parseInt(deleteOneMatch[1], 10) - 1;
    const notes = safeReadJson(STORAGE_KEYS.notes, [], Array.isArray);
    if (!notes.length) return "Silinecek kayıtlı not yok.";
    if (index < 0 || index >= notes.length) {
      return `Geçersiz numara. 1 ile ${notes.length} arasında bir sayı yazabilirsin.`;
    }
    const [removed] = notes.splice(index, 1);
    safeWriteJson(STORAGE_KEYS.notes, notes);
    return `🗑️ ${index + 1}. not silindi: "${removed.text}"`;
  }

  if (["not sil", "notlari sil", "notlari temizle"].includes(normalizedText)) {
    safeRemove(STORAGE_KEYS.notes);
    return "🗑️ Tüm notların silindi.";
  }

  return null;
}

// ================== ANA CEVAP ÜRETİCİ ==================
function generateReply(rawText) {
  const normalizedText = normalizeText(rawText);

  const memoryReply = handleMemoryCommand(rawText, normalizedText);
  if (memoryReply) return memoryReply;

  const noteReply = handleNoteCommand(rawText, normalizedText);
  if (noteReply) return noteReply;

  // Pomodoro komutları
  if (normalizedText.includes("pomodoro iptal") || normalizedText.includes("sayaci durdur")) {
    if (pomodoroState.intervalId) {
      stopPomodoro();
      return "Pomodoro sayacı iptal edildi.";
    }
    return "Şu an çalışan bir Pomodoro sayacı yok.";
  }
  const pomoMatch = normalizedText.match(/^pomodoro(?:\s+(\d+))?/);
  if (pomoMatch) {
    const minutes = pomoMatch[1] ? parseInt(pomoMatch[1], 10) : 25;
    return startPomodoro(minutes);
  }

  // Birim çevirici
  const unitReply = convertUnit(rawText);
  if (unitReply) return unitReply;

  // Hızlı araçlar
  const words = normalizedText.split(" ");
  if (normalizedText.includes("zar at") || normalizedText === "zar") {
    return `🎲 Zar sonucu: ${Math.floor(Math.random() * 6) + 1}`;
  }
  if (normalizedText.includes("yazi tura")) {
    return `🪙 Sonuç: ${Math.random() < 0.5 ? "Yazı" : "Tura"}`;
  }
  const pwMatch = normalizedText.match(/^(?:sifre uret|sifre olustur|sifre)(?:\s+(\d+))?$/);
  if (pwMatch) {
    const len = pwMatch[1] ? parseInt(pwMatch[1], 10) : 14;
    return generatePassword(len);
  }
  if (words.includes("saat")) return `🕒 Şu an saat: ${getCurrentTime()}`;
  if (words.includes("tarih") || normalizedText.includes("bugun gunlerden")) {
    const now = new Date();
    return `📅 Bugün: ${now.toLocaleDateString("tr-TR", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    })}`;
  }

  // Güvenli matematik
  const mathResult = evaluateMathExpression(rawText);
  if (mathResult) {
    return mathResult.ok ? `🧮 Sonuç: ${mathResult.value}` : mathResult.message;
  }

  // Puanlamalı niyet eşleştirme
  const intent = findBestIntent(normalizedText);
  if (intent) return pickRandom(intent.replies);

  return `Bunu henüz bilmiyorum ama öğrenebilirim!\nŞöyle yazabilirsin:\nöğren: ${rawText} = cevabı buraya yaz`;
}

// ================== KOPYALA, SESLİ OKU & DIŞA AKTAR ==================
function copyToClipboard(text, btn) {
  const markCopied = () => {
    const original = btn.textContent;
    btn.textContent = "Kopyalandı ✓";
    setTimeout(() => { btn.textContent = original; }, 1400);
  };

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(text).then(markCopied).catch(() => fallbackCopy(text, markCopied));
  } else {
    fallbackCopy(text, markCopied);
  }
}

function fallbackCopy(text, onDone) {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    onDone();
  } catch {
    // Sessizce atla
  }
}

function toggleSpeak(text, btn) {
  if (!("speechSynthesis" in window)) return;

  if (activeSpeechBtn === btn) {
    window.speechSynthesis.cancel();
    btn.textContent = "Oku";
    activeSpeechBtn = null;
    return;
  }

  window.speechSynthesis.cancel();
  if (activeSpeechBtn) activeSpeechBtn.textContent = "Oku";

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "tr-TR";
  utterance.onend = () => {
    btn.textContent = "Oku";
    if (activeSpeechBtn === btn) activeSpeechBtn = null;
  };
  utterance.onerror = () => {
    btn.textContent = "Oku";
    if (activeSpeechBtn === btn) activeSpeechBtn = null;
  };

  activeSpeechBtn = btn;
  btn.textContent = "Durdur";
  window.speechSynthesis.speak(utterance);
}

function exportChatHistory() {
  const history = safeReadJson(STORAGE_KEYS.history, [], Array.isArray);
  if (!history.length) return;

  const lines = history.map((item) => {
    const sender = item.role === "user" ? "Kullanıcı" : "ÖnKoç";
    return `[${item.time || "--:--"}] ${sender}: ${item.text}`;
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([lines.join("\n\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `onkoc-sohbet-${dateStamp}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// ================== TEMA & DOM ==================
function applyTheme(theme) {
  document.body.classList.toggle("light", theme === "light");
  themeBtn.textContent = theme === "light" ? "🌙" : "☀️";
}

function renderMessage(text, role, time) {
  const row = document.createElement("div");
  row.className = `message-row ${role === "user" ? "user-row" : "ai-row"}`;

  const bubble = document.createElement("div");
  bubble.className = `message ${role}`;
  bubble.textContent = text;

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const timeEl = document.createElement("span");
  timeEl.className = "message-time";
  timeEl.textContent = time || getCurrentTime();
  meta.appendChild(timeEl);

  if (role === "ai") {
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "msg-action-btn";
    copyBtn.textContent = "Kopyala";
    copyBtn.addEventListener("click", () => copyToClipboard(text, copyBtn));
    meta.appendChild(copyBtn);

    if ("speechSynthesis" in window) {
      const speakBtn = document.createElement("button");
      speakBtn.type = "button";
      speakBtn.className = "msg-action-btn";
      speakBtn.textContent = "Oku";
      speakBtn.addEventListener("click", () => toggleSpeak(text, speakBtn));
      meta.appendChild(speakBtn);
    }
  }

  row.appendChild(bubble);
  row.appendChild(meta);
  chatContainer.appendChild(row);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function addMessage(text, role) {
  const time = getCurrentTime();
  renderMessage(text, role, time);

  const history = safeReadJson(STORAGE_KEYS.history, [], Array.isArray);
  history.push({ text, role, time });
  safeWriteJson(STORAGE_KEYS.history, history.slice(-100));
}

function handleSend(overrideText) {
  const text = (overrideText ?? userInput.value).trim();
  if (!text) return;

  addMessage(text, "user");
  if (!overrideText) userInput.value = "";

  const typingEl = document.createElement("div");
  typingEl.className = "message ai typing";
  typingEl.textContent = "ÖnKoç düşünüyor...";
  chatContainer.appendChild(typingEl);
  chatContainer.scrollTop = chatContainer.scrollHeight;

  const reply = generateReply(text);
  setTimeout(() => {
    typingEl.remove();
    addMessage(reply, "ai");
  }, 260);
}

// ================== BAŞLATMA & OLAYLAR ==================
function initApp() {
  applyTheme(safeReadText(STORAGE_KEYS.theme, "dark"));

  const history = safeReadJson(STORAGE_KEYS.history, [], Array.isArray);
  if (history.length) {
    history.forEach((item) => {
      if (item && typeof item.text === "string" && (item.role === "user" || item.role === "ai")) {
        renderMessage(item.text, item.role, item.time);
      }
    });
  } else {
    addMessage(WELCOME_MESSAGE, "ai");
  }
}

themeBtn.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("light") ? "dark" : "light";
  safeWriteText(STORAGE_KEYS.theme, nextTheme);
  applyTheme(nextTheme);
});

exportBtn.addEventListener("click", exportChatHistory);

clearBtn.addEventListener("click", () => {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  activeSpeechBtn = null;
  safeRemove(STORAGE_KEYS.history);
  chatContainer.innerHTML = "";
  addMessage("Sohbet temizlendi. (Öğrettiklerin ve notların cihazında korunuyor!)", "ai");
});

sendBtn.addEventListener("click", () => handleSend());
userInput.addEventListener("keyup", (e) => {
  if (e.key === "Enter") handleSend();
});

quickActions.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (chip && chip.dataset.text) handleSend(chip.dataset.text);
});

pomodoroPauseBtn.addEventListener("click", togglePausePomodoro);
pomodoroStopBtn.addEventListener("click", () => {
  stopPomodoro();
  addMessage("Pomodoro sayacı iptal edildi.", "ai");
});

window.addEventListener("DOMContentLoaded", initApp);
