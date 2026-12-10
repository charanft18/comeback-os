/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — storage.js
   Schema v5 State Engine, v3/v4 Migration, Logical Rollover Timezone Math,
   Proportional Late + Calibration Recovery Scoring, Cryo-Shields, IndexedDB
   Audio/Artifact Vault & Multi-Format Data Portability
   ========================================================================== */
(function (global) {
  "use strict";

  const STORAGE_KEY = "comeback_os_titanium_v5";
  const LEGACY_KEYS = ["comeback_os_v4", "comeback_os_pro_v4", "comeback_os_v3", "comeback_os_state"];
  const DB_NAME = "ComebackVaultDB";
  const DB_VERSION = 2;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultState() {
    const D = global.ComebackData;
    return {
      schemaVersion: 5,
      isDemo: false,
      onboardingComplete: false,
      settings: {
        operatorName: "Operator",
        archetype: "builder",
        theme: "obsidian",
        timezone: "auto",
        rolloverHour: 3,
        phoneCapMins: 180,
        glowIntensity: 100,
        surfaceContrast: 100,
        alarmMotif: "bach_prelude",
        alarmBoost: 180,
        alarmDaemonEnabled: true,
        hideNotesOnPng: true
      },
      activeModeId: "holiday_grind",
      dominoShiftMins: 0,
      modes: clone(D.DEFAULT_MODES),
      days: {}, // keyed by YYYY-MM-DD logical date
      ddays: [
        { id: "dd_1", title: "Major Technical Milestone", date: offsetDateStr(45) }
      ],
      flashcards: clone(D.DEFAULT_FLASHCARDS),
      bookmarks: [],
      parkedThoughts: [],
      theatreNotes: "",
      stats: {
        xp: 0,
        totalFocusMins: 0,
        urgesResisted: 0,
        sm2Reviews: 0,
        powCount: 0,
        salvageWins: 0,
        cryoShields: 1,
        streakMilestoneCounted: 0,
        unlockedBadges: []
      }
    };
  }

  function offsetDateStr(daysOffset) {
    const d = new Date(Date.now() + daysOffset * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function getResolvedTimezone(stateObj) {
    const st = stateObj || state;
    const pref = st && st.settings && st.settings.timezone ? st.settings.timezone : "auto";
    if (pref && pref !== "auto") return pref;
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch (_) {
      return "UTC";
    }
  }

  /* Logical Date respecting User Timezone & Late-Night Grace Rollover Hour */
  function getLogicalDateKey(dateInput, stateObj) {
    const st = stateObj || state;
    const tz = getResolvedTimezone(st);
    const rollover = Number(st?.settings?.rolloverHour ?? 3);
    const rawDate = dateInput ? new Date(dateInput) : new Date();

    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        hourCycle: "h23"
      }).formatToParts(rawDate);

      const map = {};
      parts.forEach((p) => { map[p.type] = p.value; });
      const hour = Number(map.hour || 0);
      const baseIso = `${map.year}-${map.month}-${map.day}T12:00:00Z`;
      const d = new Date(baseIso);
      if (hour < rollover) {
        d.setUTCDate(d.getUTCDate() - 1);
      }
      return d.toISOString().slice(0, 10);
    } catch (_) {
      const d = new Date(rawDate);
      if (d.getHours() < rollover) d.setDate(d.getDate() - 1);
      return d.toISOString().slice(0, 10);
    }
  }

  function getCurrentTimeMinutes(stateObj) {
    const st = stateObj || state;
    const tz = getResolvedTimezone(st);
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).formatToParts(new Date());
      const map = {};
      parts.forEach((p) => { map[p.type] = p.value; });
      return Number(map.hour || 0) * 60 + Number(map.minute || 0);
    } catch (_) {
      const now = new Date();
      return now.getHours() * 60 + now.getMinutes();
    }
  }

  function ensureDayRecord(dateKey) {
    if (!state.days[dateKey]) {
      state.days[dateKey] = {
        date: dateKey,
        modeId: state.activeModeId,
        slotLogs: {}, // { [slotId]: { status: 'ontime'|'late'|'missed'|'exempt', credit: 0..1, salvageBonus: 0 } }
        focusMins: 0,
        phoneMins: 0,
        urgesResisted: 0,
        tags: [],
        note: "",
        powArtifacts: [],
        shieldUsed: false
      };
    }
    return state.days[dateKey];
  }

  /* Migrate v3 / v4 / v5 payloads cleanly */
  function migratePayload(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== "object") return base;

    base.schemaVersion = 5;
    base.isDemo = Boolean(raw.isDemo);
    base.onboardingComplete = raw.onboardingComplete !== undefined ? Boolean(raw.onboardingComplete) : true;

    if (raw.settings && typeof raw.settings === "object") {
      Object.assign(base.settings, raw.settings);
    }
    if (raw.modes && typeof raw.modes === "object" && Object.keys(raw.modes).length > 0) {
      base.modes = { ...base.modes, ...raw.modes };
    }
    if (raw.activeModeId && base.modes[raw.activeModeId]) {
      base.activeModeId = raw.activeModeId;
    }
    if (raw.days && typeof raw.days === "object") {
      Object.keys(raw.days).forEach((dk) => {
        const src = raw.days[dk] || {};
        base.days[dk] = {
          date: dk,
          modeId: src.modeId || base.activeModeId,
          slotLogs: src.slotLogs || src.logs || {},
          focusMins: Number(src.focusMins || 0),
          phoneMins: Number(src.phoneMins || 0),
          urgesResisted: Number(src.urgesResisted || 0),
          tags: Array.isArray(src.tags) ? src.tags : [],
          note: String(src.note || ""),
          powArtifacts: Array.isArray(src.powArtifacts) ? src.powArtifacts : [],
          shieldUsed: Boolean(src.shieldUsed)
        };
      });
    }
    if (Array.isArray(raw.ddays)) base.ddays = raw.ddays;
    if (Array.isArray(raw.flashcards) && raw.flashcards.length) base.flashcards = raw.flashcards;
    if (Array.isArray(raw.bookmarks)) base.bookmarks = raw.bookmarks;
    if (Array.isArray(raw.parkedThoughts)) base.parkedThoughts = raw.parkedThoughts;
    if (typeof raw.theatreNotes === "string") base.theatreNotes = raw.theatreNotes;
    if (raw.stats && typeof raw.stats === "object") {
      Object.assign(base.stats, raw.stats);
    }
    return base;
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return migratePayload(JSON.parse(saved));

      for (const legacyKey of LEGACY_KEYS) {
        const leg = localStorage.getItem(legacyKey);
        if (leg) {
          const migrated = migratePayload(JSON.parse(leg));
          localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
    } catch (err) {
      console.warn("[ComebackStorage] Safe fallback triggered:", err);
    }
    return createDefaultState();
  }

  let state = loadState();

  function saveState() {
    try {
      evaluateBadgesAndRanks();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error("[ComebackStorage] Save error:", err);
    }
  }

  /* ========================================================================
     PROPORTIONAL SCORING, CALIBRATION RECOVERY & THERMAL MULTIPLIER MATH
     ======================================================================== */
  function computeDayTelemetry(dateKey) {
    const day = state.days[dateKey];
    const modeId = (day && day.modeId && state.modes[day.modeId]) ? day.modeId : state.activeModeId;
    const mode = state.modes[modeId] || Object.values(state.modes)[0];
    const slots = mode ? mode.slots : [];
    const logs = day ? day.slotLogs : {};

    let maxPts = 0;
    let earnedPts = 0;
    let completedCount = 0;
    let onTimeCount = 0;
    let salvageWins = 0;

    slots.forEach((slot, idx) => {
      const log = logs[slot.id];
      if (log && log.status === "exempt") return;

      const pts = Number(slot.points || 20);
      maxPts += pts;

      if (log && log.credit > 0) {
        completedCount += 1;
        if (log.status === "ontime") onTimeCount += 1;
        let slotEarned = pts * Math.min(1, Math.max(0, Number(log.credit)));

        // Check Calibration Recovery Protocol (previous slot slipped < 0.5)
        if (idx > 0 && log.status === "ontime") {
          const prevSlot = slots[idx - 1];
          const prevLog = logs[prevSlot.id];
          if (prevLog && prevLog.status !== "exempt" && Number(prevLog.credit || 0) < 0.5) {
            slotEarned += pts * 0.35;
            salvageWins += 1;
          }
        }
        earnedPts += slotEarned;
      }
    });

    const phoneMins = Number(day?.phoneMins || 0);
    const phoneCap = Math.max(15, Number(state.settings.phoneCapMins || 180));
    let multiplier = 1.0;
    let thermalState = "NOMINAL";

    if (phoneMins <= phoneCap * 0.5 && maxPts > 0 && earnedPts > 0) {
      multiplier = 1.05;
      thermalState = "OVERCLOCK 1.05x";
    } else if (phoneMins > phoneCap) {
      const overRatio = Math.min(0.25, ((phoneMins - phoneCap) / phoneCap) * 0.15);
      multiplier = Number((1 - overRatio).toFixed(2));
      thermalState = `THROTTLED ${multiplier}x`;
    }

    const rawPct = maxPts > 0 ? (earnedPts / maxPts) * 100 * multiplier : 0;
    const scorePct = Math.min(100, Math.round(rawPct));

    return {
      dateKey,
      modeId,
      totalSlots: slots.length,
      completedCount,
      onTimeCount,
      salvageWins,
      earnedPts: Math.round(earnedPts),
      maxPts,
      scorePct,
      focusMins: Number(day?.focusMins || 0),
      phoneMins,
      phoneCap,
      thermalState,
      urgesResisted: Number(day?.urgesResisted || 0)
    };
  }

  /* Compute Streaks, Cryo-Shield Bank & Rolling 30-Day Exponential Integrity */
  function computeConsistencyMetrics() {
    const todayKey = getLogicalDateKey();
    let currentStreak = 0;
    let bestStreak = 0;
    let running = 0;

    // Scan last 365 days chronologically
    const keys = [];
    for (let i = 364; i >= 0; i--) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      keys.push(d.toISOString().slice(0, 10));
    }

    keys.forEach((k) => {
      const t = computeDayTelemetry(k);
      const dayRec = state.days[k];
      if (t.scorePct >= 75) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else if (k !== todayKey) {
        if (dayRec && dayRec.shieldUsed) {
          // Shield preserved streak
        } else if (state.stats.cryoShields > 0 && running >= 3 && dayRec && t.completedCount > 0) {
          // Auto-deploy Cryo-Shield on near-miss active day
          dayRec.shieldUsed = true;
          state.stats.cryoShields -= 1;
        } else {
          running = 0;
        }
      }
    });

    currentStreak = running;

    // Mint +1 Cryo-Shield every 7 streak days
    const earnedMilestones = Math.floor(bestStreak / 7);
    if (earnedMilestones > (state.stats.streakMilestoneCounted || 0)) {
      const delta = earnedMilestones - (state.stats.streakMilestoneCounted || 0);
      state.stats.cryoShields = Math.min(4, (state.stats.cryoShields || 0) + delta);
      state.stats.streakMilestoneCounted = earnedMilestones;
    }

    // Rolling 30-day exponential weighted integrity
    let weightedSum = 0;
    let weightTotal = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const k = d.toISOString().slice(0, 10);
      const w = Math.pow(0.94, i);
      weightedSum += computeDayTelemetry(k).scorePct * w;
      weightTotal += w;
    }
    const integrity30d = weightTotal > 0 ? Math.round(weightedSum / weightTotal) : 0;

    return {
      currentStreak,
      bestStreak,
      cryoShields: state.stats.cryoShields || 0,
      integrity30d
    };
  }

  function getRankInfo() {
    const ranks = global.ComebackData.RANKS;
    const xp = Number(state.stats.xp || 0);
    let current = ranks[0];
    let next = ranks[1] || null;

    for (let i = 0; i < ranks.length; i++) {
      if (xp >= ranks[i].minXp) {
        current = ranks[i];
        next = ranks[i + 1] || null;
      }
    }

    const progressPct = next
      ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
      : 100;

    return { xp, current, next, progressPct };
  }

  function addXp(amount) {
    state.stats.xp = Math.max(0, Number(state.stats.xp || 0) + Number(amount || 0));
  }

  function evaluateBadgesAndRanks() {
    const unlocked = new Set(state.stats.unlockedBadges || []);
    const c = computeConsistencyMetrics();
    const todayT = computeDayTelemetry(getLogicalDateKey());
    const rank = getRankInfo();

    if (todayT.onTimeCount >= 1 || c.bestStreak >= 1) unlocked.add("first_blood");
    if (c.bestStreak >= 3) unlocked.add("streak_3");
    if (c.bestStreak >= 7) unlocked.add("streak_7");
    if (c.bestStreak >= 21) unlocked.add("streak_21");
    if (c.bestStreak >= 60) unlocked.add("streak_60");
    if (todayT.scorePct >= 95) unlocked.add("overclock_day");
    if ((state.stats.salvageWins || 0) >= 3) unlocked.add("phoenix_salvage");
    if ((state.stats.totalFocusMins || 0) >= 100) unlocked.add("deep_100");
    if ((state.stats.totalFocusMins || 0) >= 1000) unlocked.add("deep_1000");
    if ((state.stats.urgesResisted || 0) >= 5) unlocked.add("urge_slayer_5");
    if ((state.stats.urgesResisted || 0) >= 25) unlocked.add("urge_slayer_25");
    if (todayT.scorePct >= 75 && todayT.phoneMins <= todayT.phoneCap * 0.5) unlocked.add("phone_monk");
    if ((state.stats.sm2Reviews || 0) >= 20) unlocked.add("sm2_scholar");
    if ((state.stats.powCount || 0) >= 5) unlocked.add("pow_shipper");
    if (c.cryoShields >= 3) unlocked.add("shield_banker");
    if (rank.current.level >= 7) unlocked.add("rank_sovereign");

    state.stats.unlockedBadges = Array.from(unlocked);
  }

  /* ========================================================================
     30-DAY REALISTIC DEMO DATA LOADER & CLEANER
     ======================================================================== */
  function loadDemoData() {
    const demo = createDefaultState();
    demo.isDemo = true;
    demo.onboardingComplete = true;
    demo.settings.operatorName = "Alex Mercer";
    demo.stats.xp = 2480;
    demo.stats.totalFocusMins = 1420;
    demo.stats.urgesResisted = 14;
    demo.stats.sm2Reviews = 34;
    demo.stats.powCount = 9;
    demo.stats.salvageWins = 5;
    demo.stats.cryoShields = 3;

    const todayKey = getLogicalDateKey();
    const sampleTags = [["#EarlyWake", "#DeepFlow"], ["#Gym/Yoga", "#DeepFlow"], ["#HostelNoise"], ["#EarlyWake", "#ExamWeek"]];
    const mode = demo.modes.holiday_grind;

    for (let i = 29; i >= 0; i--) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const dk = d.toISOString().slice(0, 10);
      const ratio = i === 0 ? 0.65 : (i % 6 === 0 ? 0.55 : 0.85 + ((i % 3) * 0.05));
      const slotLogs = {};
      const limit = Math.floor(mode.slots.length * ratio);
      mode.slots.forEach((s, idx) => {
        if (idx < limit) {
          slotLogs[s.id] = { status: idx % 5 === 4 ? "late" : "ontime", credit: idx % 5 === 4 ? 0.75 : 1 };
        }
      });

      demo.days[dk] = {
        date: dk,
        modeId: "holiday_grind",
        slotLogs,
        focusMins: i === 0 ? 75 : 90 + (i % 4) * 35,
        phoneMins: i % 6 === 0 ? 210 : 65 + (i % 5) * 15,
        urgesResisted: i % 2,
        tags: sampleTags[i % sampleTags.length],
        note: i === 0 ? "Executing Titanium v5 protocol with zero drift." : "Shipped DSA graph problems & system architecture review.",
        powArtifacts: i % 4 === 0 ? [{ id: `pow_${i}`, title: "Implemented Dijkstra + Topological Sort", link: "github.com/comeback-os", ts: dk }] : [],
        shieldUsed: i === 6
      };
    }

    state = demo;
    saveState();
    return state;
  }

  function clearDemoData() {
    state = createDefaultState();
    state.onboardingComplete = true;
    saveState();
    return state;
  }

  function factoryReset() {
    localStorage.removeItem(STORAGE_KEY);
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    state = createDefaultState();
    saveState();
    return state;
  }

  /* ========================================================================
     INDEXEDDB MULTI-STORE ENGINE (USER MUSIC VAULT & ARTIFACTS)
     ======================================================================== */
  function openVaultDB() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("audio_tracks")) {
          db.createObjectStore("audio_tracks", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("pow_artifacts")) {
          db.createObjectStore("pow_artifacts", { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveAudioTrackToDB(file) {
    const db = await openVaultDB();
    const arrayBuf = await file.arrayBuffer();
    const record = {
      id: `trk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      type: file.type || "audio/mpeg",
      size: file.size,
      buffer: arrayBuf,
      addedAt: new Date().toISOString()
    };
    return new Promise((resolve, reject) => {
      const tx = db.transaction("audio_tracks", "readwrite");
      tx.objectStore("audio_tracks").put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function listAudioTracksFromDB() {
    try {
      const db = await openVaultDB();
      return new Promise((resolve) => {
        const tx = db.transaction("audio_tracks", "readonly");
        const req = tx.objectStore("audio_tracks").getAll();
        req.onsuccess = () => {
          const rows = (req.result || []).map((r) => ({
            id: r.id,
            name: r.name,
            type: r.type,
            size: r.size,
            addedAt: r.addedAt
          }));
          resolve(rows);
        };
        req.onerror = () => resolve([]);
      });
    } catch (_) {
      return [];
    }
  }

  async function getAudioTrackBlobUrl(trackId) {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("audio_tracks", "readonly");
      const req = tx.objectStore("audio_tracks").get(trackId);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec || !rec.buffer) {
          reject(new Error("Track not found"));
          return;
        }
        const blob = new Blob([rec.buffer], { type: rec.type || "audio/mpeg" });
        resolve({ url: URL.createObjectURL(blob), name: rec.name });
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteAudioTrackFromDB(trackId) {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("audio_tracks", "readwrite");
      tx.objectStore("audio_tracks").delete(trackId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  /* ========================================================================
     EXPORTS: JSON, CSV, MARKDOWN & .ICS CALENDAR ALARMS
     ======================================================================== */
  function triggerDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function exportJsonBackup() {
    const today = getLogicalDateKey();
    triggerDownload(`comeback-os-v5-backup-${today}.json`, JSON.stringify(state, null, 2), "application/json");
  }

  function importJsonBackup(rawText) {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || (!parsed.days && !parsed.modes && !parsed.settings)) {
      throw new Error("Invalid Comeback OS backup structure.");
    }
    state = migratePayload(parsed);
    saveState();
    return state;
  }

  function exportCsvTelemetry() {
    const rows = [["Date", "Mode", "ScorePct", "CompletedSlots", "TotalSlots", "FocusMins", "PhoneMins", "UrgesResisted", "Tags"]];
    Object.keys(state.days).sort().forEach((dk) => {
      const t = computeDayTelemetry(dk);
      const d = state.days[dk];
      rows.push([
        dk,
        t.modeId,
        t.scorePct,
        t.completedCount,
        t.totalSlots,
        t.focusMins,
        t.phoneMins,
        t.urgesResisted,
        `"${(d.tags || []).join(" ")}"`
      ]);
    });
    const csv = rows.map((r) => r.join(",")).join("\n");
    triggerDownload(`comeback-os-telemetry-${getLogicalDateKey()}.csv`, csv, "text/csv;charset=utf-8");
  }

  function exportMarkdownDossier() {
    const today = getLogicalDateKey();
    const c = computeConsistencyMetrics();
    const r = getRankInfo();
    const lines = [
      `# Comeback OS v5.0 Executive Dossier (${today})`,
      `- **Operator:** ${state.settings.operatorName}`,
      `- **Rank:** Level ${r.current.level} ${r.current.name} (${r.xp} XP)`,
      `- **Current Streak:** ${c.currentStreak} days (Best: ${c.bestStreak}d)`,
      `- **30-Day Integrity:** ${c.integrity30d}%`,
      `- **Cryo-Shields:** ${c.cryoShields}/4`,
      ``,
      `## Recent 7-Day Telemetry`
    ];

    for (let i = 0; i < 7; i++) {
      const d = new Date(today + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const dk = d.toISOString().slice(0, 10);
      const t = computeDayTelemetry(dk);
      const note = state.days[dk]?.note || "—";
      lines.push(`- **${dk}**: Score **${t.scorePct}%** | Focus: ${t.focusMins}m | Phone: ${t.phoneMins}m | Note: ${note}`);
    }

    triggerDownload(`comeback-os-dossier-${today}.md`, lines.join("\n"), "text/markdown;charset=utf-8");
  }

  function exportScheduleIcs() {
    const mode = state.modes[state.activeModeId] || Object.values(state.modes)[0];
    const todayCompact = getLogicalDateKey().replace(/-/g, "");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Comeback OS v5.0//Titanium Scheduler//EN"
    ];

    (mode?.slots || []).forEach((s) => {
      const st = s.start.replace(":", "") + "00";
      const en = s.end.replace(":", "") + "00";
      lines.push(
        "BEGIN:VEVENT",
        `UID:${s.id}-${todayCompact}@comeback-os`,
        `DTSTAMP:${todayCompact}T000000Z`,
        `DTSTART:${todayCompact}T${st}`,
        `DTEND:${todayCompact}T${en}`,
        `SUMMARY:[Comeback OS] ${s.title}`,
        `DESCRIPTION:Category: ${s.category} | Points: ${s.points} | Reset Target: ${s.minViable || "N/A"}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT0M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${s.title}`,
        "END:VALARM",
        "END:VEVENT"
      );
    });

    lines.push("END:VCALENDAR");
    triggerDownload(`comeback-os-${mode.id}.ics`, lines.join("\r\n"), "text/calendar;charset=utf-8");
  }

  global.ComebackStorage = {
    getState: () => state,
    saveState,
    getResolvedTimezone,
    getLogicalDateKey,
    getCurrentTimeMinutes,
    ensureDayRecord,
    computeDayTelemetry,
    computeConsistencyMetrics,
    getRankInfo,
    addXp,
    loadDemoData,
    clearDemoData,
    factoryReset,
    saveAudioTrackToDB,
    listAudioTracksFromDB,
    getAudioTrackBlobUrl,
    deleteAudioTrackFromDB,
    exportJsonBackup,
    importJsonBackup,
    exportCsvTelemetry,
    exportMarkdownDossier,
    exportScheduleIcs
  };
})(window);
