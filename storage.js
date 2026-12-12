/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — storage.js
   Local-First Vault & Sovereign State Engine:
   - ZERO-DEFAULT BOOT: activeScheduleId starts as null (clean slate) until
     operator explicitly activates College Mode (20), Study/Holiday Mode (20),
     or a custom N-session schedule.
   - DYNAMIC N-SESSION PROPORTIONAL SCORING ENGINE: Normalizes any N sessions
     (17, 20, 22, 30, etc.) cleanly to 1,000 points (100%) using relative
     weights so every session's exact point value scales automatically.
   - 03:00 AM Logical Day Rollover & Timezone Lock
   - 180-Minute Recreational Phone Cap & Thermal Penalty Engine
   - Cryo Streak Shields (1 earned every 7 clean >=75% days, max 4)
   - IndexedDB Offline Audio Vault (Store/List/Play/Delete audio blobs)
   - Full v3/v5 JSON Backup, CSV Telemetry & Markdown Dossier Export
   ========================================================================== */

(function (global) {
  "use strict";

  const STORAGE_KEY = "comeback_os_v5_titanium_state";
  const IDB_NAME = "ComebackOS_AudioVault_v5";
  const IDB_STORE = "tracks";
  const IDB_VERSION = 1;

  const DEFAULT_SETTINGS = {
    operatorName: "Operator",
    theme: "obsidian",
    timezone: "auto",
    rolloverHour: 3,
    phoneCapMins: 180,
    glowIntensity: 100,
    surfaceContrast: 100,
    alarmMotif: "beethoven_5",
    alarmBoost: 180,
    alarmDaemonEnabled: true,
    alarmTransitionBell: true,
    alarmMissionDismiss: true,
    onboardingCompleted: false
  };

  function createDefaultState() {
    return {
      schemaVersion: 5,
      activeScheduleId: null, // ZERO-DEFAULT BOOT: Never forced on launch
      customSchedules: {},
      settings: Object.assign({}, DEFAULT_SETTINGS),
      xp: 0,
      totalFocusMins: 0,
      totalUrgesDefeated: 0,
      totalSm2Reviews: 0,
      cryoShields: 0,
      lastShieldStreakMilestone: 0,
      ddays: [
        { id: "dd_1", title: "Semester / Placement Target", date: getOffsetDateISO(45) }
      ],
      days: {},
      sm2Cards: JSON.parse(JSON.stringify(global.COMEBACK_DATA.DEFAULT_SM2_CARDS)),
      bookmarks: [],
      theatreNotes: "",
      parkedThoughts: []
    };
  }

  function getOffsetDateISO(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  let state = loadState();
  let dbInstance = null;

  /* ========================================================================
     1. STATE LOAD, MIGRATION & PERSISTENCE
     ======================================================================== */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const base = createDefaultState();
      const merged = Object.assign({}, base, parsed);
      merged.settings = Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {});
      merged.customSchedules = parsed.customSchedules || {};
      merged.days = parsed.days || {};
      if (!Array.isArray(merged.sm2Cards) || merged.sm2Cards.length === 0) {
        merged.sm2Cards = base.sm2Cards;
      }
      if (!Array.isArray(merged.ddays)) merged.ddays = base.ddays;
      if (!Array.isArray(merged.parkedThoughts)) merged.parkedThoughts = [];
      if (!Array.isArray(merged.bookmarks)) merged.bookmarks = [];
      return merged;
    } catch (err) {
      console.error("[ComebackStorage] Failed to parse state, using fresh vault:", err);
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error("[ComebackStorage] Failed to save state:", err);
    }
  }

  function getState() {
    return state;
  }

  function updateSettings(partial) {
    state.settings = Object.assign({}, state.settings, partial);
    saveState();
    return state.settings;
  }

  /* ========================================================================
     2. LOGICAL DAY (03:00 AM ROLLOVER) & CLOCK HELPERS
     ======================================================================== */
  function getEffectiveNow() {
    const tz = state.settings.timezone;
    const now = new Date();
    if (!tz || tz === "auto") return now;
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).formatToParts(now);
      const map = {};
      parts.forEach((p) => { map[p.type] = p.value; });
      const hr = map.hour === "24" ? "00" : map.hour;
      return new Date(`${map.year}-${map.month}-${map.day}T${hr}:${map.minute}:${map.second}`);
    } catch (_) {
      return now;
    }
  }

  function getLogicalDayKey(referenceDate) {
    const dt = referenceDate ? new Date(referenceDate) : getEffectiveNow();
    const rollover = Number(state.settings.rolloverHour ?? 3);
    const shifted = new Date(dt.getTime() - rollover * 3600 * 1000);
    const y = shifted.getFullYear();
    const m = String(shifted.getMonth() + 1).padStart(2, "0");
    const d = String(shifted.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getDayRecord(dayKey) {
    const key = dayKey || getLogicalDayKey();
    if (!state.days[key]) {
      state.days[key] = {
        date: key,
        scheduleId: state.activeScheduleId || null,
        dominoOffsetMins: 0,
        slotLogs: {}, // { slotId: { pct: 0..100, status: 'ontime'|'late'|'missed'|'exempt', ts } }
        phoneMins: 0,
        focusMins: 0,
        urgesDefeated: 0,
        tags: [],
        pow: [],
        note: "",
        frozenByShield: false
      };
    }
    return state.days[key];
  }

  /* ========================================================================
     3. SCHEDULE REGISTRY (ZERO-DEFAULT, BUILT-IN 20s & CUSTOM N-SESSIONS)
     ======================================================================== */
  function getAllSchedulesMap() {
    return Object.assign(
      {},
      global.COMEBACK_DATA.BUILT_IN_SCHEDULES,
      state.customSchedules || {}
    );
  }

  function getScheduleById(id) {
    if (!id) return null;
    const all = getAllSchedulesMap();
    return all[id] || null;
  }

  function getActiveSchedule() {
    if (!state.activeScheduleId) return null;
    return getScheduleById(state.activeScheduleId);
  }

  function activateSchedule(scheduleId) {
    if (!scheduleId) {
      state.activeScheduleId = null;
      saveState();
      return null;
    }
    const sched = getScheduleById(scheduleId);
    if (!sched) return null;
    state.activeScheduleId = sched.id;
    const today = getDayRecord();
    today.scheduleId = sched.id;
    saveState();
    return sched;
  }

  function deactivateSchedule() {
    state.activeScheduleId = null;
    saveState();
  }

  function saveCustomSchedule(scheduleObj) {
    const cleanSlots = (scheduleObj.slots || []).map((s, idx) => ({
      id: s.id || `cs_${Date.now()}_${idx + 1}`,
      start: s.start || "08:00",
      end: s.end || "09:00",
      title: String(s.title || `Session ${idx + 1}`).trim(),
      cat: s.cat || "Core Academics",
      weight: Math.max(0.1, Number(s.weight) || 1),
      minViable: String(s.minViable || `Complete core minimum block for Session ${idx + 1}`).trim()
    }));

    const id = scheduleObj.id || `custom_${Date.now()}`;
    const record = {
      id,
      name: String(scheduleObj.name || `Custom ${cleanSlots.length}-Session Routine`).trim(),
      archetype: scheduleObj.archetype || "college",
      builtin: false,
      description:
        scheduleObj.description ||
        `Custom ${cleanSlots.length}-session routine (${(1000 / Math.max(1, cleanSlots.length)).toFixed(2)} avg pts/session).`,
      slots: cleanSlots
    };

    state.customSchedules[id] = record;
    unlockBadge("b_custom_sched");
    saveState();
    return record;
  }

  function deleteCustomSchedule(id) {
    if (state.customSchedules[id]) {
      delete state.customSchedules[id];
      if (state.activeScheduleId === id) {
        state.activeScheduleId = null;
      }
      saveState();
      return true;
    }
    return false;
  }

  function addOrUpdateSlotInSchedule(scheduleId, slotData) {
    let target = getScheduleById(scheduleId);
    if (!target) return null;

    // If editing a built-in schedule, clone it automatically into an editable custom schedule
    if (target.builtin) {
      const cloned = saveCustomSchedule({
        name: `${target.name.replace(/\s*\(\d+\s*Sessions\)/i, "")} (Customized)`,
        archetype: target.archetype,
        slots: JSON.parse(JSON.stringify(target.slots))
      });
      state.activeScheduleId = cloned.id;
      target = cloned;
    }

    const idx = target.slots.findIndex((s) => s.id === slotData.id);
    if (idx >= 0) {
      target.slots[idx] = Object.assign({}, target.slots[idx], slotData);
    } else {
      target.slots.push(
        Object.assign(
          {
            id: `slot_${Date.now()}`,
            weight: 1,
            minViable: "Complete 15-min minimum viable core"
          },
          slotData
        )
      );
    }
    target.slots.sort((a, b) => a.start.localeCompare(b.start));
    saveState();
    return target;
  }

  function removeSlotFromSchedule(scheduleId, slotId) {
    let target = getScheduleById(scheduleId);
    if (!target) return null;
    if (target.builtin) {
      const cloned = saveCustomSchedule({
        name: `${target.name.replace(/\s*\(\d+\s*Sessions\)/i, "")} (Customized)`,
        archetype: target.archetype,
        slots: JSON.parse(JSON.stringify(target.slots))
      });
      state.activeScheduleId = cloned.id;
      target = cloned;
    }
    target.slots = target.slots.filter((s) => s.id !== slotId);
    saveState();
    return target;
  }

  /* ========================================================================
     4. DYNAMIC N-SESSION PROPORTIONAL SCORING ENGINE (NORMALIZED TO 1000 PTS)
        - Handles 20 sessions (50 pts each), 17 sessions (58.82 pts each),
          22 sessions (45.45 pts each), 30 sessions (33.33 pts each), or any N!
        - Respects custom relative weights & exempt slots automatically.
     ======================================================================== */
  function computeDayScore(dayKey) {
    const key = dayKey || getLogicalDayKey();
    const day = getDayRecord(key);
    const schedId = day.scheduleId || state.activeScheduleId;
    const sched = getScheduleById(schedId);

    const phoneCap = Math.max(15, Number(state.settings.phoneCapMins) || 180);
    const phoneMins = Math.max(0, Number(day.phoneMins) || 0);
    const overMins = Math.max(0, phoneMins - phoneCap);
    // Every 15 minutes over the 180m recreational phone cap deducts 25 normalized points (capped at -250 pts)
    const phonePenalty = overMins > 0 ? Math.min(250, Math.round((overMins / 15) * 25)) : 0;

    if (!sched || !Array.isArray(sched.slots) || sched.slots.length === 0) {
      // Unscheduled Free-Form Execution Score (derived from Focus Mins + Proof-of-Work)
      const focusPts = Math.min(700, (day.focusMins || 0) * 4);
      const powPts = Math.min(300, (day.pow ? day.pow.length : 0) * 100);
      const rawUnsched = Math.max(0, Math.min(1000, focusPts + powPts - phonePenalty));
      return {
        hasSchedule: false,
        scheduleName: "No Schedule Active",
        totalSessions: 0,
        activeSessions: 0,
        completedCount: 0,
        avgPtsPerSession: 0,
        earnedRawPts: focusPts + powPts,
        phonePenalty,
        finalPts: rawUnsched,
        pct: Math.round(rawUnsched / 10),
        slotBreakdown: []
      };
    }

    const totalSessions = sched.slots.length;
    let totalActiveWeight = 0;
    let earnedWeight = 0;
    let completedCount = 0;

    sched.slots.forEach((slot) => {
      const log = day.slotLogs[slot.id];
      const w = Math.max(0.1, Number(slot.weight) || 1);
      if (log && log.status === "exempt") {
        // Exempt slots redistribute their 1,000-pt share across remaining active slots
        return;
      }
      totalActiveWeight += w;
      const pct = log ? Math.max(0, Math.min(100, Number(log.pct) || 0)) : 0;
      if (pct > 0) completedCount += 1;
      earnedWeight += w * (pct / 100);
    });

    const scaleFactor = totalActiveWeight > 0 ? 1000 / totalActiveWeight : 0;
    const earnedRawPts = Math.round(earnedWeight * scaleFactor);
    const finalPts = Math.max(0, Math.min(1000, earnedRawPts - phonePenalty));
    const pct = Math.round((finalPts / 1000) * 100);
    const avgPtsPerSession = totalSessions > 0 ? Number((1000 / totalSessions).toFixed(2)) : 0;

    const slotBreakdown = sched.slots.map((slot) => {
      const log = day.slotLogs[slot.id];
      const w = Math.max(0.1, Number(slot.weight) || 1);
      const maxPts = log && log.status === "exempt" ? 0 : Number((w * scaleFactor).toFixed(1));
      const creditPct = log ? Number(log.pct) || 0 : 0;
      const earnedPts = Number(((maxPts * creditPct) / 100).toFixed(1));
      return {
        slot,
        maxPts,
        creditPct,
        earnedPts,
        status: log ? log.status : "pending"
      };
    });

    return {
      hasSchedule: true,
      scheduleId: sched.id,
      scheduleName: sched.name,
      totalSessions,
      activeSessions: sched.slots.filter((s) => !(day.slotLogs[s.id] && day.slotLogs[s.id].status === "exempt")).length,
      completedCount,
      avgPtsPerSession,
      earnedRawPts,
      phonePenalty,
      finalPts,
      pct,
      slotBreakdown
    };
  }

  /* ========================================================================
     5. LOGGING ACTIONS (SLOTS, XP, FOCUS, URGES, PROOF-OF-WORK, STREAKS)
     ======================================================================== */
  function logSlotExecution(slotId, pct, status, dayKey) {
    const key = dayKey || getLogicalDayKey();
    const day = getDayRecord(key);
    if (state.activeScheduleId && !day.scheduleId) {
      day.scheduleId = state.activeScheduleId;
    }
    const clampedPct = Math.max(0, Math.min(100, Number(pct) || 0));
    const resolvedStatus =
      status ||
      (clampedPct === 100 ? "ontime" : clampedPct > 0 ? "late" : "missed");

    const prev = day.slotLogs[slotId];
    day.slotLogs[slotId] = {
      pct: clampedPct,
      status: resolvedStatus,
      ts: Date.now()
    };

    if (!prev && clampedPct > 0) {
      addXp(Math.round((clampedPct / 100) * 20));
      unlockBadge("b_first_step");
    }

    const score = computeDayScore(key);
    if (score.finalPts >= 950) {
      unlockBadge("b_perfect_day");
    }

    recalculateStreaksAndShields();
    saveState();
    return score;
  }

  function clearSlotLog(slotId, dayKey) {
    const day = getDayRecord(dayKey);
    delete day.slotLogs[slotId];
    saveState();
    return computeDayScore(dayKey);
  }

  function addXp(amount) {
    const delta = Math.max(0, Math.round(Number(amount) || 0));
    state.xp = (state.xp || 0) + delta;
    saveState();
    return state.xp;
  }

  function getRankInfo() {
    const ladder = global.COMEBACK_DATA.RANK_LADDER;
    let current = ladder[0];
    let next = ladder[1] || null;
    for (let i = 0; i < ladder.length; i++) {
      if (state.xp >= ladder[i].minXp) {
        current = ladder[i];
        next = ladder[i + 1] || null;
      }
    }
    const progressPct = next
      ? Math.min(100, Math.round(((state.xp - current.minXp) / (next.minXp - current.minXp)) * 100))
      : 100;
    return { current, next, progressPct, xp: state.xp };
  }

  function logFocusSession(minutes, purityPct, boundSlotId) {
    const mins = Math.max(1, Math.round(Number(minutes) || 0));
    const purity = Math.max(10, Math.min(100, Number(purityPct) || 100));
    const day = getDayRecord();
    day.focusMins = (day.focusMins || 0) + mins;
    state.totalFocusMins = (state.totalFocusMins || 0) + mins;

    const xpEarned = Math.max(5, Math.round(mins * (purity / 100)));
    addXp(xpEarned);
    unlockBadge("b_first_step");
    if (day.focusMins >= 60) unlockBadge("b_focus_60");
    if (state.totalFocusMins >= 600) unlockBadge("b_focus_10h");
    if (state.totalFocusMins >= 3000) unlockBadge("b_focus_50h");

    if (boundSlotId) {
      const credit = purity >= 85 ? 100 : Math.max(50, purity);
      logSlotExecution(boundSlotId, credit, credit === 100 ? "ontime" : "late");
    }

    recalculateStreaksAndShields();
    saveState();
    return { mins, xpEarned, totalToday: day.focusMins };
  }

  function logUrgeDefeated() {
    const day = getDayRecord();
    day.urgesDefeated = (day.urgesDefeated || 0) + 1;
    state.totalUrgesDefeated = (state.totalUrgesDefeated || 0) + 1;
    addXp(25);
    unlockBadge("b_urge_1");
    if (state.totalUrgesDefeated >= 25) unlockBadge("b_urge_25");
    saveState();
    return state.totalUrgesDefeated;
  }

  function logProofOfWork(title, link, autoCreateCard) {
    const day = getDayRecord();
    const item = {
      id: `pow_${Date.now()}`,
      title: String(title || "").trim(),
      link: String(link || "").trim(),
      ts: Date.now()
    };
    if (!Array.isArray(day.pow)) day.pow = [];
    day.pow.unshift(item);
    addXp(30);
    unlockBadge("b_pow_1");

    const totalPow = Object.values(state.days).reduce(
      (acc, d) => acc + (Array.isArray(d.pow) ? d.pow.length : 0),
      0
    );
    if (totalPow >= 20) unlockBadge("b_pow_20");

    if (autoCreateCard && item.title) {
      addSm2Card(
        "Proof-of-Work Recall",
        `Explain the key architecture, edge cases, and complexity of: ${item.title}`,
        item.link ? `Reference Artifact: ${item.link}` : "Recall implementation steps, bottlenecks, and test cases from memory.",
        false
      );
    }

    saveState();
    return item;
  }

  function setDailyPhoneMins(mins) {
    const day = getDayRecord();
    day.phoneMins = Math.max(0, Math.min(1440, Math.round(Number(mins) || 0)));
    recalculateStreaksAndShields();
    saveState();
    return computeDayScore();
  }

  function toggleDailyTag(tag) {
    const day = getDayRecord();
    if (!Array.isArray(day.tags)) day.tags = [];
    const idx = day.tags.indexOf(tag);
    if (idx >= 0) day.tags.splice(idx, 1);
    else day.tags.push(tag);
    saveState();
    return day.tags;
  }

  function setDailyNote(noteText) {
    const day = getDayRecord();
    day.note = String(noteText || "").trim();
    saveState();
  }

  function setDominoOffset(mins) {
    const day = getDayRecord();
    day.dominoOffsetMins = Math.max(0, Math.min(240, Number(mins) || 0));
    saveState();
    return day.dominoOffsetMins;
  }

  /* ========================================================================
     6. STREAKS, CRYO SHIELDS & 30-DAY INTEGRITY ENGINE
     ======================================================================== */
  function recalculateStreaksAndShields() {
    const todayKey = getLogicalDayKey();
    let currentStreak = 0;
    let bestStreak = 0;
    let running = 0;
    let cleanPhoneDays = 0;
    const phoneCap = Number(state.settings.phoneCapMins) || 180;

    // Walk last 365 days chronologically
    for (let i = 364; i >= 0; i--) {
      const k = getOffsetDateISO(-i);
      const day = state.days[k];
      if (!day) {
        if (k !== todayKey) running = 0;
        continue;
      }
      const sc = computeDayScore(k);
      if ((day.phoneMins || 0) <= phoneCap && (sc.pct > 0 || (day.focusMins || 0) > 0)) {
        cleanPhoneDays += 1;
      }
      if (sc.pct >= 75 || day.frozenByShield) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else if (k !== todayKey) {
        running = 0;
      }
    }

    currentStreak = running;
    if (currentStreak >= 3) unlockBadge("b_streak_3");
    if (currentStreak >= 7) unlockBadge("b_streak_7");
    if (currentStreak >= 21) unlockBadge("b_streak_21");
    if (currentStreak >= 60) unlockBadge("b_streak_60");
    if (cleanPhoneDays >= 7) unlockBadge("b_phone_clean");

    // Award 1 Cryo Shield per 7-day milestone (max 4)
    const milestone = Math.floor(currentStreak / 7) * 7;
    if (milestone >= 7 && milestone > (state.lastShieldStreakMilestone || 0)) {
      state.cryoShields = Math.min(4, (state.cryoShields || 0) + 1);
      state.lastShieldStreakMilestone = milestone;
    }

    // 30-day rolling integrity
    let sum30 = 0;
    let active30 = 0;
    for (let i = 0; i < 30; i++) {
      const k = getOffsetDateISO(-i);
      if (state.days[k]) {
        sum30 += computeDayScore(k).pct;
        active30 += 1;
      }
    }
    const integrity30 = active30 > 0 ? Math.round(sum30 / active30) : 0;

    return {
      currentStreak,
      bestStreak,
      integrity30,
      cryoShields: state.cryoShields || 0
    };
  }

  function unlockBadge(badgeId) {
    if (!state.unlockedBadges) state.unlockedBadges = {};
    if (!state.unlockedBadges[badgeId]) {
      state.unlockedBadges[badgeId] = Date.now();
      saveState();
      return true;
    }
    return false;
  }

  /* ========================================================================
     7. SM-2 SPACED REPETITION ENGINE
     ======================================================================== */
  function addSm2Card(subject, front, back, isCode) {
    const card = {
      id: `sm2_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subject: String(subject || "General CS").trim(),
      isCode: Boolean(isCode),
      front: String(front || "").trim(),
      back: String(back || "").trim(),
      reps: 0,
      interval: 0,
      ease: 2.5,
      dueDate: getLogicalDayKey()
    };
    state.sm2Cards.unshift(card);
    saveState();
    return card;
  }

  function gradeSm2Card(cardId, quality) {
    // quality: 1 (Again), 2 (Hard), 3 (Good), 4 (Easy)
    const card = state.sm2Cards.find((c) => c.id === cardId);
    if (!card) return null;

    if (quality < 2) {
      card.reps = 0;
      card.interval = 1;
    } else {
      if (card.reps === 0) card.interval = 1;
      else if (card.reps === 1) card.interval = 6;
      else card.interval = Math.round(card.interval * card.ease);

      if (quality === 2) card.interval = Math.max(1, Math.round(card.interval * 0.8));
      if (quality === 4) card.interval = Math.round(card.interval * 1.3);
      card.reps += 1;
    }

    const qMapped = quality === 1 ? 1 : quality === 2 ? 3 : quality === 3 ? 4 : 5;
    card.ease = Math.max(
      1.3,
      Number((card.ease + (0.1 - (5 - qMapped) * (0.08 + (5 - qMapped) * 0.02))).toFixed(2))
    );
    card.dueDate = getOffsetDateISO(card.interval);

    state.totalSm2Reviews = (state.totalSm2Reviews || 0) + 1;
    addXp(10);
    if (state.totalSm2Reviews >= 25) unlockBadge("b_sm2_25");
    saveState();
    return card;
  }

  /* ========================================================================
     8. INDEXEDDB OFFLINE AUDIO VAULT
     ======================================================================== */
  function openAudioVaultDB() {
    return new Promise((resolve, reject) => {
      if (dbInstance) return resolve(dbInstance);
      if (!global.indexedDB) return reject(new Error("IndexedDB unavailable"));
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = (e) => {
        dbInstance = e.target.result;
        resolve(dbInstance);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function saveAudioTrackToVault(file) {
    const db = await openAudioVaultDB();
    const arrayBuf = await file.arrayBuffer();
    const track = {
      id: `trk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      type: file.type || "audio/mpeg",
      size: file.size,
      data: arrayBuf,
      addedAt: Date.now()
    };
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(track);
      tx.oncomplete = () => resolve(track);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function listAudioVaultTracks() {
    const db = await openAudioVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteAudioVaultTrack(id) {
    const db = await openAudioVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  /* ========================================================================
     9. DATA PORTABILITY (JSON v3/v5, CSV, MARKDOWN & DEMO SEED)
     ======================================================================== */
  function exportBackupJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importBackupJSON(rawString) {
    const parsed = JSON.parse(rawString);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid Comeback OS JSON structure");
    }
    const base = createDefaultState();
    state = Object.assign({}, base, parsed);
    state.settings = Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {});
    saveState();
    return state;
  }

  function exportTelemetryCSV() {
    const headers = ["Date", "Schedule", "ScorePct", "FinalPts", "FocusMins", "PhoneMins", "UrgesDefeated", "ProofOfWorkCount"];
    const rows = [headers.join(",")];
    Object.keys(state.days)
      .sort()
      .forEach((k) => {
        const d = state.days[k];
        const sc = computeDayScore(k);
        rows.push([
          k,
          `"${(sc.scheduleName || "Unscheduled").replace(/"/g, '""')}"`,
          sc.pct,
          sc.finalPts,
          d.focusMins || 0,
          d.phoneMins || 0,
          d.urgesDefeated || 0,
          Array.isArray(d.pow) ? d.pow.length : 0
        ].join(","));
      });
    return rows.join("\n");
  }

  function exportMarkdownDossier() {
    const rank = getRankInfo();
    const streaks = recalculateStreaksAndShields();
    const lines = [
      `# Comeback OS v5.0 — Operator Telemetry Dossier`,
      `- **Operator:** ${state.settings.operatorName}`,
      `- **Rank:** Level ${rank.current.level} ${rank.current.name} (${state.xp} XP)`,
      `- **Current Streak:** ${streaks.currentStreak}d (Peak: ${streaks.bestStreak}d)`,
      `- **Lifetime Deep Focus:** ${(state.totalFocusMins / 60).toFixed(1)} hours`,
      ``,
      `## Recent Execution Logs`
    ];
    Object.keys(state.days)
      .sort()
      .reverse()
      .slice(0, 14)
      .forEach((k) => {
        const d = state.days[k];
        const sc = computeDayScore(k);
        lines.push(`- **${k}**: ${sc.pct}% (${sc.finalPts}/1000 pts) · Focus ${d.focusMins || 0}m · Phone ${d.phoneMins || 0}m`);
      });
    return lines.join("\n");
  }

  function seedDemoData() {
    const sched = global.COMEBACK_DATA.BUILT_IN_SCHEDULES.college_20;
    for (let i = 1; i <= 30; i++) {
      const k = getOffsetDateISO(-i);
      const day = getDayRecord(k);
      day.scheduleId = "college_20";
      day.demo = true;
      day.focusMins = 90 + (i % 5) * 25;
      day.phoneMins = 85 + (i % 4) * 20;
      day.urgesDefeated = i % 3;
      day.tags = i % 2 === 0 ? ["#EarlyWake", "#DeepFlow"] : ["#CampusLab"];
      sched.slots.forEach((sl, idx) => {
        const hit = (i + idx) % 6 !== 0;
        day.slotLogs[sl.id] = {
          pct: hit ? 100 : 70,
          status: hit ? "ontime" : "late",
          ts: Date.now() - i * 86400000
        };
      });
    }
    state.xp = Math.max(state.xp, 2950);
    recalculateStreaksAndShields();
    saveState();
  }

  function clearDemoData() {
    Object.keys(state.days).forEach((k) => {
      if (state.days[k] && state.days[k].demo) delete state.days[k];
    });
    recalculateStreaksAndShields();
    saveState();
  }

  function factoryReset() {
    localStorage.removeItem(STORAGE_KEY);
    state = createDefaultState();
    saveState();
    return state;
  }

  global.ComebackStorage = {
    getState,
    saveState,
    updateSettings,
    getEffectiveNow,
    getLogicalDayKey,
    getOffsetDateISO,
    getDayRecord,
    getAllSchedulesMap,
    getScheduleById,
    getActiveSchedule,
    activateSchedule,
    deactivateSchedule,
    saveCustomSchedule,
    deleteCustomSchedule,
    addOrUpdateSlotInSchedule,
    removeSlotFromSchedule,
    computeDayScore,
    logSlotExecution,
    clearSlotLog,
    addXp,
    getRankInfo,
    logFocusSession,
    logUrgeDefeated,
    logProofOfWork,
    setDailyPhoneMins,
    toggleDailyTag,
    setDailyNote,
    setDominoOffset,
    recalculateStreaksAndShields,
    unlockBadge,
    addSm2Card,
    gradeSm2Card,
    saveAudioTrackToVault,
    listAudioVaultTracks,
    deleteAudioVaultTrack,
    exportBackupJSON,
    importBackupJSON,
    exportTelemetryCSV,
    exportMarkdownDossier,
    seedDemoData,
    clearDemoData,
    factoryReset
  };
})(window);
