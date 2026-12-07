/* ==========================================================================
   COMEBACK OS v4.5 — CORE ENGINE, MISSION, LAUNCHER & EXPLORE (APP.JS)
   ========================================================================== */

let activeTab = "launcher";
let activeCat = "All";
let activePlaylistTopic = "All";
let activeExploreSub = "resources";
let calYear = getISTParts().y;
let calMonth = getISTParts().m - 1;
let submitForYesterday = false;
let selectedSubmitTags = [];
let activePowSlotId = null;
let toastTimer = null;
let urgeInt = null;
let quoteDeck = [];

/* ==========================================================================
   GLOBAL UI HELPERS (TOAST, MODALS, TABS, THEME, CONTRAST, TOPBAR)
   ========================================================================== */
function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("hidden");
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("hidden");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function switchTab(tab) {
  if (typeof playTap === "function") playTap();
  window.ComebackBridge.haptic(8);
  activeTab = tab;

  document.querySelectorAll(".tab-view").forEach(v => v.classList.add("hidden"));
  const target = document.getElementById("tab-" + tab);
  if (target) target.classList.remove("hidden");

  document.querySelectorAll(".nav-item, .bnav-item").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });

  const fabNow = document.getElementById("btnJumpNow");
  if (fabNow) fabNow.classList.toggle("hidden", tab !== "mission");

  if (tab === "launcher") renderLauncher();
  if (tab === "mission") renderMission();
  if (tab === "telemetry" && typeof renderTelemetry === "function") renderTelemetry();
  if (tab === "explore") renderExplore();
  if (tab === "vault") renderVault();
}

function setTheme(themeName) {
  state.theme = themeName || "aurora";
  document.documentElement.setAttribute("data-theme", state.theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", state.theme === "oled" ? "#000000" : "#07080A");
  document.querySelectorAll("[data-theme-pick]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.themePick === state.theme);
  });
  saveState();
  if (typeof playTap === "function") playTap();
}

function setContrast(val) {
  const num = Math.min(100, Math.max(30, Number(val) || 65));
  state.contrast = num;
  document.documentElement.style.setProperty("--contrast-mult", (num / 100).toFixed(2));
  const range = document.getElementById("contrastRange");
  const lbl = document.getElementById("contrastVal");
  if (range) range.value = num;
  if (lbl) lbl.textContent = num + "%";
  saveState();
}

function toggleSfx() {
  state.sfx = !state.sfx;
  const btn = document.getElementById("btnSound");
  if (btn) btn.classList.toggle("on", state.sfx);
  saveState();
  if (state.sfx && typeof playTap === "function") playTap();
  showToast(state.sfx ? "Sound & Haptics ON" : "Sound & Haptics OFF");
}

function toggleMasterAlarms() {
  state.alarmsOn = !state.alarmsOn;
  const btn = document.getElementById("btnAlarms");
  if (btn) btn.classList.toggle("on", state.alarmsOn);
  saveState();
  if (typeof playTap === "function") playTap();
  showToast(state.alarmsOn ? "Master Session Alarms ON" : "Master Session Alarms OFF");
}

async function toggleWakeLock() {
  const btn = document.getElementById("btnWake");
  if (window.ComebackBridge.isWakeActive()) {
    await window.ComebackBridge.releaseWakeLock();
    if (btn) btn.classList.remove("on");
    showToast("Screen Wake Lock OFF");
  } else {
    const ok = await window.ComebackBridge.requestWakeLock();
    if (btn) btn.classList.toggle("on", ok);
    showToast(ok ? "Screen Wake Lock ON" : "Wake Lock unsupported on this browser");
  }
}

/* ==========================================================================
   IST CLOCK & PURPOSE BANNER
   ========================================================================== */
function updateISTClock() {
  const ist = getISTParts();
  const el = document.getElementById("istClock");
  if (el) {
    el.textContent = `${String(ist.h).padStart(2, "0")}:${String(ist.min).padStart(2, "0")}:${String(ist.sec).padStart(2, "0")} IST`;
  }
  if (typeof checkScheduledAlarms === "function") checkScheduledAlarms(ist);
}

function shufflePurposeBanner() {
  const track = document.getElementById("purposeTrack");
  if (!track) return;
  const pool = [...QUOTES].sort(() => Math.random() - 0.5).slice(0, 6);
  track.innerHTML = pool.map(q =>
    `<div class="p-slide"><span class="p-tag">Pillar</span><span class="p-text">${escapeHtml(q)}</span></div>`
  ).join("");
}

/* ==========================================================================
   SCORING ENGINE (FROZEN BREAKS, +0.5/30m PRODUCTIVE, PROPORTIONAL LATE)
   ========================================================================== */
function calcProductive(mode, slot) {
  const pd = state.productiveData[mode][slot.id] || {};
  const endStr = pd.actualEnd || minsToHHMM(slot.e + 30);
  let actEnd = hhmmToMins(endStr);
  if (actEnd < slot.e && slot.e >= 1200 && actEnd <= 360) actEnd += 1440;
  const extraMins = Math.min(slot.beforeBreakMins || 0, Math.max(0, actEnd - slot.e));
  const bonusPoints = Number(((extraMins / 30) * 0.5).toFixed(2));
  const slotPoints = Number((4 + bonusPoints).toFixed(2));
  const res = { actualEnd: endStr, extraMins, bonusPoints, slotPoints };
  state.productiveData[mode][slot.id] = res;
  return res;
}

function getDefaultLateTimes(slot) {
  const defaultStart = minsToHHMM(slot.s + 15);
  const defaultEnd = slot.single ? defaultStart : minsToHHMM(slot.e);
  return { start: defaultStart, end: defaultEnd };
}

function calcSlotScore(mode, slot) {
  if (slot.frozenBreak) return 4;
  const st = state.drafts[mode][slot.id];
  if (!st) return 0;
  if (st === "Productive") return calcProductive(mode, slot).slotPoints;
  if (st === "On time") return 4;
  if (st === "Partial") return 2;
  if (st === "Tried & failed") return 1;
  if (st === "Skipped") return 0;
  if (st === "Late") {
    const def = getDefaultLateTimes(slot);
    const lt = state.lateTimes[mode][slot.id] || def;
    if (slot.single) {
      let act = hhmmToMins(lt.start || def.start);
      const sched = slot.s;
      if (sched >= 1200 && act <= 360) act += 1440;
      const lateMins = Math.max(0, act - sched);
      return Number(Math.max(0, 3 - Math.floor(lateMins / 15) * 0.5).toFixed(2));
    } else {
      const schedDur = Math.max(1, slot.e - slot.s);
      const actS = hhmmToMins(lt.start || def.start);
      let actE = hhmmToMins(lt.end || def.end);
      if (actE < actS) actE += 1440;
      const actualDur = Math.max(0, actE - actS);
      const overrunMins = Math.max(0, actE - slot.e);
      const coverage = Math.min(1, actualDur / schedDur);
      const overrunPenalty = (overrunMins / schedDur) * 0.5;
      return Number(Math.max(0, 3 * (coverage - overrunPenalty)).toFixed(2));
    }
  }
  return 0;
}

function getModeTotals(mode) {
  const list = SCHEDULES[mode];
  const max = list.length * 4;
  let score = 0;
  let logged = 0;
  let hasSlip = false;
  list.forEach(s => {
    if (s.frozenBreak) {
      logged++;
      score += 4;
      return;
    }
    const st = state.drafts[mode][s.id];
    if (st) {
      logged++;
      score += calcSlotScore(mode, s);
      if (st === "Skipped" || st === "Tried & failed") hasSlip = true;
    }
  });
  score = Number(score.toFixed(2));
  const pct = Math.round((score / max) * 100);
  return { score, max, pct, logged, total: list.length, target: max * 0.75, hasSlip };
}

/* ==========================================================================
   ANIMATED COUNTERS, STATS & STREAK SHIELDS
   ========================================================================== */
function animateNum(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent, 10) || 0;
  if (start === target) { el.textContent = target; return; }
  const t0 = performance.now();
  const dur = 360;
  function step(now) {
    const p = Math.min(1, (now - t0) / dur);
    const ease = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(start + (target - start) * ease);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function computeStatsSummary() {
  const keys = Object.keys(state.history).sort();
  let good = 0, bad = 0, cur = 0, best = 0, focusMins = 0;
  keys.forEach(k => {
    const h = state.history[k];
    focusMins += Number(h.focusMins || 0);
    if ((h.pct || 0) >= 75) {
      good++;
      cur++;
      if (cur > best) best = cur;
    } else {
      bad++;
      if (!h.shieldUsed) cur = 0;
    }
  });
  return { good, bad, total: keys.length, cur, best, focusMins: focusMins + (state.focusMinsToday || 0) };
}

function recalculateStats() {
  const s = computeStatsSummary();
  animateNum("stGood", s.good);
  animateNum("stBad", s.bad);
  animateNum("stTotal", s.total);
  animateNum("stStreak", s.cur);
  animateNum("stBest", s.best);
  const shEl = document.getElementById("shieldCount");
  if (shEl) shEl.textContent = state.streakShields || 0;
}

/* ==========================================================================
   TAB 1: LAUNCHER, GRACE WINDOW, COUNTDOWNS & CALENDAR
   ========================================================================== */
function checkGraceWindowUI() {
  const banner = document.getElementById("graceBanner");
  if (!banner) return;
  banner.classList.toggle("hidden", !graceWindowActive);
  if (graceWindowActive) {
    const txt = document.getElementById("graceText");
    if (txt) txt.textContent = `Draft from ${state.draftDate} is still open before 2:00 AM IST. Submit it or roll over cleanly to today.`;
  }
}

function dismissGraceWindow() {
  rolloverDraftToToday();
  checkGraceWindowUI();
  refreshEntireApp();
  showToast("Fresh draft started for today");
}

function renderCountdowns() {
  const wrap = document.getElementById("countdownPills");
  if (!wrap) return;
  const todayMs = new Date(getISTParts().date + "T00:00:00").getTime();
  if (!state.countdowns.length) {
    wrap.innerHTML = `<span class="muted">No targets yet. Tap Manage to add Exam or Placement dates.</span>`;
    return;
  }
  wrap.innerHTML = state.countdowns.slice(0, 3).map(cd => {
    const targetMs = new Date(cd.date + "T00:00:00").getTime();
    const diff = Math.ceil((targetMs - todayMs) / 86400000);
    const label = diff > 0 ? `D-${diff}` : diff === 0 ? "TODAY" : `D+${Math.abs(diff)}`;
    return `<div class="cd-pill"><span>${escapeHtml(cd.title)}</span><span class="cd-days tnum">${label}</span></div>`;
  }).join("");
}

function openCountdownModal() {
  renderCountdownManageList();
  openModal("countdownModal");
}

function renderCountdownManageList() {
  const list = document.getElementById("cdManageList");
  if (!list) return;
  if (!state.countdowns.length) {
    list.innerHTML = `<div class="muted">No countdowns configured.</div>`;
    return;
  }
  list.innerHTML = state.countdowns.map(cd => `
    <div class="music-item">
      <div><strong>${escapeHtml(cd.title)}</strong> <span class="muted tnum">(${cd.date})</span></div>
      <button class="btn btn-xs btn-danger-soft" onclick="deleteCountdown('${cd.id}')">Remove</button>
    </div>
  `).join("");
}

function addCountdown() {
  const tEl = document.getElementById("cdTitleInput");
  const dEl = document.getElementById("cdDateInput");
  const title = (tEl ? tEl.value : "").trim();
  const date = dEl ? dEl.value : "";
  if (!title || !date) { showToast("Enter both title and target date"); return; }
  state.countdowns.push({ id: "cd_" + Date.now(), title, date });
  saveState();
  if (tEl) tEl.value = "";
  if (dEl) dEl.value = "";
  renderCountdowns();
  renderCountdownManageList();
  showToast("Countdown added");
}

function deleteCountdown(id) {
  state.countdowns = state.countdowns.filter(c => c.id !== id);
  saveState();
  renderCountdowns();
  renderCountdownManageList();
}

function renderLauncher() {
  checkGraceWindowUI();
  renderCountdowns();
  const hT = getModeTotals("holiday");
  const cT = getModeTotals("college");
  const hPill = document.getElementById("draftPillHoliday");
  const cPill = document.getElementById("draftPillCollege");
  if (hPill) hPill.textContent = `${hT.logged}/${hT.total} logged`;
  if (cPill) cPill.textContent = `${cT.logged}/${cT.total} logged`;
  renderCalendar();
}

function shiftCal(d) {
  calMonth += d;
  if (calMonth < 0) { calMonth = 11; calYear--; }
  if (calMonth > 11) { calMonth = 0; calYear++; }
  renderCalendar();
}

function renderCalendar() {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const titleEl = document.getElementById("calTitle");
  if (titleEl) titleEl.textContent = `${months[calMonth]} ${calYear}`;
  const grid = document.getElementById("calGrid");
  if (!grid) return;

  const dows = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  let html = dows.map(d => `<div class="cal-dow">${d}</div>`).join("");
  const first = new Date(calYear, calMonth, 1).getDay();
  const days = new Date(calYear, calMonth + 1, 0).getDate();
  const today = getISTParts().date;

  for (let i = 0; i < first; i++) html += `<div></div>`;
  for (let d = 1; d <= days; d++) {
    const key = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const rec = state.history[key];
    let cls = "cal-cell", badge = "";
    if (key === today) cls += " today";
    if (rec) {
      cls += rec.pct >= 75 ? " good" : " bad";
      badge = `<span class="cal-badge">${rec.mode === "college" ? "C" : "H"}</span><span style="font-size:10px" class="tnum">${rec.pct}%</span>`;
    } else if (key < today) {
      cls += " na";
      badge = `<span style="font-size:9px">N/A</span>`;
    }
    html += `<button class="${cls}" onclick="inspectDate('${key}')"><span>${d}</span>${badge}</button>`;
  }
  grid.innerHTML = html;
}

function inspectDate(key) {
  const title = document.getElementById("dateModalTitle");
  const body = document.getElementById("dateModalBody");
  if (!title || !body) return;
  title.textContent = `Day Log — ${key}`;
  const rec = state.history[key];
  if (!rec) {
    body.innerHTML = `<p class="muted">No submission recorded for ${key}. Unlogged days preserve your streak as N/A.</p>`;
  } else {
    const statusBadge = rec.pct >= 75
      ? `<span class="pill c-em">Good Day (≥75%)</span>`
      : rec.shieldUsed
        ? `<span class="pill c-amb">Shielded (&lt;75% Streak Frozen)</span>`
        : `<span class="pill c-red">Bad Day (&lt;75%)</span>`;
    const tagsHtml = (rec.tags && rec.tags.length)
      ? `<div class="chip-row mt-8">${rec.tags.map(t => `<span class="pill">${escapeHtml(t)}</span>`).join("")}</div>`
      : "";
    const powEntries = Object.values(rec.proofOfWork || {}).filter(Boolean);
    const powHtml = powEntries.length
      ? `<div class="mt-8"><strong>Proof of Work:</strong>${powEntries.map(p => `<div class="pow-tag mt-4">${escapeHtml(p)}</div>`).join("")}</div>`
      : "";
    body.innerHTML = `
      <div class="btn-row">${statusBadge}<span class="pill">${rec.mode === "college" ? "College Mode" : "Holiday Mode"}</span><span class="pill tnum">${rec.score} / ${rec.max} pts (${rec.pct}%)</span></div>
      <div class="muted tnum">Focus Studio: ${rec.focusMins || 0} mins • Urges Resisted: ${rec.urgesResisted || 0}</div>
      ${rec.note ? `<div class="quote-item">"${escapeHtml(rec.note)}"</div>` : `<div class="muted">No reflection note logged.</div>`}
      ${tagsHtml}
      ${powHtml}
    `;
  }
  openModal("dateModal");
}

/* ==========================================================================
   TAB 2: MISSION ENGINE (20 SLOTS, SWIPE-TO-LOG, PROOF OF WORK, SUBMIT)
   ========================================================================== */
function openMode(mode) {
  if (typeof playTap === "function") playTap();
  state.activeMode = mode;
  activeCat = "All";
  saveState();
  switchTab("mission");
}

function switchMode() {
  if (typeof playTap === "function") playTap();
  state.activeMode = state.activeMode === "holiday" ? "college" : "holiday";
  activeCat = "All";
  saveState();
  renderMission();
}

function getNowSlotId(mode) {
  const ist = getISTParts();
  const nowM = ist.h * 60 + ist.min;
  if (nowM >= 320 && nowM <= 332) return 1; // Wake up (5:20–5:32 AM)
  if (nowM >= 1410) return 20;              // Sleep (11:30–11:59 PM)
  const list = SCHEDULES[mode];
  for (const s of list) {
    if (!s.single && nowM >= s.s && nowM < s.e) return s.id;
  }
  return null;
}

function updateAdaptiveAura(totals) {
  document.body.classList.remove("aura-good", "aura-warn", "aura-risk");
  const pill = document.getElementById("hudReadinessPill");
  const remainingSlots = totals.total - totals.logged;
  const maxPossible = totals.score + remainingSlots * 4;
  if (totals.pct >= 75) {
    document.body.classList.add("aura-good");
    if (pill) { pill.textContent = "Target Locked"; pill.className = "pill tnum c-em"; }
  } else if (maxPossible < totals.target) {
    document.body.classList.add("aura-risk");
    if (pill) { pill.textContent = "Recovery Mode"; pill.className = "pill tnum c-red"; }
  } else if (maxPossible - totals.target < 6) {
    document.body.classList.add("aura-warn");
    if (pill) { pill.textContent = "Tight Buffer"; pill.className = "pill tnum c-amb"; }
  } else {
    if (pill) { pill.textContent = "On Track"; pill.className = "pill tnum c-sky"; }
  }
}

function renderMission() {
  const mode = state.activeMode;
  const list = SCHEDULES[mode];
  const totals = getModeTotals(mode);
  const nowId = getNowSlotId(mode);

  const hudMode = document.getElementById("hudModeLbl");
  const hudPct = document.getElementById("hudPct");
  const hudScore = document.getElementById("hudScore");
  const hudLogged = document.getElementById("hudLogged");
  const hudTarget = document.getElementById("hudTargetNote");
  const ring = document.getElementById("hudRingProgress");
  const slipBanner = document.getElementById("slipBanner");
  const quickBtn = document.getElementById("btnQuickPills");
  const urgeCount = document.getElementById("urgesCount");

  if (hudMode) hudMode.textContent = mode === "college" ? "College Mode" : "Holiday Mode";
  if (hudPct) hudPct.textContent = `${totals.pct}%`;
  if (hudScore) hudScore.textContent = `${totals.score} / ${totals.max} pts`;
  if (hudLogged) hudLogged.textContent = `${totals.logged}/${totals.total} slots`;
  if (hudTarget) {
    const need = Math.max(0, Number((totals.target - totals.score).toFixed(2)));
    hudTarget.textContent = need === 0 ? "✓ 75% Cleared" : `Need ${need} pts`;
    hudTarget.className = need === 0 ? "c-em" : "c-amb";
  }
  if (ring) {
    const circ = 169.65;
    const clamped = Math.min(100, Math.max(0, totals.pct));
    ring.style.strokeDashoffset = (circ - (clamped / 100) * circ).toFixed(2);
    ring.style.stroke = totals.pct >= 75 ? "var(--em)" : "var(--accent)";
  }
  if (slipBanner) slipBanner.classList.toggle("hidden", !totals.hasSlip);
  if (quickBtn) quickBtn.classList.toggle("btn-accent", !!state.quickPills);
  if (urgeCount) urgeCount.textContent = state.urgesResisted || 0;

  updateAdaptiveAura(totals);

  // Category Chips
    const cats = ["All", "Academics / DSA", "Career Skills", "Health & Routine", "Break"];
  const chipWrap = document.getElementById("catChips");
  if (chipWrap) {
    chipWrap.innerHTML = cats.map(c =>
      `<button class="chip ${activeCat === c ? "active" : ""}" onclick="setMissionCat('${c}')">${c}</button>`
    ).join("");
  }

  // Render 20-Slot Cards
  const slotWrap = document.getElementById("slotList");
  if (!slotWrap) return;
  const filtered = activeCat === "All" ? list : list.filter(s => s.c === activeCat);

  slotWrap.innerHTML = filtered.map(slot => {
    const isLive = slot.id === nowId;
    const st = state.drafts[mode][slot.id] || "";
    const pts = calcSlotScore(mode, slot);
    const bellOn = state.slotBells[mode][slot.id] !== false;
    const powTxt = (state.proofOfWork[mode] && state.proofOfWork[mode][slot.id]) || "";

    let controlsHtml = "";
    if (slot.frozenBreak) {
      controlsHtml = `<span class="frozen-pill">Auto-Credited • 4 pts (Frozen)</span>`;
    } else {
      const opts = slot.twoOpt
        ? ["On time", "Late"]
        : slot.beforeBreakMins
          ? ["Productive", "On time", "Late", "Partial", "Tried & failed", "Skipped"]
          : ["On time", "Late", "Partial", "Tried & failed", "Skipped"];

      if (state.quickPills) {
        controlsHtml = `<div class="quick-pills">${opts.map(o => {
          const activeCls = st === o ? getPillActiveClass(o) : "";
          const lbl = o === "Productive" ? "Productive (+Bonus)" : o;
          return `<button class="q-pill ${activeCls}" onclick="setSlotStatus(${slot.id}, '${o}')">${lbl}</button>`;
        }).join("")}</div>`;
        
      } else {
        controlsHtml = `
          <select class="input slot-select" onchange="setSlotStatus(${slot.id}, this.value)" oninput="setSlotStatus(${slot.id}, this.value)">
            <option value="">-- Mark Status --</option>
            ${opts.map(o => `<option value="${o}" ${st === o ? "selected" : ""}>${o === "Productive" ? "Productive (+Bonus)" : o}</option>`).join("")}
          </select>
        `;
      }
    }

    // Late Time Drawer
    let drawerHtml = "";
    if (!slot.frozenBreak && st === "Late") {
      const def = getDefaultLateTimes(slot);
      const lt = state.lateTimes[mode][slot.id] || def;
      drawerHtml = `
        <div class="slot-drawer drawer-amb">
          <div class="drawer-row">
            <div class="drawer-field">
              <label>Actual Start</label>
              <input type="time" class="input tnum" value="${lt.start || def.start}" onchange="updateLateTime(${slot.id}, 'start', this.value)" />
            </div>
            ${!slot.single ? `
            <div class="drawer-field">
              <label>Actual End</label>
              <input type="time" class="input tnum" value="${lt.end || def.end}" onchange="updateLateTime(${slot.id}, 'end', this.value)" />
            </div>` : ""}
          </div>
          <div class="btn-row">
            <span class="muted tnum">Calculated: <b>${pts} / 3.00 pts</b></span>
            ${slot.id > 1 ? `<button class="btn btn-xs" onclick="applyPrevSlotRipple(${slot.id})">Start from prev slot end</button>` : ""}
          </div>
        </div>
      `;
    }

    // Productive Bonus Drawer
    if (!slot.frozenBreak && st === "Productive" && slot.beforeBreakMins) {
      const pd = calcProductive(mode, slot);
      drawerHtml = `
        <div class="slot-drawer drawer-prod">
          <div class="drawer-row">
            <div class="drawer-field">
              <label>Extended End Time (max +${slot.beforeBreakMins}m into Break)</label>
              <input type="time" class="input tnum" value="${pd.actualEnd}" onchange="updateProductiveEnd(${slot.id}, this.value)" />
            </div>
          </div>
          <div class="tnum c-sky" style="font-size:12px;">
            Productive (+${pd.extraMins}m • +${pd.bonusPoints} bonus = <b>${pd.slotPoints} pts</b>)
          </div>
        </div>
      `;
    }

    return `
      <article class="glass slot-card ${isLive ? "slot-live" : ""} ${slot.frozenBreak ? "slot-frozen" : ""}" id="slot-card-${slot.id}" data-slot-id="${slot.id}" data-frozen="${slot.frozenBreak ? "1" : "0"}">
        <div class="slot-top">
          <div class="slot-info">
            <div class="slot-time-row">
              <span class="slot-time tnum">${slot.t}</span>
              ${isLive ? `<span class="live-tag">LIVE</span>` : ""}
              <span class="slot-cat">${slot.c}</span>
            </div>
            <div class="slot-name">${slot.n}</div>
          </div>
          <div class="slot-tools">
            <span class="slot-pts tnum ${pts >= 4 ? "c-em" : pts > 0 ? "c-amb" : ""}">${pts} pts</span>
            ${slot.focus ? `
              <button class="icon-btn" onclick="openPowModal(${slot.id})" title="Log Proof of Work">
                <svg class="ic-xs" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              </button>
              <button class="btn btn-xs btn-accent" onclick="openFocusStudio(${slot.id})">Focus</button>
            ` : ""}
            <button class="icon-btn ${bellOn ? "on" : ""}" onclick="toggleSlotBell(${slot.id})" title="Toggle Slot Alarm">
              <svg class="ic-xs" viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            </button>
          </div>
        </div>
        <div class="slot-controls">${controlsHtml}</div>
        ${drawerHtml}
        ${powTxt ? `<div class="pow-tag">Proof: ${escapeHtml(powTxt)}</div>` : ""}
      </article>
    `;
  }).join("");

  attachSwipeHandlers();
}

function getPillActiveClass(opt) {
  if (opt === "On time") return "active-ontime";
  if (opt === "Productive") return "active-prod";
  if (opt === "Late") return "active-late";
  if (opt === "Partial") return "active-partial";
  if (opt === "Tried & failed") return "active-failed";
  if (opt === "Skipped") return "active-skipped";
  return "";
}

function setMissionCat(cat) {
  activeCat = cat;
  renderMission();
}

function setSlotStatus(id, status) {
  const mode = state.activeMode;
  const slot = SCHEDULES[mode].find(s => s.id === Number(id));
  if (!slot || slot.frozenBreak) return;

  if (!status) {
    delete state.drafts[mode][slot.id];
  } else {
    state.drafts[mode][slot.id] = status;
    if (status === "Late" && !state.lateTimes[mode][slot.id]) {
      state.lateTimes[mode][slot.id] = getDefaultLateTimes(slot);
    }
    if (status === "Productive") {
      calcProductive(mode, slot);
    }
  }
  saveState();
  if (typeof playTap === "function") playTap();
  window.ComebackBridge.haptic(10);
  renderMission();
  renderLauncher();
}

function updateLateTime(id, field, val) {
  const mode = state.activeMode;
  const slot = SCHEDULES[mode].find(s => s.id === id);
  if (!slot) return;
  if (!state.lateTimes[mode][id]) state.lateTimes[mode][id] = getDefaultLateTimes(slot);
  state.lateTimes[mode][id][field] = val;
  saveState();
  renderMission();
}

function applyPrevSlotRipple(id) {
  const mode = state.activeMode;
  const prev = SCHEDULES[mode].find(s => s.id === id - 1);
  if (!prev) return;
  const prevLate = state.lateTimes[mode][prev.id];
  const startStr = (prevLate && prevLate.end) ? prevLate.end : minsToHHMM(prev.e);
  updateLateTime(id, "start", startStr);
  showToast(`Start synced to ${startStr}`);
}

function updateProductiveEnd(id, val) {
  const mode = state.activeMode;
  const slot = SCHEDULES[mode].find(s => s.id === id);
  if (!slot) return;
  state.productiveData[mode][id] = Object.assign({}, state.productiveData[mode][id] || {}, { actualEnd: val });
  calcProductive(mode, slot);
  saveState();
  renderMission();
}

function toggleSlotBell(id) {
  const mode = state.activeMode;
  const cur = state.slotBells[mode][id] !== false;
  state.slotBells[mode][id] = !cur;
  saveState();
  if (typeof playTap === "function") playTap();
  renderMission();
}

function toggleQuickPills() {
  state.quickPills = !state.quickPills;
  saveState();
  renderMission();
}

function fillRemainingOnTime() {
  const mode = state.activeMode;
  SCHEDULES[mode].forEach(s => {
    if (!s.frozenBreak && !state.drafts[mode][s.id]) {
      state.drafts[mode][s.id] = "On time";
    }
  });
  saveState();
  if (typeof playMilestoneChime === "function") playMilestoneChime();
  renderMission();
  showToast("Filled remaining slots On Time");
}

function resetCurrentDraft() {
  const mode = state.activeMode;
  if (!confirm(`Reset all logged slots for ${mode} mode today?`)) return;
  state.drafts[mode] = {};
  state.lateTimes[mode] = {};
  state.productiveData[mode] = {};
  state.proofOfWork[mode] = {};
  saveState();
  renderMission();
  showToast("Draft cleared");
}

function jumpToNowSlot() {
  const id = getNowSlotId(state.activeMode);
  if (!id) { showToast("No active slot right now"); return; }
  activeCat = "All";
  renderMission();
  const el = document.getElementById("slot-card-" + id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
}

function attachSwipeHandlers() {
  document.querySelectorAll(".slot-card[data-frozen='0']").forEach(card => {
    let startX = 0, startY = 0;
    card.addEventListener("touchstart", e => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });

    card.addEventListener("touchend", e => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 68 && Math.abs(dy) < 42) {
        const slotId = Number(card.dataset.slotId);
        if (dx > 0) {
          setSlotStatus(slotId, "On time");
          showToast("Swiped → On time");
        } else {
          setSlotStatus(slotId, "Late");
          showToast("Swiped ← Late (set time)");
        }
      }
    }, { passive: true });
  });
}

/* ==========================================================================
   PROOF-OF-WORK MICRO-LOGGER & 10-SECOND URGE BREAKER
   ========================================================================== */
function openPowModal(slotId) {
  const mode = state.activeMode;
  const slot = SCHEDULES[mode].find(s => s.id === slotId);
  if (!slot) return;
  activePowSlotId = slotId;
  const lbl = document.getElementById("powSlotLabel");
  const inp = document.getElementById("powInput");
  const chk = document.getElementById("powAddSm2");
  if (lbl) lbl.textContent = `${slot.n} (${slot.t}) — Attach a concrete study artifact:`;
  if (inp) inp.value = (state.proofOfWork[mode] && state.proofOfWork[mode][slotId]) || "";
  if (chk) chk.checked = false;
  openModal("powModal");
}

function saveProofOfWork() {
  if (!activePowSlotId) return;
  const mode = state.activeMode;
  const inp = document.getElementById("powInput");
  const chk = document.getElementById("powAddSm2");
  const val = (inp ? inp.value : "").trim();
  if (!state.proofOfWork[mode]) state.proofOfWork[mode] = {};
  if (val) {
    state.proofOfWork[mode][activePowSlotId] = val;
    if (chk && chk.checked && typeof addSm2CardDirect === "function") {
      addSm2CardDirect(val, "DSA");
    }
  } else {
    delete state.proofOfWork[mode][activePowSlotId];
  }
  saveState();
  closeModal("powModal");
  renderMission();
  showToast(val ? "Proof of Work saved" : "Proof cleared");
}

function openUrgeBreaker() {
  if (typeof playTap === "function") playTap();
  let sec = 10;
  document.getElementById("urgeTimer").textContent = sec;
  document.getElementById("urgeMsg").textContent = "Take one slow breath. Reels give 15 seconds of dopamine and steal hours of self-respect.";
  openModal("urgeModal");
  clearInterval(urgeInt);
  urgeInt = setInterval(() => {
    sec--;
    document.getElementById("urgeTimer").textContent = Math.max(0, sec);
    if (sec <= 0) {
      clearInterval(urgeInt);
      state.urgesResisted = (state.urgesResisted || 0) + 1;
      saveState();
      const el = document.getElementById("urgesCount");
      if (el) el.textContent = state.urgesResisted;
      document.getElementById("urgeMsg").textContent = "✓ Urge broken. You stayed in control. Return to your current slot.";
      if (typeof playMilestoneChime === "function") playMilestoneChime();
    }
  }, 1000);
}

function closeUrgeBreaker() {
  clearInterval(urgeInt);
  closeModal("urgeModal");
}

/* ==========================================================================
   SUBMIT DAY MODAL (STREAK SHIELDS & LIFESTYLE CORRELATION TAGS)
   ========================================================================== */
function openSubmitModal(forYesterday = false) {
  submitForYesterday = Boolean(forYesterday);
  const targetDate = submitForYesterday ? state.draftDate : getISTParts().date;
  const mode = state.activeMode;
  const totals = getModeTotals(mode);

  const title = document.getElementById("submitModalTitle");
  const sum = document.getElementById("submitSummary");
  const shieldBox = document.getElementById("shieldOfferBox");
  const shieldChk = document.getElementById("useShieldCheck");
  const noteEl = document.getElementById("submitNote");

  if (title) title.textContent = `Submit Day — ${targetDate}`;
  if (sum) {
    sum.innerHTML = `
      <div>Mode: <b>${mode === "college" ? "College" : "Holiday"}</b> • Logged: <b>${totals.logged}/${totals.total}</b></div>
      <div>Score: <b class="${totals.pct >= 75 ? "c-em" : "c-red"}">${totals.score} / ${totals.max} pts (${totals.pct}%)</b></div>
      <div>Focus Today: <b>${state.focusMinsToday || 0} mins</b> • Urges Resisted: <b>${state.urgesResisted || 0}</b></div>
    `;
  }

  const canShield = totals.pct < 75 && (state.streakShields || 0) > 0;
  if (shieldBox) shieldBox.classList.toggle("hidden", !canShield);
  if (shieldChk) shieldChk.checked = false;

  const existing = state.history[targetDate];
  selectedSubmitTags = existing && Array.isArray(existing.tags) ? [...existing.tags] : [];
  if (noteEl) noteEl.value = existing ? (existing.note || "") : "";

  renderSubmitTags();
  openModal("submitModal");
}

function renderSubmitTags() {
  const wrap = document.getElementById("submitTags");
  if (!wrap) return;
  wrap.innerHTML = LIFESTYLE_TAGS.map(t => {
    const active = selectedSubmitTags.includes(t);
    return `<button type="button" class="chip ${active ? "active" : ""}" onclick="toggleSubmitTag('${t}')">${t}</button>`;
  }).join("");
}

function toggleSubmitTag(tag) {
  if (selectedSubmitTags.includes(tag)) {
    selectedSubmitTags = selectedSubmitTags.filter(t => t !== tag);
  } else {
    selectedSubmitTags.push(tag);
  }
  renderSubmitTags();
}

function confirmSubmitDay() {
  const mode = state.activeMode;
  const totals = getModeTotals(mode);
  const targetDate = submitForYesterday ? state.draftDate : getISTParts().date;
  const shieldChk = document.getElementById("useShieldCheck");
  const useShield = Boolean(shieldChk && shieldChk.checked && totals.pct < 75 && state.streakShields > 0);
  const note = (document.getElementById("submitNote")?.value || "").trim();

  if (useShield) state.streakShields = Math.max(0, state.streakShields - 1);

  const wasNewGood = (!state.history[targetDate] || state.history[targetDate].pct < 75) && totals.pct >= 75;

  state.history[targetDate] = {
    date: targetDate,
    mode,
    score: totals.score,
    max: totals.max,
    pct: totals.pct,
    passed: totals.pct >= 75,
    shieldUsed: useShield,
    note,
    tags: [...selectedSubmitTags],
    focusMins: state.focusMinsToday || 0,
    urgesResisted: state.urgesResisted || 0,
    entries: JSON.parse(JSON.stringify(state.drafts[mode] || {})),
    lateTimes: JSON.parse(JSON.stringify(state.lateTimes[mode] || {})),
    productiveData: JSON.parse(JSON.stringify(state.productiveData[mode] || {})),
    proofOfWork: JSON.parse(JSON.stringify(state.proofOfWork[mode] || {}))
  };

  if (wasNewGood) {
    const stats = computeStatsSummary();
    if (stats.cur > 0 && stats.cur % 7 === 0 && (state.streakShields || 0) < 2) {
      state.streakShields = (state.streakShields || 0) + 1;
      showToast("7-Day Streak! +1 Streak Shield Earned");
    }
  }

  if (submitForYesterday) {
    rolloverDraftToToday();
  } else {
    saveState();
  }

  closeModal("submitModal");
  if (typeof playMilestoneChime === "function") playMilestoneChime();
  refreshEntireApp();
  showToast(`Saved ${targetDate} (${totals.pct}%)`);
}

/* ==========================================================================
   TAB 4: EXPLORE (SMART PLAYLISTS, DEV.TO NEWS, INDIA OPPS, FREE BOOKS)
   ========================================================================== */
function switchExploreSub(sub) {
  activeExploreSub = sub;
  document.querySelectorAll("#tab-explore .subtab-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.sub === sub);
  });
  document.querySelectorAll(".exp-view").forEach(v => v.classList.add("hidden"));
  const target = document.getElementById("exp-" + sub);
  if (target) target.classList.remove("hidden");

  if (sub === "resources") { renderPlaylists(); loadTechNews(false); }
  if (sub === "sm2" && typeof renderSm2Queue === "function") renderSm2Queue();
  if (sub === "opps") renderIndiaOpps();
  if (sub === "books") renderBookPlatformButtons("");
}

function renderExplore() {
  switchExploreSub(activeExploreSub);
}

function renderPlaylists() {
  const q = (document.getElementById("plSearchInput")?.value || "").trim().toLowerCase();
  const chipsWrap = document.getElementById("plChips");
  if (chipsWrap) {
    chipsWrap.innerHTML = PLAYLIST_TOPICS.map(t =>
      `<button class="chip ${activePlaylistTopic === t ? "active" : ""}" onclick="setPlaylistTopic('${t}')">${t}</button>`
    ).join("");
  }

  const saved = state.settings.savedPlaylists || [];
  let list = CURATED_PLAYLISTS.filter(p => {
    if (activePlaylistTopic === "★ Saved Playlists" && !saved.includes(p.id)) return false;
    if (activePlaylistTopic !== "All" && activePlaylistTopic !== "★ Saved Playlists" && p.cat !== activePlaylistTopic) return false;
    if (q) {
      const hay = `${p.title} ${p.creator} ${p.cat} ${p.tags} ${p.best}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  const plWrap = document.getElementById("plList");
  if (plWrap) {
    if (!list.length) {
      plWrap.innerHTML = `<div class="muted">No curated match — use the Universal Live YouTube Playlist Search cards below.</div>`;
    } else {
      plWrap.innerHTML = list.map(p => {
        const isSaved = saved.includes(p.id);
        return `
          <div class="res-card">
            <div class="res-top">
              <div>
                <div class="res-title">${escapeHtml(p.title)}</div>
                <div class="muted">${escapeHtml(p.creator)} • ${escapeHtml(p.cat)}</div>
              </div>
              <button class="star-btn ${isSaved ? "saved" : ""}" onclick="toggleSavePlaylist('${p.id}')" title="Save Playlist">★</button>
            </div>
            <p class="muted">${escapeHtml(p.best)}</p>
            <a class="btn btn-xs btn-accent" href="${p.url}" target="_blank" rel="noopener">Open Playlist ↗</a>
          </div>
        `;
      }).join("");
    }
  }

  // Universal Playlist-Only Search Cards (&sp=EgIQAw%3D%3D)
  const uniWrap = document.getElementById("plUniversal");
  if (uniWrap) {
    const queryTerm = q || (activePlaylistTopic !== "All" && activePlaylistTopic !== "★ Saved Playlists" ? activePlaylistTopic : "DSA Java");
    const cards = [
      { t: "Best Complete Playlists", sub: `${queryTerm} full course`, q: `${queryTerm} complete full course` },
      { t: "Placement / Interview Playlists", sub: `${queryTerm} interview prep`, q: `${queryTerm} placement interview preparation` },
      { t: "One-Shot & Revision Playlists", sub: `${queryTerm} exam revision`, q: `${queryTerm} university exam revision` }
    ];
    uniWrap.innerHTML = cards.map(c => `
            <a class="res-card" href="https://www.youtube.com/results?search_query=${encodeURIComponent(c.q)}&sp=EgIQAw%3D%3D" target="_blank" rel="noopener">
        <div class="res-title">${c.t}</div>
        <div class="muted">${escapeHtml(c.sub)}</div>
        <span class="pill c-sky">YouTube Playlists Only ↗</span>
      </a>
    `).join("");
  }
}

function setPlaylistTopic(t) {
  activePlaylistTopic = t;
  renderPlaylists();
}

function clearPlaylistSearch() {
  const inp = document.getElementById("plSearchInput");
  if (inp) inp.value = "";
  activePlaylistTopic = "All";
  renderPlaylists();
}

function toggleSavePlaylist(id) {
  const arr = state.settings.savedPlaylists || [];
  if (arr.includes(id)) {
    state.settings.savedPlaylists = arr.filter(x => x !== id);
  } else {
    state.settings.savedPlaylists = [...arr, id];
  }
  saveState();
  renderPlaylists();
}

let techNewsLoaded = false;
async function loadTechNews(force = false) {
  const wrap = document.getElementById("techNewsList");
  if (!wrap || (techNewsLoaded && !force)) return;
  wrap.innerHTML = `<div class="muted">Fetching live engineering stories...</div>`;
  try {
    const res = await fetch("https://dev.to/api/articles?top=1&per_page=6");
    if (!res.ok) throw new Error("API error");
    const items = await res.json();
    techNewsLoaded = true;
    wrap.innerHTML = items.map(a => `
      <a class="res-card" href="${a.url}" target="_blank" rel="noopener">
        <div class="res-title">${escapeHtml(a.title)}</div>
        <div class="muted">${escapeHtml(a.user?.name || "Dev.to")} • ${a.reading_time_minutes || 3} min read</div>
      </a>
    `).join("");
  } catch (e) {
    wrap.innerHTML = `<div class="muted">Offline or API blocked. Reconnect and tap Refresh to load today's engineering feed.</div>`;
  }
}

function renderIndiaOpps() {
  const dEl = document.getElementById("oppsDate");
  if (dEl) dEl.textContent = `${getISTParts().date} IST`;
  const wrap = document.getElementById("oppsList");
  if (!wrap) return;
  wrap.innerHTML = INDIA_OPPORTUNITIES.map(sec => `
    <div>
      <div class="opps-sec-title">${escapeHtml(sec.sec)}</div>
      <div class="card-grid">
        ${sec.items.map(it => `
          <a class="res-card" href="${it.url}" target="_blank" rel="noopener">
            <div class="res-title">${escapeHtml(it.n)}</div>
            <div class="muted">${escapeHtml(it.d)}</div>
            <span class="pill c-em">Open Portal ↗</span>
          </a>
        `).join("")}
      </div>
    </div>
  `).join("");
}

function renderBookPlatformButtons(q) {
  const wrap = document.getElementById("booksPlatformList");
  if (!wrap) return;
  const term = q || "Data Structures Algorithms";
  const platforms = [
    { n: "Google Play Books (Free)", url: `https://play.google.com/store/search?q=${encodeURIComponent(term + " free")}&c=books` },
    { n: "Amazon Kindle (Free)", url: `https://www.amazon.in/s?k=${encodeURIComponent(term)}&i=digital-text&s=price-asc-rank` },
    { n: "Libby / OverDrive", url: `https://libbyapp.com/search/query-${encodeURIComponent(term)}/page-1` },
    { n: "Project Gutenberg", url: `https://www.gutenberg.org/ebooks/search/?query=${encodeURIComponent(term)}` },
    { n: "Internet Archive", url: `https://archive.org/search?query=${encodeURIComponent(term)}&and[]=mediatype:texts` }
  ];
  wrap.innerHTML = platforms.map(p =>
    `<a class="chip" href="${p.url}" target="_blank" rel="noopener">${p.n} ↗</a>`
  ).join("");
}

async function searchFreeBooks() {
  const q = (document.getElementById("bookSearchInput")?.value || "").trim();
  renderBookPlatformButtons(q);
  const wrap = document.getElementById("booksApiList");
  if (!wrap) return;
  if (!q) { wrap.innerHTML = `<div class="muted">Type a book title, CS subject, or author above.</div>`; return; }
  wrap.innerHTML = `<div class="muted">Searching Open Library...</div>`;
  try {
    const res = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=8`);
    const data = await res.json();
    const docs = data.docs || [];
    if (!docs.length) {
      wrap.innerHTML = `<div class="muted">No Open Library matches. Try the free platform buttons above.</div>`;
      return;
    }
    wrap.innerHTML = docs.map(b => {
      const author = (b.author_name && b.author_name[0]) || "Unknown Author";
      const link = b.key ? `https://openlibrary.org${b.key}` : "https://openlibrary.org";
      return `
        <a class="res-card" href="${link}" target="_blank" rel="noopener">
          <div class="res-title">${escapeHtml(b.title)}</div>
          <div class="muted">${escapeHtml(author)} ${b.first_publish_year ? `• ${b.first_publish_year}` : ""}</div>
          <span class="pill c-sky">Open Library ↗</span>
        </a>
      `;
    }).join("");
  } catch (e) {
    wrap.innerHTML = `<div class="muted">Offline — use the platform search buttons above when connected.</div>`;
  }
}

/* ==========================================================================
   TAB 5: VAULT & MOTIVATION QUOTE GENERATOR
   ========================================================================== */
function renderVault() {
  checkBackupNudge();
  updateStorageQuotaUI();
  if (typeof renderFocusGems === "function") renderFocusGems();
  if (typeof refreshMyMusicUI === "function") refreshMyMusicUI();
  if (!document.getElementById("quotesBox")?.innerHTML.trim()) generateQuotes();
}

function generateQuotes() {
  const count = Number(document.getElementById("quoteCountSel")?.value || 3);
  const box = document.getElementById("quotesBox");
  if (!box) return;
  const picked = [];
  for (let i = 0; i < count; i++) {
    if (!quoteDeck.length) quoteDeck = [...QUOTES].sort(() => Math.random() - 0.5);
    picked.push(quoteDeck.pop());
  }
  box.innerHTML = picked.map(q => `<div class="quote-item">${escapeHtml(q)}</div>`).join("");
  if (typeof playTap === "function") playTap();
}

/* ==========================================================================
   MASTER REFRESH & APP BOOTSTRAP
   ========================================================================== */
function refreshEntireApp() {
  setTheme(state.theme);
  setContrast(state.contrast);
  document.getElementById("btnSound")?.classList.toggle("on", !!state.sfx);
  document.getElementById("btnAlarms")?.classList.toggle("on", !!state.alarmsOn);
  recalculateStats();
  if (typeof updateSm2Badge === "function") updateSm2Badge();
  if (activeTab === "launcher") renderLauncher();
  if (activeTab === "mission") renderMission();
  if (activeTab === "telemetry" && typeof renderTelemetry === "function") renderTelemetry();
  if (activeTab === "explore") renderExplore();
  if (activeTab === "vault") renderVault();
}

document.addEventListener("DOMContentLoaded", () => {
  loadState();
  initPersistentStorage();
  shufflePurposeBanner();
  refreshEntireApp();
  if (typeof initAudioStudioUI === "function") initAudioStudioUI();

  updateISTClock();
  setInterval(updateISTClock, 1000);

  // Global Command Palette Shortcut (Ctrl+K / Cmd+K & Escape)
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (typeof openCommandPalette === "function") openCommandPalette();
    } else if (e.key === "Escape") {
      document.querySelectorAll(".modal:not(.hidden)").forEach(m => {
        if (m.id === "focusModal") {
          if (typeof closeFocusStudio === "function") closeFocusStudio();
        } else {
          m.classList.add("hidden");
        }
      });
    }
  });

  // Register Offline Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
});
