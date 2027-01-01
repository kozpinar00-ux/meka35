// ================== SABİTLER & DEPOLAMA ==================
const STORAGE_KEYS = {
  history: "meka35_onkoc_v03_history",
  legacyHistory: "meka35_onkoc_v02_history",
  theme: "meka35_onkoc_theme",
  memory: "meka35_onkoc_hafiza",
  notes: "meka35_onkoc_notlar",
  customSamples: "meka35_onkoc_nn_samples",
  nnConfig: "meka35_onkoc_nn_config",
  pomoStats: "meka35_onkoc_pomo_stats"
};

const DEFAULT_NN_CONFIG = {
  optimizer: "adam",
  hiddenSize: 24,
  epochs: 55,
  learningRate: 0.03,
  dropoutRate: 0.15,
  threshold: 0.40
};

const BASE_TITLE = "ÖnKoç v0.3 — meka35";

const WELCOME_MESSAGE =
  "Merhaba! Ben ÖnKoç v0.3 🤖\n" +
  "Artık içimde Adam/Momentum destekli, Dropout + Train/Val doğrulamalı bir yapay sinir ağı ve 5 sekmeli Beyin paneli çalışıyor.\n" +
  "• Sağ üstteki '🧠 Beyin' butonuyla canlı Loss grafiğini, nöron aktivasyon ağını, araçları ve öz-testleri açabilirsin.\n" +
  "• Mesaj kutusunda '/' yazarak komut menüsünü, 'Ctrl+K' ile sohbet aramasını açabilirsin.\n" +
  "• Yanlış tahminlerde mesaj altındaki 'Düzelt' ile beni canlı eğitebilirsin.";

const normalizeText = window.OnKocNeuralNet.normalizeTurkish;
const classifier = new window.OnKocNeuralNet.NeuralIntentClassifier({ hiddenSize: DEFAULT_NN_CONFIG.hiddenSize });

const appState = {
  nnConfig: { ...DEFAULT_NN_CONFIG },
  noteFilter: "all",
  commandHistory: [],
  commandCursor: -1,
  activeSpeechBtn: null,
  slashItems: [],
  slashIndex: 0
};

const pomodoroState = {
  intervalId: null,
  mode: "focus",
  workMinutes: 25,
  breakMinutes: 5,
  totalSeconds: 0,
  remainingSeconds: 0,
  endTime: 0,
  cycle: 1,
  paused: false
};

// ================== DOM REFERANSLARI ==================
const el = {
  chatContainer: document.getElementById("chatContainer"),
  userInput: document.getElementById("userInput"),
  sendBtn: document.getElementById("sendBtn"),
  charCountHint: document.getElementById("charCountHint"),
  slashMenu: document.getElementById("slashMenu"),
  quickActions: document.getElementById("quickActions"),
  liveModelPill: document.getElementById("liveModelPill"),
  liveModelText: document.getElementById("liveModelText"),
  brainBtn: document.getElementById("brainBtn"),
  themeBtn: document.getElementById("themeBtn"),
  exportBtn: document.getElementById("exportBtn"),
  clearBtn: document.getElementById("clearBtn"),
  searchToggleBtn: document.getElementById("searchToggleBtn"),
  searchBar: document.getElementById("searchBar"),
  searchInput: document.getElementById("searchInput"),
  searchCount: document.getElementById("searchCount"),
  searchCloseBtn: document.getElementById("searchCloseBtn"),
  pomodoroBar: document.getElementById("pomodoroBar"),
  pomodoroModeTag: document.getElementById("pomodoroModeTag"),
  pomodoroTime: document.getElementById("pomodoroTime"),
  pomodoroCycleText: document.getElementById("pomodoroCycleText"),
  pomodoroPauseBtn: document.getElementById("pomodoroPauseBtn"),
  pomodoroSkipBtn: document.getElementById("pomodoroSkipBtn"),
  pomodoroStopBtn: document.getElementById("pomodoroStopBtn"),
  pomodoroProgressFill: document.getElementById("pomodoroProgressFill"),
  brainDrawer: document.getElementById("brainDrawer"),
  closeDrawerBtn: document.getElementById("closeDrawerBtn"),
  nnStatusBadge: document.getElementById("nnStatusBadge"),
  nnEpochVal: document.getElementById("nnEpochVal"),
  nnParamsVal: document.getElementById("nnParamsVal"),
  nnTrainAccVal: document.getElementById("nnTrainAccVal"),
  nnValAccVal: document.getElementById("nnValAccVal"),
  nnLossVal: document.getElementById("nnLossVal"),
  nnValLossVal: document.getElementById("nnValLossVal"),
  nnProgressBar: document.getElementById("nnProgressBar"),
  lossCanvas: document.getElementById("lossCanvas"),
  networkCanvas: document.getElementById("networkCanvas"),
  lastPredictInput: document.getElementById("lastPredictInput"),
  topProbsList: document.getElementById("topProbsList"),
  optimizerSelect: document.getElementById("optimizerSelect"),
  hiddenSizeSelect: document.getElementById("hiddenSizeSelect"),
  epochSlider: document.getElementById("epochSlider"),
  epochLabel: document.getElementById("epochLabel"),
  lrSlider: document.getElementById("lrSlider"),
  lrLabel: document.getElementById("lrLabel"),
  dropoutSlider: document.getElementById("dropoutSlider"),
  dropoutLabel: document.getElementById("dropoutLabel"),
  threshSlider: document.getElementById("threshSlider"),
  threshLabel: document.getElementById("threshLabel"),
  retrainBtn: document.getElementById("retrainBtn"),
  resetConfigBtn: document.getElementById("resetConfigBtn"),
  sampleIntentSelect: document.getElementById("sampleIntentSelect"),
  sampleTextInput: document.getElementById("sampleTextInput"),
  addSampleBtn: document.getElementById("addSampleBtn"),
  customSamplesCount: document.getElementById("customSamplesCount"),
  customSamplesList: document.getElementById("customSamplesList"),
  resetSamplesBtn: document.getElementById("resetSamplesBtn"),
  memoryCount: document.getElementById("memoryCount"),
  memKeyInput: document.getElementById("memKeyInput"),
  memValInput: document.getElementById("memValInput"),
  addMemoryBtn: document.getElementById("addMemoryBtn"),
  clearMemoryBtn: document.getElementById("clearMemoryBtn"),
  memoryList: document.getElementById("memoryList"),
  pomoTotalDone: document.getElementById("pomoTotalDone"),
  notesDoneCount: document.getElementById("notesDoneCount"),
  drawerNoteInput: document.getElementById("drawerNoteInput"),
  notePrioritySelect: document.getElementById("notePrioritySelect"),
  drawerAddNoteBtn: document.getElementById("drawerAddNoteBtn"),
  drawerNotesList: document.getElementById("drawerNotesList"),
  clearDoneNotesBtn: document.getElementById("clearDoneNotesBtn"),
  clearAllNotesBtn: document.getElementById("clearAllNotesBtn"),
  convCategorySelect: document.getElementById("convCategorySelect"),
  convValueInput: document.getElementById("convValueInput"),
  convFromSelect: document.getElementById("convFromSelect"),
  convToSelect: document.getElementById("convToSelect"),
  convResultBox: document.getElementById("convResultBox"),
  pwLenSlider: document.getElementById("pwLenSlider"),
  pwLenLabel: document.getElementById("pwLenLabel"),
  pwUpper: document.getElementById("pwUpper"),
  pwDigits: document.getElementById("pwDigits"),
  pwSymbols: document.getElementById("pwSymbols"),
  pwGenBtn: document.getElementById("pwGenBtn"),
  pwCopyBtn: document.getElementById("pwCopyBtn"),
  pwOutputBox: document.getElementById("pwOutputBox"),
  pwEntropyText: document.getElementById("pwEntropyText"),
  toolMathInput: document.getElementById("toolMathInput"),
  toolMathBtn: document.getElementById("toolMathBtn"),
  toolMathOutput: document.getElementById("toolMathOutput"),
  storageStatsBox: document.getElementById("storageStatsBox"),
  backupBtn: document.getElementById("backupBtn"),
  restoreInput: document.getElementById("restoreInput"),
  exportMdBtn: document.getElementById("exportMdBtn"),
  factoryResetBtn: document.getElementById("factoryResetBtn"),
  runTestsBtn: document.getElementById("runTestsBtn"),
  testSummaryText: document.getElementById("testSummaryText"),
  testResultsList: document.getElementById("testResultsList")
};

// ================== GÜVENLİ DEPOLAMA ==================
function isPlainObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}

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
    updateStorageStats();
  } catch {
    // Gizli mod veya depolama kotası sorununda arayüzü kırma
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
    updateStorageStats();
  } catch {
    // Sessizce atla
  }
}

// ================== YARDIMCI FONKSİYONLAR ==================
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

function findIntentById(intentId) {
  return window.OnKocData.intents.find((item) => item.id === intentId) || null;
}

function getIntentLabel(intentId) {
  const intent = findIntentById(intentId);
  return intent ? intent.label : intentId;
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// ================== SİNİR AĞI VERİ & GRAFİKLER ==================
function getCustomSamples() {
  const list = safeReadJson(STORAGE_KEYS.customSamples, [], Array.isArray);
  return list.filter((s) => s && typeof s.intentId === "string" && typeof s.text === "string" && findIntentById(s.intentId));
}

function getAllTrainingSamples() {
  const combined = [];
  for (const intent of window.OnKocData.intents) {
    for (const text of intent.samples) {
      combined.push({ label: intent.id, text, isCustom: false });
    }
  }
  for (const custom of getCustomSamples()) {
    combined.push({ label: custom.intentId, text: custom.text, isCustom: true });
  }
  return combined;
}

function addCustomTrainingSample(intentId, text) {
  const cleanText = String(text).trim();
  const normNew = normalizeText(cleanText);
  if (!findIntentById(intentId) || !normNew) return false;

  const existing = getCustomSamples();
  const duplicate = existing.some(
    (s) => s.intentId === intentId && normalizeText(s.text) === normNew
  );
  if (!duplicate) {
    existing.push({ intentId, text: cleanText });
    safeWriteJson(STORAGE_KEYS.customSamples, existing.slice(-250));
  }
  renderCustomSamples();
  startNeuralTraining();
  return true;
}

function sanitizeNnConfig(raw) {
  const cfg = isPlainObject(raw) ? raw : {};
  const optimizer = cfg.optimizer === "momentum" ? "momentum" : "adam";
  const hiddenRaw = Number(cfg.hiddenSize) || DEFAULT_NN_CONFIG.hiddenSize;
  const hiddenSize = [16, 24, 32].includes(hiddenRaw) ? hiddenRaw : 24;
  return {
    optimizer,
    hiddenSize,
    epochs: Math.min(120, Math.max(15, Number(cfg.epochs) || DEFAULT_NN_CONFIG.epochs)),
    learningRate: Math.min(0.2, Math.max(0.005, Number(cfg.learningRate) || DEFAULT_NN_CONFIG.learningRate)),
    dropoutRate: Math.min(0.4, Math.max(0, Number(cfg.dropoutRate ?? DEFAULT_NN_CONFIG.dropoutRate))),
    threshold: Math.min(0.8, Math.max(0.25, Number(cfg.threshold) || DEFAULT_NN_CONFIG.threshold))
  };
}

function syncConfigControls() {
  const c = appState.nnConfig;
  el.optimizerSelect.value = c.optimizer;
  el.hiddenSizeSelect.value = String(c.hiddenSize);
  el.epochSlider.value = String(c.epochs);
  el.epochLabel.textContent = String(c.epochs);
  el.lrSlider.value = String(c.learningRate);
  el.lrLabel.textContent = c.learningRate.toFixed(3).replace(/0$/, "");
  el.dropoutSlider.value = String(Math.round(c.dropoutRate * 100));
  el.dropoutLabel.textContent = `%${Math.round(c.dropoutRate * 100)}`;
  el.threshSlider.value = String(Math.round(c.threshold * 100));
  el.threshLabel.textContent = `%${Math.round(c.threshold * 100)}`;
}

// Çift eğrili Loss (Train mavi, Validation turuncu) grafiği
function drawLossChart() {
  const rect = el.lossCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dpr = window.devicePixelRatio || 1;
  el.lossCanvas.width = Math.round(rect.width * dpr);
  el.lossCanvas.height = Math.round(rect.height * dpr);

  const ctx = el.lossCanvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const trainHist = classifier.lossHistory;
  const valHist = classifier.valLossHistory;
  if (!trainHist.length) return;

  const isLight = document.body.classList.contains("light");
  const gridColor = isLight ? "#cbd5e1" : "#1e293b";
  const textColor = isLight ? "#475569" : "#94a3b8";

  const padLeft = 32;
  const padRight = 10;
  const padTop = 10;
  const padBottom = 18;
  const plotW = rect.width - padLeft - padRight;
  const plotH = rect.height - padTop - padBottom;
  const maxLoss = Math.max(0.6, ...trainHist, ...valHist);

  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 2; i++) {
    const y = padTop + (plotH * i) / 2;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(rect.width - padRight, y);
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = "10px sans-serif";
    ctx.fillText((maxLoss * (1 - i / 2)).toFixed(1), 4, y + 3);
  }

  function plotSeries(series, color, dashed) {
    if (!series.length) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    series.forEach((loss, idx) => {
      const x = series.length === 1 ? padLeft : padLeft + (plotW * idx) / (series.length - 1);
      const y = padTop + plotH * (1 - Math.min(maxLoss, loss) / maxLoss);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  }

  plotSeries(trainHist, "#2563eb", false);
  plotSeries(valHist, "#f59e0b", true);
}

// Canlı nöron aktivasyon ağı çizimi (Giriş -> Gizli -> Çıkış)
function drawNetworkCanvas() {
  const rect = el.networkCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dpr = window.devicePixelRatio || 1;
  el.networkCanvas.width = Math.round(rect.width * dpr);
  el.networkCanvas.height = Math.round(rect.height * dpr);

  const ctx = el.networkCanvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const isLight = document.body.classList.contains("light");
  const textColor = isLight ? "#334155" : "#cbd5e1";
  const lineBase = isLight ? "rgba(100,116,139,0.22)" : "rgba(148,163,184,0.18)";
  const snap = classifier.lastSnapshot;

  const xIn = 62;
  const xHid = rect.width * 0.5;
  const xOut = rect.width - 88;
  const topPad = 16;
  const botPad = 16;
  const usableH = rect.height - topPad - botPad;

  const inNodes = snap && snap.topInputs.length ? snap.topInputs : [
    { name: "kelime", val: 0 },
    { name: "gövde", val: 0 },
    { name: "n-gram", val: 0 },
    { name: "tf-idf", val: 0 }
  ];

  // Gizli katmanı okunaklılık için en fazla 8 temsili düğüm olarak özetle
  const hidRaw = snap ? snap.hidden : new Array(8).fill(0);
  const hidCount = Math.min(8, hidRaw.length);
  const hidNodes = [];
  for (let i = 0; i < hidCount; i++) {
    const start = Math.floor((i * hidRaw.length) / hidCount);
    const end = Math.max(start + 1, Math.floor(((i + 1) * hidRaw.length) / hidCount));
    let sum = 0;
    for (let j = start; j < end; j++) sum += Math.abs(hidRaw[j]);
    hidNodes.push(Math.min(1, sum / (end - start)));
  }

  const outNodes = snap && snap.topOutputs.length ? snap.topOutputs.slice(0, 4) : [
    { label: "—", prob: 0 },
    { label: "—", prob: 0 },
    { label: "—", prob: 0 },
    { label: "—", prob: 0 }
  ];

  const getY = (idx, count) => count === 1 ? rect.height / 2 : topPad + (usableH * idx) / (count - 1);

  // Bağlantı çizgileri
  inNodes.forEach((inp, i) => {
    const y1 = getY(i, inNodes.length);
    hidNodes.forEach((act, h) => {
      const y2 = getY(h, hidNodes.length);
      const strength = Math.min(1, (inp.val || 0) * act);
      ctx.strokeStyle = strength > 0.12 ? `rgba(37, 99, 235, ${Math.min(0.85, strength)})` : lineBase;
      ctx.lineWidth = strength > 0.18 ? 1.5 : 0.8;
      ctx.beginPath();
      ctx.moveTo(xIn, y1);
      ctx.lineTo(xHid, y2);
      ctx.stroke();
    });
  });

  hidNodes.forEach((act, h) => {
    const y1 = getY(h, hidNodes.length);
    outNodes.forEach((out, o) => {
      const y2 = getY(o, outNodes.length);
      const strength = Math.min(1, act * (out.prob || 0));
      ctx.strokeStyle = strength > 0.1 ? `rgba(34, 197, 94, ${Math.min(0.9, strength + 0.1)})` : lineBase;
      ctx.lineWidth = strength > 0.18 ? 1.6 : 0.8;
      ctx.beginPath();
      ctx.moveTo(xHid, y1);
      ctx.lineTo(xOut, y2);
      ctx.stroke();
    });
  });

  // Düğümler ve etiketler
  ctx.font = "10px sans-serif";
  inNodes.forEach((inp, i) => {
    const y = getY(i, inNodes.length);
    const alpha = Math.min(1, 0.25 + (inp.val || 0));
    ctx.fillStyle = `rgba(37, 99, 235, ${alpha})`;
    ctx.beginPath();
    ctx.arc(xIn, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.textAlign = "right";
    ctx.fillText(inp.name.slice(0, 9), xIn - 9, y + 3);
  });

  hidNodes.forEach((act, h) => {
    const y = getY(h, hidNodes.length);
    const alpha = Math.min(1, 0.2 + act * 0.85);
    ctx.fillStyle = `rgba(147, 197, 253, ${alpha})`;
    ctx.beginPath();
    ctx.arc(xHid, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  outNodes.forEach((out, o) => {
    const y = getY(o, outNodes.length);
    const alpha = Math.min(1, 0.22 + (out.prob || 0));
    ctx.fillStyle = `rgba(34, 197, 94, ${alpha})`;
    ctx.beginPath();
    ctx.arc(xOut, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.textAlign = "left";
    const lbl = out.label === "—" ? "—" : `${getIntentLabel(out.label).slice(0, 10)} ${Math.round(out.prob * 100)}%`;
    ctx.fillText(lbl, xOut + 9, y + 3);
  });
}

function renderTopPredictions(rawText, prediction) {
  el.lastPredictInput.textContent = `Son analiz: "${rawText}"`;
  el.topProbsList.innerHTML = "";

  if (!prediction || !prediction.top.length) {
    const empty = document.createElement("div");
    empty.className = "muted-small";
    empty.textContent = "Sözlükte eşleşen özellik bulunamadı.";
    el.topProbsList.appendChild(empty);
    drawNetworkCanvas();
    return;
  }

  prediction.top.slice(0, 4).forEach((entry) => {
    const pct = Math.round(entry.prob * 100);
    const wrap = document.createElement("div");
    wrap.className = "prob-item";

    const head = document.createElement("div");
    head.className = "prob-head";
    const nameEl = document.createElement("span");
    nameEl.textContent = getIntentLabel(entry.label);
    const valEl = document.createElement("strong");
    valEl.textContent = `%${pct}`;
    head.appendChild(nameEl);
    head.appendChild(valEl);

    const track = document.createElement("div");
    track.className = "prob-track";
    const bar = document.createElement("div");
    bar.className = "prob-bar";
    bar.style.width = `${pct}%`;
    track.appendChild(bar);

    wrap.appendChild(head);
    wrap.appendChild(track);
    el.topProbsList.appendChild(wrap);
  });

  drawNetworkCanvas();
}

function startNeuralTraining() {
  const samples = getAllTrainingSamples();
  el.nnStatusBadge.textContent = "Eğitiliyor...";
  el.nnStatusBadge.classList.add("training");
  el.liveModelPill.classList.add("training");
  el.liveModelText.textContent = "Eğitiliyor";
  el.nnProgressBar.style.width = "0%";

  classifier.trainAsync(
    samples,
    appState.nnConfig,
    (p) => {
      el.nnEpochVal.textContent = `${p.epoch}/${p.totalEpochs}`;
      el.nnParamsVal.textContent = p.paramCount.toLocaleString("tr-TR");
      el.nnTrainAccVal.textContent = `%${p.accuracy}`;
      el.nnValAccVal.textContent = `%${p.valAccuracy}`;
      el.nnLossVal.textContent = p.loss.toFixed(3);
      el.nnValLossVal.textContent = p.valLoss.toFixed(3);
      el.nnProgressBar.style.width = `${Math.round((p.epoch / p.totalEpochs) * 100)}%`;
      drawLossChart();
    },
    (done) => {
      el.nnStatusBadge.classList.remove("training");
      el.liveModelPill.classList.remove("training");
      if (done && done.aborted) {
        el.nnStatusBadge.textContent = "Taşma (LR düşür)";
        el.liveModelText.textContent = "Hata";
        return;
      }
      el.nnStatusBadge.textContent = `Hazır (${appState.nnConfig.optimizer.toUpperCase()})`;
      el.liveModelText.textContent = `Val %${done.valAccuracy}`;
      drawLossChart();
      drawNetworkCanvas();
    }
  );
}

// ================== POMODORO DÖNGÜ SİSTEMİ ==================
function readPomoStats() {
  const s = safeReadJson(STORAGE_KEYS.pomoStats, { totalCompleted: 0 }, isPlainObject);
  return { totalCompleted: Number(s.totalCompleted) || 0 };
}

function savePomoStats(stats) {
  safeWriteJson(STORAGE_KEYS.pomoStats, stats);
  el.pomoTotalDone.textContent = String(stats.totalCompleted);
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.06;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.28);
    });
  } catch {
    // Ses engellenirse sessizce geç
  }
}

function updatePomodoroUI() {
  const formatted = formatCountdown(pomodoroState.remainingSeconds);
  el.pomodoroTime.textContent = formatted;
  el.pomodoroCycleText.textContent = `Tur ${pomodoroState.cycle}`;
  el.pomodoroModeTag.textContent = pomodoroState.mode === "focus" ? "Odak" : "Mola";
  el.pomodoroModeTag.classList.toggle("break", pomodoroState.mode !== "focus");

  const progress = pomodoroState.totalSeconds > 0
    ? ((pomodoroState.totalSeconds - pomodoroState.remainingSeconds) / pomodoroState.totalSeconds) * 100
    : 0;
  el.pomodoroProgressFill.style.width = `${Math.min(100, Math.max(0, progress))}%`;

  if (pomodoroState.intervalId) {
    document.title = `⏱ ${formatted} — ÖnKoç v0.3`;
  } else {
    document.title = BASE_TITLE;
  }
}

function startPomodoroPhase(mode, minutes) {
  if (pomodoroState.intervalId) clearInterval(pomodoroState.intervalId);
  const safeMin = Math.min(120, Math.max(1, minutes));
  pomodoroState.mode = mode;
  pomodoroState.totalSeconds = safeMin * 60;
  pomodoroState.remainingSeconds = pomodoroState.totalSeconds;
  pomodoroState.endTime = Date.now() + pomodoroState.totalSeconds * 1000;
  pomodoroState.paused = false;

  el.pomodoroPauseBtn.textContent = "Duraklat";
  el.pomodoroBar.classList.remove("hidden");
  pomodoroState.intervalId = setInterval(tickPomodoro, 500);
  updatePomodoroUI();
}

function startPomodoro(workMin = 25, breakMin = 5) {
  pomodoroState.workMinutes = Math.min(120, Math.max(1, workMin));
  pomodoroState.breakMinutes = Math.min(30, Math.max(1, breakMin));
  pomodoroState.cycle = 1;
  startPomodoroPhase("focus", pomodoroState.workMinutes);
  return `⏱️ Pomodoro başladı: ${pomodoroState.workMinutes} dk odak / ${pomodoroState.breakMinutes} dk mola.`;
}

function advancePomodoroPhase(completedNaturally) {
  if (pomodoroState.mode === "focus") {
    if (completedNaturally) {
      const stats = readPomoStats();
      stats.totalCompleted += 1;
      savePomoStats(stats);
    }
    const isLongBreak = pomodoroState.cycle % 4 === 0;
    const nextBreak = isLongBreak ? Math.min(30, pomodoroState.breakMinutes * 2) : pomodoroState.breakMinutes;
    startPomodoroPhase("break", nextBreak);
    addMessage({
      text: `✅ Odak seansı bitti! Şimdi ${nextBreak} dakikalık ${isLongBreak ? "uzun " : ""}mola başladı.`,
      role: "ai",
      metaLabel: "⏱️ Pomodoro"
    });
  } else {
    pomodoroState.cycle += 1;
    startPomodoroPhase("focus", pomodoroState.workMinutes);
    addMessage({
      text: `🚀 Mola bitti! ${pomodoroState.cycle}. odak turu (${pomodoroState.workMinutes} dk) başladı.`,
      role: "ai",
      metaLabel: "⏱️ Pomodoro"
    });
  }
}

function tickPomodoro() {
  if (pomodoroState.paused) return;
  const remaining = Math.max(0, Math.ceil((pomodoroState.endTime - Date.now()) / 1000));
  pomodoroState.remainingSeconds = remaining;
  updatePomodoroUI();

  if (remaining === 0) {
    playGentleChime();
    advancePomodoroPhase(true);
  }
}

function togglePausePomodoro() {
  if (!pomodoroState.intervalId) return;
  if (!pomodoroState.paused) {
    pomodoroState.paused = true;
    el.pomodoroPauseBtn.textContent = "Devam";
  } else {
    pomodoroState.paused = false;
    pomodoroState.endTime = Date.now() + pomodoroState.remainingSeconds * 1000;
    el.pomodoroPauseBtn.textContent = "Duraklat";
  }
}

function stopPomodoro() {
  if (pomodoroState.intervalId) {
    clearInterval(pomodoroState.intervalId);
    pomodoroState.intervalId = null;
  }
  pomodoroState.remainingSeconds = 0;
  pomodoroState.paused = false;
  el.pomodoroPauseBtn.textContent = "Duraklat";
  el.pomodoroBar.classList.add("hidden");
  document.title = BASE_TITLE;
}

// ================== NOTLAR & ÖZEL HAFIZA ==================
function readNotes() {
  const list = safeReadJson(STORAGE_KEYS.notes, [], Array.isArray);
  return list
    .filter((n) => n && typeof n.text === "string")
    .map((n) => ({
      text: n.text,
      time: n.time || getCurrentTime(),
      done: Boolean(n.done),
      priority: ["high", "medium", "low"].includes(n.priority) ? n.priority : "medium"
    }));
}

function saveNotes(notes) {
  safeWriteJson(STORAGE_KEYS.notes, notes.slice(-200));
  renderDrawerNotes();
}

function readMemory() {
  const raw = safeReadJson(STORAGE_KEYS.memory, {}, isPlainObject);
  const clean = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") clean[k] = v;
  }
  return clean;
}

function saveMemory(memory) {
  safeWriteJson(STORAGE_KEYS.memory, memory);
  renderMemoryList();
}

function handleMemoryCommand(rawText, normText) {
  const learnMatch = rawText.match(/^(?:öğren|ogren)\s*:\s*([\s\S]+)$/i);
  if (learnMatch) {
    const content = learnMatch[1];
    const eqIndex = content.indexOf("=");
    if (eqIndex === -1) return { text: "Örnek kullanım: öğren: favori rengim = mavi", metaLabel: "💾 Hafıza" };
    const qRaw = content.slice(0, eqIndex).trim();
    const aRaw = content.slice(eqIndex + 1).trim();
    const qKey = normalizeText(qRaw);
    if (!qKey || !aRaw) return { text: "Örnek kullanım: öğren: favori rengim = mavi", metaLabel: "💾 Hafıza" };

    const memory = readMemory();
    memory[qKey] = aRaw;
    saveMemory(memory);
    return { text: `✅ Öğrendim! "${qRaw}" dediğinde "${aRaw}" diyeceğim.`, metaLabel: "💾 Hafıza" };
  }

  if (normText === "hafiza" || normText === "hafizam") {
    const memory = readMemory();
    const keys = Object.keys(memory);
    if (!keys.length) return { text: "Özel hafızada henüz kayıt yok. 'öğren: soru = cevap' yazabilirsin.", metaLabel: "💾 Hafıza" };
    return {
      text: "🧠 Öğrendiklerim:\n" + keys.map((k, i) => `${i + 1}. ${k} → ${memory[k]}`).join("\n"),
      metaLabel: "💾 Hafıza"
    };
  }

  if (["hafiza sil", "hafizayi sil", "hafizayi temizle"].includes(normText)) {
    saveMemory({});
    return { text: "🗑️ Özel hafıza temizlendi.", metaLabel: "💾 Hafıza" };
  }

  const memory = readMemory();
  const padded = ` ${normText} `;
  for (const key of Object.keys(memory)) {
    if (key && padded.includes(` ${key} `)) {
      return { text: memory[key], metaLabel: "💾 Hafıza" };
    }
  }
  return null;
}

function handleNoteCommand(rawText, normText) {
  const highNoteMatch = rawText.match(/^not!\s*:\s*([\s\S]*)$/i);
  const stdNoteMatch = rawText.match(/^not\s*:\s*([\s\S]*)$/i);
  if (highNoteMatch || stdNoteMatch) {
    const isHigh = Boolean(highNoteMatch);
    const noteText = (highNoteMatch ? highNoteMatch[1] : stdNoteMatch[1]).trim();
    if (!noteText) return { text: "Kaydedecek bir not yazmadın. Örnek: not: kodu yedekle", metaLabel: "📝 Not" };
    const notes = readNotes();
    notes.push({ text: noteText, time: getCurrentTime(), done: false, priority: isHigh ? "high" : "medium" });
    saveNotes(notes);
    return {
      text: `📝 Not kaydedildi (${notes.length}. · ${isHigh ? "Yüksek öncelik" : "Orta öncelik"}): "${noteText}"`,
      metaLabel: "📝 Not"
    };
  }

  if (normText === "notlar" || normText === "notlarim" || normText.includes("notlari goster")) {
    const notes = readNotes();
    if (!notes.length) return { text: "Kayıtlı not yok. 'not: ...' yazabilir veya sağdaki Görev sekmesini kullanabilirsin.", metaLabel: "📝 Not" };
    const prioLabel = { high: "!", medium: "-", low: "·" };
    const lines = notes.map((n, i) => `${i + 1}. ${n.done ? "[x]" : "[ ]"} (${prioLabel[n.priority]}) ${n.text} (${n.time})`);
    return { text: "📝 Kayıtlı Görevlerin:\n" + lines.join("\n"), metaLabel: "📝 Not" };
  }

  const deleteOneMatch = normText.match(/^not sil (\d+)$/);
  if (deleteOneMatch) {
    const idx = parseInt(deleteOneMatch[1], 10) - 1;
    const notes = readNotes();
    if (!notes.length) return { text: "Silinecek not yok.", metaLabel: "📝 Not" };
    if (idx < 0 || idx >= notes.length) return { text: `1 ile ${notes.length} arasında bir numara yaz.`, metaLabel: "📝 Not" };
    const [removed] = notes.splice(idx, 1);
    saveNotes(notes);
    return { text: `🗑️ ${idx + 1}. not silindi: "${removed.text}"`, metaLabel: "📝 Not" };
  }

  if (["not sil", "notlari sil", "notlari temizle"].includes(normText)) {
    saveNotes([]);
    return { text: "🗑️ Tüm notların silindi.", metaLabel: "📝 Not" };
  }

  return null;
}

// ================== ANA YANIT MOTORU ==================
function generateReply(rawText) {
  const trimmed = rawText.trim();
  const lowerTr = trimmed.toLocaleLowerCase("tr-TR");
  const normText = normalizeText(trimmed);

  // Özel arayüz slash komutları
  if (lowerTr === "/beyin") {
    toggleDrawer(true);
    switchTab("network");
    return { text: "🧠 Beyin paneli açıldı.", metaLabel: "⚙️ Sistem" };
  }
  if (lowerTr === "/test") {
    toggleDrawer(true);
    switchTab("backup");
    executeDiagnostics();
    return { text: "🧪 Otomatik öz-testler çalıştırıldı; sonuçları sağ panelde görebilirsin.", metaLabel: "🧪 Test" };
  }

  const memRes = handleMemoryCommand(trimmed, normText);
  if (memRes) return memRes;

  const noteRes = handleNoteCommand(trimmed, normText);
  if (noteRes) return noteRes;

  // Pomodoro komutları
  if (normText.includes("pomodoro iptal") || normText.includes("sayaci durdur")) {
    if (pomodoroState.intervalId) {
      stopPomodoro();
      return { text: "Pomodoro sayacı iptal edildi.", metaLabel: "⏱️ Pomodoro" };
    }
    return { text: "Çalışan bir Pomodoro sayacı yok.", metaLabel: "⏱️ Pomodoro" };
  }
  const pomoMatch = normText.match(/^pomodoro(?:\s+(\d+))?(?:\s+(\d+))?$/);
  if (pomoMatch) {
    const workMin = pomoMatch[1] ? parseInt(pomoMatch[1], 10) : 25;
    const breakMin = pomoMatch[2] ? parseInt(pomoMatch[2], 10) : 5;
    return { text: startPomodoro(workMin, breakMin), metaLabel: "⏱️ Pomodoro" };
  }

  // Metin analizi ve rastgele seçim
  if (lowerTr.startsWith("analiz:")) {
    const res = window.OnKocTools.analyzeText(trimmed.slice(7));
    return { text: res || "Örnek: analiz: Bugün hava çok güzel.", metaLabel: "📄 Araç" };
  }
  if (lowerTr.startsWith("seç:") || lowerTr.startsWith("sec:")) {
    return { text: window.OnKocTools.pickFromList(trimmed.slice(4)), metaLabel: "🎯 Seçim" };
  }

  // Birim çevirici
  const unitRes = window.OnKocTools.convertUnit(trimmed);
  if (unitRes) return { text: unitRes, metaLabel: "🔄 Dönüştürücü" };

  // Zar, yazı-tura, rastgele sayı, yüzde, şifre, saat, tarih
  const diceRes = window.OnKocTools.rollDiceExpr(trimmed);
  if (diceRes) return { text: diceRes, metaLabel: "🎲 Zar" };

  if (normText.includes("yazi tura")) {
    return { text: `🪙 Sonuç: ${Math.random() < 0.5 ? "Yazı" : "Tura"}`, metaLabel: "🪙 Araç" };
  }
  const randMatch = normText.match(/^rastgele\s+(-?\d+)\s+(-?\d+)$/);
  if (randMatch) {
    const min = parseInt(randMatch[1], 10);
    const max = parseInt(randMatch[2], 10);
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    const val = Math.floor(Math.random() * (hi - lo + 1)) + lo;
    return { text: `🎲 [${lo}–${hi}] aralığından rastgele sayı: ${val}`, metaLabel: "🎲 Araç" };
  }

  const pctRes = window.OnKocTools.calculatePercentage(trimmed);
  if (pctRes) return { text: pctRes, metaLabel: "📊 Hesap" };

  const pwMatch = normText.match(/^(?:sifre uret|sifre olustur|sifre)(?:\s+(\d+))?$/);
  if (pwMatch) {
    const len = pwMatch[1] ? parseInt(pwMatch[1], 10) : 16;
    const { password, entropy } = window.OnKocTools.generatePassword({ length: len });
    return {
      text: `🔐 Güçlü şifre (${len} kr · ${entropy.bits} bit · ${entropy.label}):\n${password}`,
      metaLabel: "🔐 Güvenlik"
    };
  }

  const words = normText.split(" ");
  if (words.includes("saat") && words.length <= 4) {
    return { text: `🕒 Şu an saat: ${getCurrentTime()}`, metaLabel: "🕒 Araç" };
  }
  if (words.includes("tarih") || normText.includes("bugun gunlerden")) {
    const now = new Date();
    return {
      text: `📅 Bugün: ${now.toLocaleDateString("tr-TR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`,
      metaLabel: "📅 Araç"
    };
  }

  // Bilimsel matematik ayrıştırıcısı
  const mathRes = window.OnKocTools.evaluateMathExpression(trimmed);
  if (mathRes) {
    return { text: mathRes.ok ? `🧮 Sonuç: ${mathRes.value}` : mathRes.message, metaLabel: "🧮 Hesap" };
  }

  // Yapay sinir ağı sınıflandırması
  const prediction = classifier.predict(trimmed);
  renderTopPredictions(trimmed, prediction);

  if (prediction.top.length) {
    const best = prediction.top[0];
    const pct = Math.round(best.prob * 100);
    const reqThresh = prediction.coverage < 0.25
      ? Math.max(0.68, appState.nnConfig.threshold)
      : appState.nnConfig.threshold;

    if (prediction.activeCount >= 2 && best.prob >= reqThresh) {
      const intent = findIntentById(best.label);
      if (intent) {
        return {
          text: pickRandom(intent.replies),
          metaLabel: `🧠 %${pct} · ${intent.label}`,
          intentId: intent.id,
          sourceText: trimmed,
          allowCorrection: true
        };
      }
    } else if (prediction.coreHits >= 1 && best.prob >= reqThresh + 0.1) {
      const intent = findIntentById(best.label);
      if (intent) {
        return {
          text: pickRandom(intent.replies),
          metaLabel: `🧠 %${pct} · ${intent.label}`,
          intentId: intent.id,
          sourceText: trimmed,
          allowCorrection: true
        };
      }
    }
  }

  return {
    text: `Bundan emin olamadım ama öğrenebilirim!\n• 'öğren: ${trimmed} = cevabın' yazarak özel hafızaya ekle\n• Ya da alttaki 'Düzelt' butonuyla sinir ağımı eğit.`,
    metaLabel: "❓ Emin Değil",
    intentId: null,
    sourceText: trimmed,
    allowCorrection: true
  };
}

// ================== KOPYALA, SESLİ OKU & DIŞA AKTAR ==================
function copyToClipboard(text, btn) {
  const done = () => {
    const prev = btn.textContent;
    btn.textContent = "Kopyalandı ✓";
    setTimeout(() => { btn.textContent = prev; }, 1200);
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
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
  if (appState.activeSpeechBtn === btn) {
    window.speechSynthesis.cancel();
    btn.textContent = "Oku";
    appState.activeSpeechBtn = null;
    return;
  }
  window.speechSynthesis.cancel();
  if (appState.activeSpeechBtn) appState.activeSpeechBtn.textContent = "Oku";

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "tr-TR";
  utterance.onend = () => { btn.textContent = "Oku"; if (appState.activeSpeechBtn === btn) appState.activeSpeechBtn = null; };
  utterance.onerror = () => { btn.textContent = "Oku"; if (appState.activeSpeechBtn === btn) appState.activeSpeechBtn = null; };
  appState.activeSpeechBtn = btn;
  btn.textContent = "Durdur";
  window.speechSynthesis.speak(utterance);
}

function exportChat(format = "txt") {
  const history = safeReadJson(STORAGE_KEYS.history, [], Array.isArray);
  if (!history.length) return;
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === "md") {
    const md = ["# ÖnKoç v0.3 Sohbet Geçmişi", `Tarih: ${dateStamp}`, ""];
    history.forEach((item) => {
      const who = item.role === "user" ? "**Kullanıcı**" : "**ÖnKoç**";
      md.push(`### ${who} (${item.time || "--:--"})`, item.text, "");
    });
    downloadTextFile(`onkoc-sohbet-${dateStamp}.md`, md.join("\n"), "text/markdown;charset=utf-8");
    return;
  }

  const lines = history.map((item) => `[${item.time || "--:--"}] ${item.role === "user" ? "Kullanıcı" : "ÖnKoç"}: ${item.text}`);
  downloadTextFile(`onkoc-sohbet-${dateStamp}.txt`, lines.join("\n\n"), "text/plain;charset=utf-8");
}

// ================== YEDEKLEME, DEPOLAMA & ÖZ-TEST ==================
function updateStorageStats() {
  try {
    let totalBytes = 0;
    Object.values(STORAGE_KEYS).forEach((key) => {
      const val = localStorage.getItem(key);
      if (val) totalBytes += (key.length + val.length) * 2;
    });
    const kb = (totalBytes / 1024).toFixed(1);
    const sampleCount = getAllTrainingSamples().length;
    el.storageStatsBox.textContent = `Kullanım: ${kb} KB · ${sampleCount} eğitim cümlesi · ${readNotes().length} not`;
  } catch {
    el.storageStatsBox.textContent = "Depolama bilgisi okunamadı.";
  }
}

function exportBackupJson() {
  const payload = {
    version: "0.3",
    exportedAt: new Date().toISOString(),
    notes: readNotes(),
    memory: readMemory(),
    customSamples: getCustomSamples(),
    nnConfig: appState.nnConfig,
    pomoStats: readPomoStats()
  };
  downloadTextFile(`onkoc-yedek-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
}

function handleRestoreJson(file) {
  if (!file) return;
  file.text().then((raw) => {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) throw new Error("invalid-json");

    if (Array.isArray(parsed.notes)) {
      const cleanNotes = parsed.notes
        .filter((n) => n && typeof n.text === "string")
        .map((n) => ({
          text: n.text.slice(0, 160),
          time: String(n.time || getCurrentTime()),
          done: Boolean(n.done),
          priority: ["high", "medium", "low"].includes(n.priority) ? n.priority : "medium"
        }));
      saveNotes(cleanNotes);
    }

    if (isPlainObject(parsed.memory)) {
      const cleanMem = {};
      for (const [k, v] of Object.entries(parsed.memory)) {
        if (typeof v === "string") cleanMem[normalizeText(k)] = v;
      }
      saveMemory(cleanMem);
    }

    if (Array.isArray(parsed.customSamples)) {
      const cleanSamples = parsed.customSamples
        .filter((s) => s && typeof s.intentId === "string" && typeof s.text === "string" && findIntentById(s.intentId))
        .map((s) => ({ intentId: s.intentId, text: s.text.slice(0, 140) }));
      safeWriteJson(STORAGE_KEYS.customSamples, cleanSamples.slice(-250));
      renderCustomSamples();
    }

    if (isPlainObject(parsed.nnConfig)) {
      appState.nnConfig = sanitizeNnConfig(parsed.nnConfig);
      safeWriteJson(STORAGE_KEYS.nnConfig, appState.nnConfig);
      syncConfigControls();
    }

    if (isPlainObject(parsed.pomoStats)) {
      savePomoStats({ totalCompleted: Math.max(0, Number(parsed.pomoStats.totalCompleted) || 0) });
    }

    startNeuralTraining();
    addMessage({ text: "✅ Yedek başarıyla geri yüklendi ve sinir ağı yeniden eğitildi.", role: "ai", metaLabel: "💾 Yedek" });
  }).catch(() => {
    addMessage({ text: "Yedek dosyası okunamadı. Geçerli bir ÖnKoç JSON dosyası seç.", role: "ai", metaLabel: "⚠️ Hata" });
  }).finally(() => {
    el.restoreInput.value = "";
  });
}

function executeDiagnostics() {
  const report = window.OnKocTools.runDiagnostics();
  el.testSummaryText.textContent = `Sonuç: ${report.passed}/${report.total} test geçti (${report.failed} hata)`;
  el.testResultsList.innerHTML = "";

  report.results.forEach((item) => {
    const row = document.createElement("div");
    row.className = `list-item ${item.passed ? "pass" : "fail"}`;

    const wrap = document.createElement("div");
    const title = document.createElement("span");
    title.className = "list-item-text";
    title.textContent = `${item.passed ? "✅" : "❌"} ${item.name}`;
    const detail = document.createElement("span");
    detail.className = "list-item-tag";
    detail.textContent = item.detail;
    wrap.appendChild(title);
    wrap.appendChild(detail);
    row.appendChild(wrap);
    el.testResultsList.appendChild(row);
  });
}

// ================== ÇEKMECE LİSTELERİ & ARAÇ SEKME ==================
function populateIntentSelect(selectEl, selectedId) {
  selectEl.innerHTML = "";
  window.OnKocData.intents.forEach((intent) => {
    const opt = document.createElement("option");
    opt.value = intent.id;
    opt.textContent = intent.label;
    if (selectedId && intent.id === selectedId) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

function renderCustomSamples() {
  const samples = getCustomSamples();
  el.customSamplesCount.textContent = String(samples.length);
  el.customSamplesList.innerHTML = "";

  if (!samples.length) {
    const empty = document.createElement("div");
    empty.className = "muted-small";
    empty.textContent = "Henüz kullanıcı örneği eklenmedi.";
    el.customSamplesList.appendChild(empty);
    return;
  }

  samples.forEach((sample, idx) => {
    const item = document.createElement("div");
    item.className = "list-item";
    const main = document.createElement("div");
    main.className = "list-item-main";
    const wrap = document.createElement("div");
    const txt = document.createElement("span");
    txt.className = "list-item-text";
    txt.textContent = sample.text;
    const tag = document.createElement("span");
    tag.className = "list-item-tag";
    tag.textContent = getIntentLabel(sample.intentId);
    wrap.appendChild(txt);
    wrap.appendChild(tag);
    main.appendChild(wrap);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "×";
    del.addEventListener("click", () => {
      const updated = getCustomSamples();
      updated.splice(idx, 1);
      safeWriteJson(STORAGE_KEYS.customSamples, updated);
      renderCustomSamples();
      startNeuralTraining();
    });

    item.appendChild(main);
    item.appendChild(del);
    el.customSamplesList.appendChild(item);
  });
}

function renderMemoryList() {
  const mem = readMemory();
  const keys = Object.keys(mem);
  el.memoryCount.textContent = String(keys.length);
  el.memoryList.innerHTML = "";

  if (!keys.length) {
    const empty = document.createElement("div");
    empty.className = "muted-small";
    empty.textContent = "Özel hafıza kaydı yok.";
    el.memoryList.appendChild(empty);
    return;
  }

  keys.forEach((key) => {
    const item = document.createElement("div");
    item.className = "list-item";
    const wrap = document.createElement("div");
    const qEl = document.createElement("span");
    qEl.className = "list-item-text";
    qEl.textContent = key;
    const aEl = document.createElement("span");
    aEl.className = "list-item-tag";
    aEl.textContent = `→ ${mem[key]}`;
    wrap.appendChild(qEl);
    wrap.appendChild(aEl);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "×";
    del.addEventListener("click", () => {
      const updated = readMemory();
      delete updated[key];
      saveMemory(updated);
    });

    item.appendChild(wrap);
    item.appendChild(del);
    el.memoryList.appendChild(item);
  });
}

function renderDrawerNotes() {
  const allNotes = readNotes();
  const doneCount = allNotes.filter((n) => n.done).length;
  el.notesDoneCount.textContent = `${doneCount}/${allNotes.length}`;
  el.drawerNotesList.innerHTML = "";

  const filtered = allNotes
    .map((n, originalIndex) => ({ ...n, originalIndex }))
    .filter((n) => {
      if (appState.noteFilter === "open") return !n.done;
      if (appState.noteFilter === "done") return n.done;
      return true;
    });

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "muted-small";
    empty.textContent = "Bu filtrede görev yok.";
    el.drawerNotesList.appendChild(empty);
    return;
  }

  const prioNames = { high: "Yüksek", medium: "Orta", low: "Düşük" };

  filtered.forEach((note) => {
    const item = document.createElement("div");
    item.className = "list-item";

    const main = document.createElement("div");
    main.className = "list-item-main";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = note.done;
    checkbox.addEventListener("change", () => {
      const updated = readNotes();
      if (updated[note.originalIndex]) {
        updated[note.originalIndex].done = checkbox.checked;
        saveNotes(updated);
      }
    });

    const wrap = document.createElement("div");
    const txt = document.createElement("span");
    txt.className = `list-item-text${note.done ? " done" : ""}`;
    txt.textContent = note.text;

    const meta = document.createElement("span");
    meta.className = "list-item-tag";
    const prio = document.createElement("span");
    prio.className = `prio-badge prio-${note.priority}`;
    prio.textContent = prioNames[note.priority];
    meta.appendChild(prio);
    meta.appendChild(document.createTextNode(`${note.originalIndex + 1}. • ${note.time}`));

    wrap.appendChild(txt);
    wrap.appendChild(meta);
    main.appendChild(checkbox);
    main.appendChild(wrap);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "×";
    del.addEventListener("click", () => {
      const updated = readNotes();
      updated.splice(note.originalIndex, 1);
      saveNotes(updated);
    });

    item.appendChild(main);
    item.appendChild(del);
    el.drawerNotesList.appendChild(item);
  });
}

function initConverterTool() {
  const groups = window.OnKocData.unitGroups;
  el.convCategorySelect.innerHTML = "";
  Object.entries(groups).forEach(([key, group]) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = group.label;
    el.convCategorySelect.appendChild(opt);
  });

  function populateUnits() {
    const group = groups[el.convCategorySelect.value];
    const entries = Object.entries(group.units);
    el.convFromSelect.innerHTML = "";
    el.convToSelect.innerHTML = "";
    entries.forEach(([key, val], idx) => {
      const label = typeof val === "string" ? val : val.label;
      const o1 = document.createElement("option");
      o1.value = key;
      o1.textContent = label;
      const o2 = document.createElement("option");
      o2.value = key;
      o2.textContent = label;
      if (idx === 1) o2.selected = true;
      el.convFromSelect.appendChild(o1);
      el.convToSelect.appendChild(o2);
    });
    updateConversionResult();
  }

  function updateConversionResult() {
    const val = parseFloat(el.convValueInput.value);
    const conv = window.OnKocTools.convertUnitStructured(val, el.convFromSelect.value, el.convToSelect.value);
    if (!conv.ok) {
      el.convResultBox.textContent = conv.message;
      return;
    }
    el.convResultBox.textContent = `${val} ${conv.fromLabel} = ${conv.result} ${conv.toLabel}`;
  }

  el.convCategorySelect.addEventListener("change", populateUnits);
  el.convValueInput.addEventListener("input", updateConversionResult);
  el.convFromSelect.addEventListener("change", updateConversionResult);
  el.convToSelect.addEventListener("change", updateConversionResult);
  populateUnits();
}

function generateToolPassword() {
  const res = window.OnKocTools.generatePassword({
    length: parseInt(el.pwLenSlider.value, 10),
    upper: el.pwUpper.checked,
    digits: el.pwDigits.checked,
    symbols: el.pwSymbols.checked
  });
  el.pwOutputBox.textContent = res.password;
  el.pwEntropyText.textContent = `Entropi: ${res.entropy.bits} bit (${res.entropy.label})`;
}

// ================== SLASH MENÜ & SOHBET ARAMA ==================
function updateSlashMenu() {
  const val = el.userInput.value;
  el.charCountHint.textContent = `${val.length} kr`;

  if (!val.startsWith("/")) {
    el.slashMenu.classList.add("hidden");
    appState.slashItems = [];
    return;
  }

  const query = val.toLocaleLowerCase("tr-TR");
  const matches = window.OnKocData.slashCommands.filter((item) =>
    item.cmd.toLocaleLowerCase("tr-TR").includes(query) || item.desc.toLocaleLowerCase("tr-TR").includes(query)
  );

  appState.slashItems = matches;
  appState.slashIndex = 0;

  if (!matches.length) {
    el.slashMenu.classList.add("hidden");
    return;
  }

  el.slashMenu.innerHTML = "";
  matches.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `slash-item${idx === 0 ? " active" : ""}`;
    const code = document.createElement("code");
    code.textContent = item.cmd;
    const desc = document.createElement("span");
    desc.textContent = item.desc;
    btn.appendChild(code);
    btn.appendChild(desc);
    btn.addEventListener("click", () => {
      el.userInput.value = item.insert;
      el.slashMenu.classList.add("hidden");
      el.userInput.focus();
      el.charCountHint.textContent = `${item.insert.length} kr`;
    });
    el.slashMenu.appendChild(btn);
  });
  el.slashMenu.classList.remove("hidden");
}

function applyChatSearch() {
  const query = normalizeText(el.searchInput.value);
  const rows = Array.from(el.chatContainer.querySelectorAll(".message-row"));
  if (!query) {
    rows.forEach((r) => r.classList.remove("dimmed", "matched"));
    el.searchCount.textContent = "0 sonuç";
    return;
  }

  let matchedCount = 0;
  let lastMatched = null;
  rows.forEach((row) => {
    const text = normalizeText(row.querySelector(".message")?.textContent || "");
    if (text.includes(query)) {
      row.classList.add("matched");
      row.classList.remove("dimmed");
      matchedCount += 1;
      lastMatched = row;
    } else {
      row.classList.remove("matched");
      row.classList.add("dimmed");
    }
  });
  el.searchCount.textContent = `${matchedCount} sonuç`;
  if (lastMatched) lastMatched.scrollIntoView({ behavior: "smooth", block: "center" });
}

// ================== MESAJ ÇİZİMİ & DÜZELTME ==================
function openCorrectionBox(row, sourceText, currentIntentId) {
  const existing = row.querySelector(".correction-box");
  if (existing) {
    existing.remove();
    return;
  }

  const box = document.createElement("div");
  box.className = "correction-box";
  const select = document.createElement("select");
  populateIntentSelect(select, currentIntentId);

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "mini-btn";
  saveBtn.textContent = "Kaydet & Eğit";
  saveBtn.addEventListener("click", () => {
    const chosenId = select.value;
    addCustomTrainingSample(chosenId, sourceText);
    box.remove();
    addMessage({
      text: `🧠 Teşekkürler! "${sourceText}" ifadesi "${getIntentLabel(chosenId)}" için eklendi ve ağ yeniden eğitiliyor.`,
      role: "ai",
      metaLabel: "🔄 Canlı Eğitim"
    });
  });

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "mini-btn";
  cancelBtn.textContent = "İptal";
  cancelBtn.addEventListener("click", () => box.remove());

  box.appendChild(select);
  box.appendChild(saveBtn);
  box.appendChild(cancelBtn);
  row.appendChild(box);
  el.chatContainer.scrollTop = el.chatContainer.scrollHeight;
}

function renderMessage(item) {
  const row = document.createElement("div");
  row.className = `message-row ${item.role === "user" ? "user-row" : "ai-row"}`;

  const bubble = document.createElement("div");
  bubble.className = `message ${item.role}`;
  bubble.textContent = item.text;

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const timeEl = document.createElement("span");
  timeEl.className = "message-time";
  timeEl.textContent = item.time || getCurrentTime();
  meta.appendChild(timeEl);

  if (item.role === "ai") {
    if (item.metaLabel) {
      const badge = document.createElement("span");
      badge.className = "source-badge";
      badge.textContent = item.metaLabel;
      meta.appendChild(badge);
    }

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "msg-action-btn";
    copyBtn.textContent = "Kopyala";
    copyBtn.addEventListener("click", () => copyToClipboard(item.text, copyBtn));
    meta.appendChild(copyBtn);

    if ("speechSynthesis" in window) {
      const speakBtn = document.createElement("button");
      speakBtn.type = "button";
      speakBtn.className = "msg-action-btn";
      speakBtn.textContent = "Oku";
      speakBtn.addEventListener("click", () => toggleSpeak(item.text, speakBtn));
      meta.appendChild(speakBtn);
    }

    if (item.allowCorrection && item.sourceText) {
      const fixBtn = document.createElement("button");
      fixBtn.type = "button";
      fixBtn.className = "msg-action-btn";
      fixBtn.textContent = "Düzelt";
      fixBtn.addEventListener("click", () => openCorrectionBox(row, item.sourceText, item.intentId));
      meta.appendChild(fixBtn);
    }
  }

  row.appendChild(bubble);
  row.appendChild(meta);
  el.chatContainer.appendChild(row);
  el.chatContainer.scrollTop = el.chatContainer.scrollHeight;
}

function addMessage(entry) {
  const item = {
    text: entry.text,
    role: entry.role,
    time: getCurrentTime(),
    metaLabel: entry.metaLabel || null,
    intentId: entry.intentId || null,
    sourceText: entry.sourceText || null,
    allowCorrection: Boolean(entry.allowCorrection)
  };
  renderMessage(item);

  const history = safeReadJson(STORAGE_KEYS.history, [], Array.isArray);
  history.push(item);
  safeWriteJson(STORAGE_KEYS.history, history.slice(-150));
}

function handleSend(overrideText) {
  const text = (overrideText ?? el.userInput.value).trim();
  if (!text) return;

  el.slashMenu.classList.add("hidden");
  appState.commandHistory.push(text);
  if (appState.commandHistory.length > 50) appState.commandHistory.shift();
  appState.commandCursor = appState.commandHistory.length;

  addMessage({ text, role: "user" });
  if (!overrideText) {
    el.userInput.value = "";
    el.charCountHint.textContent = "0 kr";
  }

  const typingEl = document.createElement("div");
  typingEl.className = "message ai typing";
  typingEl.textContent = "ÖnKoç düşünüyor...";
  el.chatContainer.appendChild(typingEl);
  el.chatContainer.scrollTop = el.chatContainer.scrollHeight;

  const reply = generateReply(text);
  setTimeout(() => {
    typingEl.remove();
    addMessage({ role: "ai", ...reply });
  }, 220);
}

// ================== TEMA, ÇEKMECE & BAŞLATMA ==================
function applyTheme(theme) {
  document.body.classList.toggle("light", theme === "light");
  el.themeBtn.textContent = theme === "light" ? "🌙" : "☀️";
  drawLossChart();
  drawNetworkCanvas();
}

function switchTab(target) {
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === target));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("hidden", p.id !== `tab-${target}`));
  if (target === "network") {
    drawLossChart();
    drawNetworkCanvas();
  }
  if (target === "backup") updateStorageStats();
}

function toggleDrawer(forceOpen) {
  const shouldOpen = forceOpen !== undefined ? forceOpen : el.brainDrawer.classList.contains("hidden");
  el.brainDrawer.classList.toggle("hidden", !shouldOpen);
  el.brainBtn.classList.toggle("active", shouldOpen);
  if (shouldOpen) {
    drawLossChart();
    drawNetworkCanvas();
    updateStorageStats();
  }
}

function initApp() {
  applyTheme(safeReadText(STORAGE_KEYS.theme, "dark"));

  appState.nnConfig = sanitizeNnConfig(safeReadJson(STORAGE_KEYS.nnConfig, DEFAULT_NN_CONFIG, isPlainObject));
  syncConfigControls();
  populateIntentSelect(el.sampleIntentSelect);
  renderCustomSamples();
  renderMemoryList();
  renderDrawerNotes();
  el.pomoTotalDone.textContent = String(readPomoStats().totalCompleted);
  initConverterTool();
  generateToolPassword();
  updateStorageStats();

  let history = safeReadJson(STORAGE_KEYS.history, [], Array.isArray);
  if (!history.length) {
    const legacy = safeReadJson(STORAGE_KEYS.legacyHistory, [], Array.isArray);
    if (legacy.length) history = legacy;
  }

  if (history.length) {
    history.forEach((item) => {
      if (item && typeof item.text === "string" && (item.role === "user" || item.role === "ai")) {
        renderMessage(item);
      }
    });
  } else {
    addMessage({ text: WELCOME_MESSAGE, role: "ai", metaLabel: "🧠 v0.3" });
  }

  startNeuralTraining();
}

// ================== OLAY BAĞLANTILARI ==================
document.querySelectorAll(".tab-btn[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

el.brainBtn.addEventListener("click", () => toggleDrawer());
el.closeDrawerBtn.addEventListener("click", () => toggleDrawer(false));

el.themeBtn.addEventListener("click", () => {
  const next = document.body.classList.contains("light") ? "dark" : "light";
  safeWriteText(STORAGE_KEYS.theme, next);
  applyTheme(next);
});

el.exportBtn.addEventListener("click", () => exportChat("txt"));
el.exportMdBtn.addEventListener("click", () => exportChat("md"));

el.clearBtn.addEventListener("click", () => {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  appState.activeSpeechBtn = null;
  safeRemove(STORAGE_KEYS.history);
  el.chatContainer.innerHTML = "";
  addMessage({ text: "Sohbet temizlendi. (Notların, hafızan ve eğitim örneklerin korunuyor!)", role: "ai", metaLabel: "🧹 Temiz" });
});

el.searchToggleBtn.addEventListener("click", () => {
  const open = el.searchBar.classList.contains("hidden");
  el.searchBar.classList.toggle("hidden", !open);
  if (open) el.searchInput.focus();
  else { el.searchInput.value = ""; applyChatSearch(); }
});
el.searchCloseBtn.addEventListener("click", () => {
  el.searchBar.classList.add("hidden");
  el.searchInput.value = "";
  applyChatSearch();
});
el.searchInput.addEventListener("input", applyChatSearch);

el.sendBtn.addEventListener("click", () => handleSend());
el.userInput.addEventListener("input", updateSlashMenu);
el.userInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    el.slashMenu.classList.add("hidden");
    return;
  }
  if (!el.slashMenu.classList.contains("hidden") && appState.slashItems.length) {
    if (e.key === "Tab") {
      e.preventDefault();
      el.userInput.value = appState.slashItems[appState.slashIndex].insert;
      el.slashMenu.classList.add("hidden");
      return;
    }
  }
  if (e.key === "Enter") {
    handleSend();
    return;
  }
  if (e.key === "ArrowUp" && appState.commandHistory.length) {
    e.preventDefault();
    appState.commandCursor = Math.max(0, appState.commandCursor - 1);
    el.userInput.value = appState.commandHistory[appState.commandCursor] || "";
    updateSlashMenu();
  } else if (e.key === "ArrowDown" && appState.commandHistory.length) {
    e.preventDefault();
    appState.commandCursor = Math.min(appState.commandHistory.length, appState.commandCursor + 1);
    el.userInput.value = appState.commandHistory[appState.commandCursor] || "";
    updateSlashMenu();
  }
});

// Kısayol: Ctrl+K sohbet içi arama
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    el.searchBar.classList.remove("hidden");
    el.searchInput.focus();
  }
});

el.quickActions.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (chip && chip.dataset.text) handleSend(chip.dataset.text);
});

el.pomodoroPauseBtn.addEventListener("click", togglePausePomodoro);
el.pomodoroSkipBtn.addEventListener("click", () => advancePomodoroPhase(false));
el.pomodoroStopBtn.addEventListener("click", () => {
  stopPomodoro();
  addMessage({ text: "Pomodoro sayacı iptal edildi.", role: "ai", metaLabel: "⏱️ Pomodoro" });
});

document.querySelectorAll(".pomo-preset").forEach((btn) => {
  btn.addEventListener("click", () => {
    const work = parseInt(btn.dataset.work, 10);
    const brk = parseInt(btn.dataset.break, 10);
    addMessage({ text: startPomodoro(work, brk), role: "ai", metaLabel: "⏱️ Pomodoro" });
  });
});

// Hiperparametre kontrolleri
el.optimizerSelect.addEventListener("change", () => {
  appState.nnConfig.optimizer = el.optimizerSelect.value;
  appState.nnConfig.learningRate = appState.nnConfig.optimizer === "adam" ? 0.03 : 0.08;
  syncConfigControls();
  safeWriteJson(STORAGE_KEYS.nnConfig, appState.nnConfig);
});
el.hiddenSizeSelect.addEventListener("change", () => {
  appState.nnConfig.hiddenSize = parseInt(el.hiddenSizeSelect.value, 10);
  safeWriteJson(STORAGE_KEYS.nnConfig, appState.nnConfig);
});
el.epochSlider.addEventListener("input", () => {
  appState.nnConfig.epochs = parseInt(el.epochSlider.value, 10);
  el.epochLabel.textContent = String(appState.nnConfig.epochs);
  safeWriteJson(STORAGE_KEYS.nnConfig, appState.nnConfig);
});
el.lrSlider.addEventListener("input", () => {
  appState.nnConfig.learningRate = parseFloat(el.lrSlider.value);
  el.lrLabel.textContent = appState.nnConfig.learningRate.toFixed(3).replace(/0$/, "");
  safeWriteJson(STORAGE_KEYS.nnConfig, appState.nnConfig);
});
el.dropoutSlider.addEventListener("input", () => {
  appState.nnConfig.dropoutRate = parseInt(el.dropoutSlider.value, 10) / 100;
  el.dropoutLabel.textContent = `%${el.dropoutSlider.value}`;
  safeWriteJson(STORAGE_KEYS.nnConfig, appState.nnConfig);
});
el.threshSlider.addEventListener("input", () => {
  appState.nnConfig.threshold = parseInt(el.threshSlider.value, 10) / 100;
  el.threshLabel.textContent = `%${el.threshSlider.value}`;
  safeWriteJson(STORAGE_KEYS.nnConfig, appState.nnConfig);
});
el.retrainBtn.addEventListener("click", startNeuralTraining);
el.resetConfigBtn.addEventListener("click", () => {
  appState.nnConfig = { ...DEFAULT_NN_CONFIG };
  syncConfigControls();
  safeWriteJson(STORAGE_KEYS.nnConfig, appState.nnConfig);
  startNeuralTraining();
});

// Eğitim verisi & hafıza
el.addSampleBtn.addEventListener("click", () => {
  if (addCustomTrainingSample(el.sampleIntentSelect.value, el.sampleTextInput.value)) {
    el.sampleTextInput.value = "";
  }
});
el.resetSamplesBtn.addEventListener("click", () => {
  safeRemove(STORAGE_KEYS.customSamples);
  renderCustomSamples();
  startNeuralTraining();
});
el.addMemoryBtn.addEventListener("click", () => {
  const k = normalizeText(el.memKeyInput.value);
  const v = el.memValInput.value.trim();
  if (!k || !v) return;
  const mem = readMemory();
  mem[k] = v;
  saveMemory(mem);
  el.memKeyInput.value = "";
  el.memValInput.value = "";
});
el.clearMemoryBtn.addEventListener("click", () => saveMemory({}));

// Görevler / Notlar
function addDrawerNote() {
  const text = el.drawerNoteInput.value.trim();
  if (!text) return;
  const notes = readNotes();
  notes.push({
    text,
    time: getCurrentTime(),
    done: false,
    priority: el.notePrioritySelect.value
  });
  saveNotes(notes);
  el.drawerNoteInput.value = "";
}
el.drawerAddNoteBtn.addEventListener("click", addDrawerNote);
el.drawerNoteInput.addEventListener("keyup", (e) => { if (e.key === "Enter") addDrawerNote(); });

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    appState.noteFilter = btn.dataset.filter;
    renderDrawerNotes();
  });
});
el.clearDoneNotesBtn.addEventListener("click", () => saveNotes(readNotes().filter((n) => !n.done)));
el.clearAllNotesBtn.addEventListener("click", () => saveNotes([]));

// Şifre & hızlı hesap araçları
el.pwLenSlider.addEventListener("input", () => {
  el.pwLenLabel.textContent = el.pwLenSlider.value;
  generateToolPassword();
});
[el.pwUpper, el.pwDigits, el.pwSymbols].forEach((chk) => chk.addEventListener("change", generateToolPassword));
el.pwGenBtn.addEventListener("click", generateToolPassword);
el.pwCopyBtn.addEventListener("click", () => copyToClipboard(el.pwOutputBox.textContent, el.pwCopyBtn));

function runToolMath() {
  const res = window.OnKocTools.evaluateMathExpression(el.toolMathInput.value);
  if (!res) { el.toolMathOutput.textContent = "Geçerli bir ifade gir (ör: 2^10 + sqrt(81))"; return; }
  el.toolMathOutput.textContent = res.ok ? `Sonuç: ${res.value}` : res.message;
}
el.toolMathBtn.addEventListener("click", runToolMath);
el.toolMathInput.addEventListener("keyup", (e) => { if (e.key === "Enter") runToolMath(); });

// Yedek & Diagnostik
el.backupBtn.addEventListener("click", exportBackupJson);
el.restoreInput.addEventListener("change", (e) => {
  if (e.target.files && e.target.files[0]) handleRestoreJson(e.target.files[0]);
});
el.factoryResetBtn.addEventListener("click", () => {
  if (!confirm("Notlar, özel hafıza, sohbet ve eğitim verilerin tamamen sıfırlanacak. Emin misin?")) return;
  Object.values(STORAGE_KEYS).forEach(safeRemove);
  location.reload();
});
el.runTestsBtn.addEventListener("click", executeDiagnostics);

window.addEventListener("resize", () => {
  drawLossChart();
  drawNetworkCanvas();
});
window.addEventListener("DOMContentLoaded", initApp);
