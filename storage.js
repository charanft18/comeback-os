/* ==========================================================================
   COMEBACK OS v4.5 — STORAGE, v3->v4 ADAPTER, INDEXEDDB & NATIVE BRIDGE
   ========================================================================== */

const STORAGE_KEY = "comeback_os_v4";
const LEGACY_KEYS = ["comeback_os_v3", "comeback_tracker_v3", "comeback_os_v2", "comeback_os"];
const AUDIO_DB_NAME = "comeback_audio_db";
const AUDIO_STORE = "tracks";

/* ==========================================================================
   IST TIME & DATE UTILITIES
   ========================================================================== */
function getISTParts(d = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
  const p = {};
  f.formatToParts(d).forEach(x => { p[x.type] = x.value; });
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    y: +p.year,
    m: +p.month,
    day: +p.day,
    h: +p.hour % 24,
    min: +p.minute,
    sec: +p.second
  };
}

function getOffsetISTDate(daysDelta = -1) {
  const now = new Date();
  now.setTime(now.getTime() + daysDelta * 86400000);
  return getISTParts(now).date;
}

function minsToHHMM(m) {
  const mm = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(mm / 60)).padStart(2, "0")}:${String(mm % 60).padStart(2, "0")}`;
}

function hhmmToMins(str) {
  if (!str || typeof str !== "string" || !str.includes(":")) return 0;
  const [h, m] = str.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/* ==========================================================================
   GLOBAL STATE SCHEMA & v3 -> v4.5 NORMALIZATION ADAPTER
   ========================================================================== */
let graceWindowActive = false;

function createDefaultState() {
  return {
    version: 4.5,
    theme: "aurora",
    contrast: 65,
    sfx: true,
    alarmsOn: true,
    alarmVol: 100,
    alarmSound: "a01",
    focusVol: 85,
    quickPills: false,
    activeMode: "holiday",
    draftDate: getISTParts().date,
    urgesResisted: 0,
    focusMinsToday: 0,
    lastBackupAt: 0,
    streakShields: 0,
    weeklyRule: "",
    countdowns: JSON.parse(JSON.stringify(DEFAULT_COUNTDOWNS)),
    sm2Queue: [],
    settings: { savedPlaylists: [] },
    drafts: { holiday: {}, college: {} },
    lateTimes: { holiday: {}, college: {} },
    productiveData: { holiday: {}, college: {} },
    proofOfWork: { holiday: {}, college: {} },
    slotBells: { holiday: {}, college: {} },
    firedAlarms: {},
    history: {}
  };
}

let state = createDefaultState();

function normalizeHistoryRecord(dateKey, raw) {
  if (!raw || typeof raw !== "object") return null;
  const modeRaw = String(raw.mode || "holiday").toLowerCase();
  const mode = (modeRaw === "c" || modeRaw === "college") ? "college" : "holiday";
  const max = Number(raw.max ?? raw.maxPoints ?? 80) || 80;
  const score = Number(raw.score ?? raw.earnedPoints ?? 0) || 0;
  let pct = raw.pct ?? raw.percentage;
  if (pct === undefined || pct === null || Number.isNaN(Number(pct))) {
    pct = max > 0 ? Math.round((score / max) * 100) : 0;
  } else {
    pct = Math.round(Number(pct));
  }
  return {
    date: raw.date || dateKey,
    mode,
    score: Number(score.toFixed(2)),
    max,
    pct,
    passed: pct >= 75 || Boolean(raw.passed),
    shieldUsed: Boolean(raw.shieldUsed),
    note: typeof raw.note === "string" ? raw.note : "",
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    focusMins: Number(raw.focusMins || 0),
    urgesResisted: Number(raw.urgesResisted || 0),
    entries: raw.entries && typeof raw.entries === "object" ? raw.entries : {},
    lateTimes: raw.lateTimes || raw.lateDetails || {},
    productiveData: raw.productiveData || {},
    proofOfWork: raw.proofOfWork || {}
  };
}

function migrateParsedState(parsed) {
  if (!parsed || typeof parsed !== "object") return;
  const base = createDefaultState();
  state = Object.assign(base, parsed, { version: 4.5 });

  state.settings = Object.assign({ savedPlaylists: [] }, parsed.settings || {});
  if (!Array.isArray(state.settings.savedPlaylists)) state.settings.savedPlaylists = [];

  state.drafts = Object.assign({ holiday: {}, college: {} }, parsed.drafts || {});
  state.lateTimes = Object.assign({ holiday: {}, college: {} }, parsed.lateTimes || parsed.lateDrafts || {});
  state.productiveData = Object.assign({ holiday: {}, college: {} }, parsed.productiveData || {});
  state.proofOfWork = Object.assign({ holiday: {}, college: {} }, parsed.proofOfWork || {});
  state.slotBells = Object.assign({ holiday: {}, college: {} }, parsed.slotBells || {});
  state.firedAlarms = parsed.firedAlarms && typeof parsed.firedAlarms === "object" ? parsed.firedAlarms : {};

  if (!Array.isArray(state.countdowns) || !state.countdowns.length) {
    state.countdowns = JSON.parse(JSON.stringify(DEFAULT_COUNTDOWNS));
  }
  if (!Array.isArray(state.sm2Queue)) state.sm2Queue = [];
  if (typeof state.contrast !== "number") state.contrast = 65;
  if (typeof state.streakShields !== "number") state.streakShields = 0;

  const normalizedHistory = {};
  if (parsed.history && typeof parsed.history === "object") {
    Object.keys(parsed.history).forEach(k => {
      const rec = normalizeHistoryRecord(k, parsed.history[k]);
      if (rec) normalizedHistory[k] = rec;
    });
  }
  state.history = normalizedHistory;
}

function rolloverDraftToToday() {
  const today = getISTParts().date;
  state.draftDate = today;
  state.urgesResisted = 0;
  state.focusMinsToday = 0;
  state.drafts = { holiday: {}, college: {} };
  state.lateTimes = { holiday: {}, college: {} };
  state.productiveData = { holiday: {}, college: {} };
  state.proofOfWork = { holiday: {}, college: {} };
  state.firedAlarms = {};
  // Note: state.slotBells is intentionally preserved across days
  graceWindowActive = false;
  saveState();
}

function loadState() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const k of LEGACY_KEYS) {
        const legacy = localStorage.getItem(k);
        if (legacy) { raw = legacy; break; }
      }
    }
    if (raw) migrateParsedState(JSON.parse(raw));
  } catch (e) {
    console.warn("State load fallback:", e);
  }

  const ist = getISTParts();
  const today = ist.date;
  const yesterday = getOffsetISTDate(-1);

  if (state.draftDate !== today) {
    const hasDraftEntries =
      Object.keys(state.drafts.holiday || {}).length > 0 ||
      Object.keys(state.drafts.college || {}).length > 0;
    const inGraceWindow = ist.h < 2 && state.draftDate === yesterday && !state.history[yesterday] && hasDraftEntries;

    if (inGraceWindow) {
      graceWindowActive = true;
    } else {
      rolloverDraftToToday();
    }
  }
  saveState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("LocalStorage save failed:", e);
  }
}

/* ==========================================================================
   INDEXEDDB PERMANENT "MY MUSIC" VAULT & STORAGE PERSISTENCE
   ========================================================================== */
function openAudioDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
    const req = indexedDB.open(AUDIO_DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSaveAudio(file) {
  const db = await openAudioDB();
  const id = "u_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  const record = {
    id,
    name: file.name.replace(/\.[^/.]+$/, ""),
    type: file.type || "audio/mpeg",
    size: file.size || 0,
    blob: file,
    addedAt: Date.now()
  };
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(AUDIO_STORE, "readwrite");
      tx.objectStore(AUDIO_STORE).put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => {
        if (tx.error && tx.error.name === "QuotaExceededError") {
          reject(new Error("Storage quota exceeded. Delete an old track first."));
        } else {
          reject(tx.error || new Error("Audio save failed"));
        }
      };
    } catch (err) {
      reject(err);
    }
  });
}

async function idbGetAllAudio() {
  try {
    const db = await openAudioDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, "readonly");
      const req = tx.objectStore(AUDIO_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return [];
  }
}

async function idbGetAudio(id) {
  try {
    const db = await openAudioDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, "readonly");
      const req = tx.objectStore(AUDIO_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return null;
  }
}

async function idbDeleteAudio(id) {
  const db = await openAudioDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, "readwrite");
    tx.objectStore(AUDIO_STORE).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function initPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      await navigator.storage.persist();
    }
  } catch (e) {}
  updateStorageQuotaUI();
}

async function updateStorageQuotaUI() {
  const el = document.getElementById("storageQuota");
  if (!el) return;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      const usedMB = (usage / (1024 * 1024)).toFixed(1);
      const totalMB = (quota / (1024 * 1024)).toFixed(0);
      el.textContent = `${usedMB} MB / ${totalMB} MB`;
      return;
    }
  } catch (e) {}
  el.textContent = "IndexedDB Ready";
}

/* ==========================================================================
   WINDOW.COMEBACKBRIDGE — CAPACITOR-READY NATIVE ABSTRACTION LAYER
   ========================================================================== */
window.ComebackBridge = (function () {
  let wakeSentinel = null;
  let wakeRequested = false;

  async function requestWakeLock() {
    wakeRequested = true;
    try {
      if ("wakeLock" in navigator) {
        wakeSentinel = await navigator.wakeLock.request("screen");
        wakeSentinel.addEventListener("release", () => {
          const btn = document.getElementById("btnWake");
          if (btn && !wakeRequested) btn.classList.remove("on");
        });
        return true;
      }
    } catch (e) {
      console.warn("WakeLock unavailable:", e);
    }
    return false;
  }

  async function releaseWakeLock() {
    wakeRequested = false;
    try {
      if (wakeSentinel) {
        await wakeSentinel.release();
        wakeSentinel = null;
      }
    } catch (e) {}
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && wakeRequested && !wakeSentinel) {
      requestWakeLock();
    }
  });

  function haptic(pattern = 12) {
    if (!state.sfx) return;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) {}
  }

  async function lockOrientation(mode) {
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock(mode);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function unlockOrientation() {
    try {
      if (screen.orientation && screen.orientation.unlock) {
        screen.orientation.unlock();
      }
    } catch (e) {}
  }

  function setMediaSession(title, artist, isPlaying, handlers = {}) {
    try {
      if (!("mediaSession" in navigator)) return;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title || "Comeback OS Focus",
        artist: artist || "Zen Focus Studio",
        album: "Comeback OS v4.5"
      });
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
      if (handlers.play) navigator.mediaSession.setActionHandler("play", handlers.play);
      if (handlers.pause) navigator.mediaSession.setActionHandler("pause", handlers.pause);
      if (handlers.stop) navigator.mediaSession.setActionHandler("stop", handlers.stop);
    } catch (e) {}
  }

  return {
    requestWakeLock,
    releaseWakeLock,
    isWakeActive: () => wakeRequested,
    haptic,
    lockOrientation,
    unlockOrientation,
    setMediaSession
  };
})();

/* ==========================================================================
   JSON BACKUP, RESTORE & WEEKLY BACKUP HEALTH NUDGE
   ========================================================================== */
function buildExportPayload() {
  state.lastBackupAt = Date.now();
  saveState();
  checkBackupNudge();
  return JSON.stringify(state, null, 2);
}

async function copyJsonBackup() {
  const txt = buildExportPayload();
  const status = document.getElementById("jsonStatus");
  try {
    await navigator.clipboard.writeText(txt);
    if (status) status.textContent = "✓ Copied v4.5 JSON backup to clipboard.";
    if (typeof showToast === "function") showToast("JSON backup copied to clipboard");
  } catch (e) {
    const box = document.getElementById("jsonPaste");
    if (box) { box.value = txt; box.select(); }
    if (status) status.textContent = "Clipboard blocked — backup placed in box above to copy.";
  }
}

function downloadJsonBackup() {
  const txt = buildExportPayload();
  const blob = new Blob([txt], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `comeback_os_backup_${getISTParts().date}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  if (typeof showToast === "function") showToast("Backup .json file downloaded");
}

function applyBackupString(rawText) {
  const status = document.getElementById("jsonStatus");
  try {
    const parsed = JSON.parse(rawText.trim());
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON object");
    migrateParsedState(parsed);
    saveState();
    if (typeof refreshEntireApp === "function") refreshEntireApp();
    if (status) status.textContent = `✓ Restored cleanly (${Object.keys(state.history).length} logged days).`;
    if (typeof showToast === "function") showToast("Backup restored successfully");
  } catch (e) {
    if (status) status.textContent = "✕ Invalid JSON backup. Check for missing braces or characters.";
    if (typeof showToast === "function") showToast("Restore failed: Invalid JSON");
  }
}

function restorePastedJson() {
  const box = document.getElementById("jsonPaste");
  if (!box || !box.value.trim()) {
    const status = document.getElementById("jsonStatus");
    if (status) status.textContent = "Paste a JSON backup first.";
    return;
  }
  applyBackupString(box.value);
}

function importJsonFile(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => applyBackupString(String(reader.result || ""));
  reader.readAsText(file);
  evt.target.value = "";
}

function clearJsonPaste() {
  const box = document.getElementById("jsonPaste");
  const status = document.getElementById("jsonStatus");
  if (box) box.value = "";
  if (status) status.textContent = "";
  if (typeof showToast === "function") showToast("Backup text cleared");
}

function checkBackupNudge() {
  const el = document.getElementById("backupNudge");
  if (!el) return;
  const daysLogged = Object.keys(state.history).length;
  const sevenDaysMs = 7 * 86400000;
  const stale = daysLogged >= 3 && (!state.lastBackupAt || (Date.now() - state.lastBackupAt) > sevenDaysMs);
  el.classList.toggle("hidden", !stale);
}
