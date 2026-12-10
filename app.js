/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — app.js
   Master Reactive Controller, Real-Time Clock & Active Slot Engine, Swipe
   Gestures, Domino Shift, Custom Mode & Slot Architect, Background Classical
   Alarm Daemon, Command Palette 2.0 (Cmd+K), Weekly Review & Undo Toasts
   ========================================================================== */
(function (global) {
  "use strict";

  const S = global.ComebackStorage;
  const D = global.ComebackData;
  const Studio = global.ComebackStudio;
  const Pro = global.ComebackPro;

  let activeTab = "home";
  let lateTargetSlotId = null;
  let lastAlarmTriggerKey = "";
  let activeCartridgeFilter = "all";
  let selectedOnboardingArch = "builder";

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function vibrate(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern || 12);
    } catch (_) {}
  }

  /* ========================================================================
     NON-BLOCKING UNDO TOAST ENGINE
     ======================================================================== */
  function showToast(message, undoCallback) {
    const rack = document.getElementById("toast-rack");
    if (!rack) return;

    const pill = document.createElement("div");
    pill.className = "toast-pill";
    pill.innerHTML = `<span>${escapeHtml(message)}</span>`;

    if (typeof undoCallback === "function") {
      const undoBtn = document.createElement("button");
      undoBtn.type = "button";
      undoBtn.className = "btn btn-primary btn-xs";
      undoBtn.textContent = "Undo";
      undoBtn.addEventListener("click", () => {
        undoCallback();
        pill.remove();
      });
      pill.appendChild(undoBtn);
    }

    rack.appendChild(pill);
    setTimeout(() => {
      if (pill.parentNode) pill.remove();
    }, undoCallback ? 5500 : 3400);
  }

  /* ========================================================================
     THEME, GLOW & CONTRAST CALIBRATION
     ======================================================================== */
  function applyVisualCalibration() {
    const st = S.getState();
    const theme = st.settings.theme || "obsidian";
    document.documentElement.setAttribute("data-theme", theme);

    const glow = Math.max(20, Math.min(150, Number(st.settings.glowIntensity || 100))) / 100;
    const contrast = Math.max(70, Math.min(130, Number(st.settings.surfaceContrast || 100))) / 100;
    document.documentElement.style.setProperty("--glow-mult", String(glow));
    document.documentElement.style.setProperty("--contrast-mult", String(contrast));

    const themeColors = {
      obsidian: "#050608",
      aurora: "#060916",
      cyber: "#040d0e",
      crimson: "#0d0507",
      gold: "#090806",
      eink: "#0b0b0b"
    };
    const metaTheme = document.getElementById("meta-theme-color");
    if (metaTheme) metaTheme.setAttribute("content", themeColors[theme] || "#050608");

    document.querySelectorAll("#theme-selector-grid .theme-swatch").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.themeId === theme);
    });
  }

  /* ========================================================================
     TIME PARSING, DOMINO SHIFT & LIVE SLOT DETECTION
     ======================================================================== */
  function parseTimeMins(hhmm) {
    const [h, m] = String(hhmm || "00:00").split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function formatMinsToHhmm(totalMins) {
    const wrapped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
    const h = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function getShiftedSlots(mode) {
    const st = S.getState();
    const shift = Number(st.dominoShiftMins || 0);
    const nowMins = S.getCurrentTimeMinutes(st);
    const slots = mode?.slots || [];

    return slots.map((slot) => {
      const origStart = parseTimeMins(slot.start);
      const origEnd = parseTimeMins(slot.end);
      // Only shift slots that haven't ended yet when dominoShift > 0
      const shouldShift = shift > 0 && (origEnd >= nowMins || origEnd < origStart);
      const startMins = shouldShift ? origStart + shift : origStart;
      const endMins = shouldShift ? origEnd + shift : origEnd;

      return {
        ...slot,
        displayStart: formatMinsToHhmm(startMins),
        displayEnd: formatMinsToHhmm(endMins),
        startMins: startMins % 1440,
        endMins: endMins % 1440
      };
    });
  }

  function findActiveSlot(shiftedSlots) {
    const nowMins = S.getCurrentTimeMinutes();
    for (const s of shiftedSlots) {
      if (s.endMins >= s.startMins) {
        if (nowMins >= s.startMins && nowMins < s.endMins) return s;
      } else {
        // Overnight wrap slot (e.g. 22:15 -> 05:30)
        if (nowMins >= s.startMins || nowMins < s.endMins) return s;
      }
    }
    return shiftedSlots[0] || null;
  }

  function computeSlotProgressPct(slot) {
    if (!slot) return 0;
    const nowMins = S.getCurrentTimeMinutes();
    const dur = slot.endMins >= slot.startMins
      ? (slot.endMins - slot.startMins)
      : (1440 - slot.startMins + slot.endMins);
    if (dur <= 0) return 0;
    const elapsed = nowMins >= slot.startMins
      ? (nowMins - slot.startMins)
      : (1440 - slot.startMins + nowMins);
    return Math.max(0, Math.min(100, Math.round((elapsed / dur) * 100)));
  }

  /* ========================================================================
     LIVE CLOCK & BACKGROUND CLASSICAL ALARM DAEMON
     ======================================================================== */
  function startClockAndAlarmDaemon() {
    const tick = () => {
      const st = S.getState();
      const tz = S.getResolvedTimezone(st);
      const clockEl = document.getElementById("header-live-clock");
      const tzEl = document.getElementById("header-tz-badge");

      try {
        const timeStr = new Intl.DateTimeFormat("en-GB", {
          timeZone: tz,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hourCycle: "h23"
        }).format(new Date());
        if (clockEl) clockEl.textContent = timeStr;

        // Check exact HH:MM:00 slot boundary for Alarm Daemon
        if (st.settings.alarmDaemonEnabled && timeStr.endsWith(":00")) {
          const hhmm = timeStr.slice(0, 5);
          const todayKey = S.getLogicalDateKey();
          const triggerSig = `${todayKey}_${hhmm}`;
          if (triggerSig !== lastAlarmTriggerKey) {
            const mode = st.modes[st.activeModeId];
            const shifted = getShiftedSlots(mode);
            const matched = shifted.find((sl) => sl.displayStart === hhmm);
            if (matched) {
              lastAlarmTriggerKey = triggerSig;
              Studio.playMotifAlarm(st.settings.alarmMotif, st.settings.alarmBoost, false);
              showToast(`SLOT IGNITION (${hhmm}): ${matched.title}`);
            }
          }
        }
      } catch (_) {}

      if (tzEl) {
        tzEl.textContent = tz.split("/").pop().replace(/_/g, " ").toUpperCase();
      }
    };

    tick();
    setInterval(tick, 1000);
  }

  /* ========================================================================
     RENDER TAB 1: HOME HUD, REACTOR CORE, NOW PLAYING & D-DAYS
     ======================================================================== */
  function renderHomeHud() {
    const st = S.getState();
    const todayKey = S.getLogicalDateKey();
    const telem = S.computeDayTelemetry(todayKey);
    const cons = S.computeConsistencyMetrics();
    const rank = S.getRankInfo();
    const mode = st.modes[st.activeModeId] || Object.values(st.modes)[0];

    // Header badges
    const rankBadge = document.getElementById("header-rank-badge");
    const modeNameEl = document.getElementById("header-active-mode-name");
    if (rankBadge) rankBadge.textContent = `LVL ${rank.current.level} · ${rank.current.name.toUpperCase()}`;
    if (modeNameEl) modeNameEl.textContent = mode ? mode.name.replace(/\s*\(.*?\)/, "").toUpperCase() : "MODE";

    // Reactor Core SVG State
    const wrap = document.getElementById("reactor-visual-wrap");
    const stateLbl = document.getElementById("reactor-state-label");
    const pctEl = document.getElementById("reactor-score-pct");
    const ptsEl = document.getElementById("reactor-pts-label");
    const arcEl = document.getElementById("reactor-score-arc");
    const segGroup = document.getElementById("reactor-slot-segments");

    let reactorState = "cold";
    let stateText = "COLD BOOT";
    if (telem.scorePct >= 90) {
      reactorState = "overclocked";
      stateText = "OVERCLOCKED";
    } else if (telem.scorePct >= 75) {
      reactorState = "locked";
      stateText = "LOCKED IN";
    } else if (telem.scorePct >= 40) {
      reactorState = "nominal";
      stateText = "NOMINAL";
    }

    if (wrap) wrap.setAttribute("data-state", reactorState);
    if (stateLbl) stateLbl.textContent = stateText;
    if (pctEl) pctEl.textContent = `${telem.scorePct}%`;
    if (ptsEl) ptsEl.textContent = `${telem.earnedPts} / ${telem.maxPts} PTS`;

    if (arcEl) {
      const circ = 414.69;
      arcEl.style.strokeDashoffset = String(circ - (circ * telem.scorePct) / 100);
    }

    // Orbital segment nodes per completed slot
    if (segGroup && mode) {
      const dayLogs = st.days[todayKey]?.slotLogs || {};
      const total = Math.max(1, mode.slots.length);
      segGroup.innerHTML = mode.slots.map((sl, i) => {
        const done = dayLogs[sl.id] && dayLogs[sl.id].credit > 0;
        const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
        const cx = 110 + 98 * Math.cos(angle);
        const cy = 110 + 98 * Math.sin(angle);
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${done ? 3.2 : 1.6}" fill="${done ? "var(--accent-1)" : "rgba(255,255,255,0.22)"}" />`;
      }).join("");
    }

    // Greeting & Directive
    const dateLbl = document.getElementById("hud-logical-date");
    const greetEl = document.getElementById("hud-greeting-text");
    const dirEl = document.getElementById("hud-directive-text");
    if (dateLbl) dateLbl.textContent = `LOGICAL DAY · ${todayKey} · ${telem.thermalState}`;
    if (greetEl) greetEl.textContent = `${st.settings.operatorName || "Operator"} Online.`;
    if (dirEl) {
      dirEl.textContent = telem.scorePct >= 75
        ? `Good Day secured (${telem.scorePct}%). Push into Overclock ≥90% for peak velocity.`
        : `Complete ${Math.max(1, Math.ceil((0.75 * telem.maxPts - telem.earnedPts) / 25))} more high-value slots to lock today's streak.`;
    }

    // Now Playing Slot
    const shifted = getShiftedSlots(mode);
    const activeSlot = findActiveSlot(shifted);
    const npWin = document.getElementById("np-slot-window");
    const npTitle = document.getElementById("np-slot-title");
    const npProg = document.getElementById("np-slot-progress");
    if (activeSlot) {
      if (npWin) npWin.textContent = `${activeSlot.displayStart} – ${activeSlot.displayEnd}`;
      if (npTitle) npTitle.textContent = activeSlot.title;
      if (npProg) npProg.style.width = `${computeSlotProgressPct(activeSlot)}%`;
      document.getElementById("np-quick-ontime-btn")?.setAttribute("data-slot-id", activeSlot.id);
      document.getElementById("np-quick-late-btn")?.setAttribute("data-slot-id", activeSlot.id);
      document.getElementById("np-launch-focus-btn")?.setAttribute("data-slot-id", activeSlot.id);
    }

    // 5-Metric Hardware Strip
    document.getElementById("hud-streak-val").textContent = `${cons.currentStreak}d`;
    document.getElementById("hud-integrity-val").textContent = `${cons.integrity30d}%`;
    document.getElementById("hud-shields-val").textContent = `${cons.cryoShields}/4`;
    document.getElementById("hud-focus-mins").textContent = `${telem.focusMins}m`;
    const fdr = telem.phoneMins > 0 ? (telem.focusMins / telem.phoneMins).toFixed(1) : `${telem.focusMins}.0`;
    document.getElementById("hud-fdr-val").textContent = `${fdr}x`;

    renderDdayStrip();
    syncStudioSlotSelector(shifted);
    renderParkedThoughts();
  }

  function renderDdayStrip() {
    const row = document.getElementById("dday-cards-row");
    if (!row) return;
    const st = S.getState();
    const todayMs = new Date(S.getLogicalDateKey() + "T12:00:00Z").getTime();

    if (!st.ddays || st.ddays.length === 0) {
      row.innerHTML = `<p class="block-sub">No D-Day targets set. Add your next exam, hackathon, or launch deadline.</p>`;
      return;
    }

    row.innerHTML = st.ddays.map((dd) => {
      const targetMs = new Date(dd.date + "T12:00:00Z").getTime();
      const diffDays = Math.ceil((targetMs - todayMs) / 86400000);
      const label = diffDays > 0 ? `D-${diffDays}` : (diffDays === 0 ? "D-DAY" : `D+${Math.abs(diffDays)}`);
      return `
        <div class="dday-pill-card">
          <div class="block-head" style="margin-bottom:0">
            <span class="dday-days mono-num">${label}</span>
            <button type="button" class="btn btn-ghost btn-xs" data-del-dday="${escapeHtml(dd.id)}" aria-label="Remove target">&times;</button>
          </div>
          <span class="dday-name">${escapeHtml(dd.title)}</span>
          <span class="slot-sub-meta mono-num">${escapeHtml(dd.date)}</span>
        </div>
      `;
    }).join("");

    row.querySelectorAll("[data-del-dday]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.ddays = st.ddays.filter((x) => x.id !== btn.dataset.delDday);
        S.saveState();
        renderDdayStrip();
      });
    });
  }

  function syncStudioSlotSelector(shiftedSlots) {
    const sel = document.getElementById("studio-slot-selector");
    if (!sel) return;
    const curVal = sel.value;
    sel.innerHTML = `<option value="">Free Deep Work Block (Unbound)</option>` +
      shiftedSlots.map((s) => `<option value="${escapeHtml(s.id)}">${s.displayStart} · ${escapeHtml(s.title)}</option>`).join("");
    if (curVal) sel.value = curVal;
  }

  function renderParkedThoughts() {
    const list = document.getElementById("parked-thoughts-list");
    if (!list) return;
    const st = S.getState();
    const thoughts = st.parkedThoughts || [];
    if (thoughts.length === 0) {
      list.innerHTML = `<li class="block-sub">Inbox empty. Keep working memory clear during deep work.</li>`;
      return;
    }
    list.innerHTML = thoughts.map((th, idx) => `
      <li class="parked-item">
        <span>${escapeHtml(th.text)}</span>
        <button type="button" class="btn btn-ghost btn-xs" data-del-thought="${idx}">Done</button>
      </li>
    `).join("");

    list.querySelectorAll("[data-del-thought]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.parkedThoughts.splice(Number(btn.dataset.delThought), 1);
        S.saveState();
        renderParkedThoughts();
      });
    });
  }

  /* ========================================================================
     RENDER TAB 2: MISSION SCHEDULE, SWIPE GESTURES & PROOF-OF-WORK
     ======================================================================== */
  function logSlotStatus(slotId, status, credit) {
    const st = S.getState();
    const todayKey = S.getLogicalDateKey();
    const day = S.ensureDayRecord(todayKey);
    const prevLog = day.slotLogs[slotId] ? { ...day.slotLogs[slotId] } : null;

    if (status === "clear") {
      delete day.slotLogs[slotId];
    } else {
      day.slotLogs[slotId] = { status, credit: Number(credit) };
      if (credit > 0) {
        S.addXp(Math.round(15 * credit));
        Studio.playCompletionChime();
      }
    }

    const telem = S.computeDayTelemetry(todayKey);
    st.stats.salvageWins = Math.max(st.stats.salvageWins || 0, telem.salvageWins);
    S.saveState();
    vibrate(15);
    refreshAll();

    showToast(`Slot updated (${status.toUpperCase()}).`, () => {
      if (prevLog) day.slotLogs[slotId] = prevLog;
      else delete day.slotLogs[slotId];
      S.saveState();
      refreshAll();
    });
  }

  function renderMissionTab() {
    const st = S.getState();
    const todayKey = S.getLogicalDateKey();
    const day = S.ensureDayRecord(todayKey);
    const mode = st.modes[st.activeModeId] || Object.values(st.modes)[0];
    const shifted = getShiftedSlots(mode);
    const activeSlot = findActiveSlot(shifted);
    const telem = S.computeDayTelemetry(todayKey);

    document.getElementById("mission-mode-heading").textContent = mode.name;
    document.getElementById("mission-mode-meta").textContent = `${shifted.length} Slots · Swipe right = On Time, left = Late${st.dominoShiftMins ? ` · Domino +${st.dominoShiftMins}m` : ""}`;
    document.getElementById("mission-completion-summary").textContent = `${telem.completedCount} of ${telem.totalSlots} slots executed · ${telem.earnedPts}/${telem.maxPts} pts`;

    // Mode Selector Pills
    const pillsEl = document.getElementById("mission-mode-pills");
    if (pillsEl) {
      pillsEl.innerHTML = Object.values(st.modes).map((m) =>
        `<button type="button" class="pill-btn ${m.id === st.activeModeId ? "active" : ""}" data-switch-mode="${escapeHtml(m.id)}">${escapeHtml(m.name)}</button>`
      ).join("");
      pillsEl.querySelectorAll("[data-switch-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          st.activeModeId = btn.dataset.switchMode;
          day.modeId = st.activeModeId;
          S.saveState();
          refreshAll();
          showToast(`Switched to ${st.modes[st.activeModeId].name}`);
        });
      });
    }

    // Phone Cap Bar
    const phoneInput = document.getElementById("daily-phone-mins-input");
    const phoneStatus = document.getElementById("phone-cap-status-text");
    const phoneFill = document.getElementById("phone-cap-bar-fill");
    const cap = Number(st.settings.phoneCapMins || 180);
    if (phoneInput) phoneInput.value = String(day.phoneMins || 0);
    if (phoneStatus) phoneStatus.textContent = `${day.phoneMins || 0}m / ${cap}m cap · ${telem.thermalState}`;
    if (phoneFill) {
      const pct = Math.min(100, Math.round(((day.phoneMins || 0) / cap) * 100));
      phoneFill.style.width = `${pct}%`;
      phoneFill.style.background = pct > 100 ? "var(--danger)" : (pct <= 50 ? "var(--accent-1)" : "var(--warning)");
    }

    // Context Tags
    document.querySelectorAll("#daily-context-tags .ctx-tag").forEach((btn) => {
      btn.classList.toggle("active", (day.tags || []).includes(btn.dataset.tag));
    });

    // Slot Timeline List
    const listEl = document.getElementById("mission-slot-list");
    if (listEl) {
      const isRecoveryMode = st.activeModeId === "recovery_reset";
      listEl.innerHTML = shifted.map((slot, idx) => {
        const log = day.slotLogs[slot.id];
        const prevSlot = idx > 0 ? shifted[idx - 1] : null;
        const prevLog = prevSlot ? day.slotLogs[prevSlot.id] : null;
        const isCalibration = prevLog && prevLog.status !== "exempt" && Number(prevLog.credit || 0) < 0.5 && (!log || log.credit === 0);
        const isNow = activeSlot && activeSlot.id === slot.id;

        const statusClass = log ? `status-${log.status}` : "";
        const badgeTxt = isCalibration
          ? "CALIBRATION WINDOW (+35% SALVAGE)"
          : (log ? `${log.status.toUpperCase()} (${Math.round(log.credit * 100)}%)` : `${slot.points} PTS`);

        return `
          <li class="slot-card ${isNow ? "active-now" : ""} ${isCalibration ? "calibration-window" : ""} ${statusClass}" data-slot-card="${escapeHtml(slot.id)}">
            <div class="slot-main-row">
              <div>
                <span class="slot-time-pill mono-num">${slot.displayStart} – ${slot.displayEnd} · ${escapeHtml(slot.category)}</span>
                <div class="slot-title-txt">${escapeHtml(slot.title)}</div>
                <div class="slot-sub-meta">${isRecoveryMode && slot.minViable ? `Reset Target: ${escapeHtml(slot.minViable)}` : (slot.minViable ? `Min-Viable: ${escapeHtml(slot.minViable)}` : "")}</div>
              </div>
              <span class="eyebrow-tag mono-num">${badgeTxt}</span>
            </div>
            <div class="slot-actions-bar">
              <div class="btn-cluster">
                <button type="button" class="btn btn-primary btn-xs" data-act-ontime="${escapeHtml(slot.id)}">On Time</button>
                <button type="button" class="btn btn-ghost btn-xs" data-act-late="${escapeHtml(slot.id)}">Late %</button>
                <button type="button" class="btn btn-ghost btn-xs" data-act-exempt="${escapeHtml(slot.id)}">Exempt</button>
                ${log ? `<button type="button" class="btn btn-ghost btn-xs" data-act-clear="${escapeHtml(slot.id)}">Reset</button>` : ""}
              </div>
              <div class="btn-cluster">
                <button type="button" class="btn btn-ghost btn-xs" data-act-focus="${escapeHtml(slot.id)}">Focus</button>
                <button type="button" class="btn btn-ghost btn-xs" data-act-editslot="${escapeHtml(slot.id)}">Edit</button>
              </div>
            </div>
          </li>
        `;
      }).join("");

      bindSlotCardEvents(listEl);
    }

    // Proof-of-Work Feed
    const powList = document.getElementById("today-pow-list");
    if (powList) {
      const items = day.powArtifacts || [];
      powList.innerHTML = items.length === 0
        ? `<p class="block-sub">No artifacts logged today. Ship code, solve problems, or commit notes.</p>`
        : items.map((p) => `
          <div class="pow-card">
            <div>
              <strong>${escapeHtml(p.title)}</strong>
              ${p.link ? `<div class="slot-sub-meta">${escapeHtml(p.link)}</div>` : ""}
            </div>
            <span class="eyebrow-tag">VERIFIED</span>
          </div>
        `).join("");
    }
  }

  function bindSlotCardEvents(container) {
    container.querySelectorAll("[data-act-ontime]").forEach((b) => {
      b.addEventListener("click", () => logSlotStatus(b.dataset.actOntime, "ontime", 1));
    });
    container.querySelectorAll("[data-act-late]").forEach((b) => {
      b.addEventListener("click", () => openLateModal(b.dataset.actLate));
    });
    container.querySelectorAll("[data-act-exempt]").forEach((b) => {
      b.addEventListener("click", () => logSlotStatus(b.dataset.actExempt, "exempt", 0));
    });
    container.querySelectorAll("[data-act-clear]").forEach((b) => {
      b.addEventListener("click", () => logSlotStatus(b.dataset.actClear, "clear", 0));
    });
    container.querySelectorAll("[data-act-focus]").forEach((b) => {
      b.addEventListener("click", () => jumpToFocusForSlot(b.dataset.actFocus));
    });
    container.querySelectorAll("[data-act-editslot]").forEach((b) => {
      b.addEventListener("click", () => openSlotForEditing(b.dataset.actEditslot));
    });

    // Touch Swipe Gestures (Right = On Time, Left = Late Calibration)
    container.querySelectorAll("[data-slot-card]").forEach((card) => {
      let startX = 0;
      let startY = 0;
      card.addEventListener("touchstart", (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      }, { passive: true });

      card.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 78 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          const sid = card.dataset.slotCard;
          if (dx > 0) logSlotStatus(sid, "ontime", 1);
          else openLateModal(sid);
        }
      }, { passive: true });
    });
  }

  function openLateModal(slotId) {
    lateTargetSlotId = slotId;
    document.getElementById("late-score-modal")?.classList.remove("hidden");
  }

  function jumpToFocusForSlot(slotId) {
    Studio.getTimerState().boundSlotId = slotId;
    const sel = document.getElementById("studio-slot-selector");
    if (sel) sel.value = slotId;
    const lbl = document.getElementById("studio-active-slot-bind");
    if (lbl) lbl.textContent = `Bound: ${slotId}`;
    switchTab("home");
    document.getElementById("zen-focus-studio")?.scrollIntoView({ behavior: "smooth" });
  }

  /* ========================================================================
     RENDER TAB 3: TELEMETRY KPIs & BADGES
     ======================================================================== */
  function renderTelemetryTab() {
    const st = S.getState();
    const rank = S.getRankInfo();
    const cons = S.computeConsistencyMetrics();
    const todayKey = S.getLogicalDateKey();

    document.getElementById("tele-rank-title").textContent = `Crystalline Rank: ${rank.current.name}`;
    document.getElementById("tele-xp-sub").textContent = rank.next
      ? `${rank.xp} XP · Next rank (${rank.next.name}) at ${rank.next.minXp} XP`
      : `${rank.xp} XP · Maximum Sovereign Rank Achieved`;
    document.getElementById("tele-xp-fill").style.width = `${rank.progressPct}%`;

    // 7d avg vs prior 7d avg velocity
    let sum7 = 0;
    let prev7 = 0;
    for (let i = 0; i < 14; i++) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const sc = S.computeDayTelemetry(d.toISOString().slice(0, 10)).scorePct;
      if (i < 7) sum7 += sc;
      else prev7 += sc;
    }
    const avg7 = Math.round(sum7 / 7);
    const avgPrev = Math.round(prev7 / 7);
    const vel = avg7 - avgPrev;
    const grade = avg7 >= 92 ? "S" : avg7 >= 82 ? "A" : avg7 >= 70 ? "B" : avg7 >= 55 ? "C" : "D";

    document.getElementById("tele-7d-grade").textContent = `7D GRADE: ${grade} (${avg7}%)`;
    document.getElementById("tele-kpi-velocity").textContent = `${vel >= 0 ? "+" : ""}${vel}%`;
    document.getElementById("tele-kpi-recovery").textContent = `${Math.min(100, (st.stats.salvageWins || 0) * 20)}%`;
    document.getElementById("tele-kpi-focus-hrs").textContent = `${((st.stats.totalFocusMins || 0) / 60).toFixed(1)}h`;
    document.getElementById("tele-kpi-best-streak").textContent = `${cons.bestStreak}d`;

    // 16 Badges Matrix
    const unlockedSet = new Set(st.stats.unlockedBadges || []);
    document.getElementById("tele-badges-summary").textContent = `${unlockedSet.size} / ${D.BADGES.length} Unlocked`;
    const grid = document.getElementById("telemetry-badges-grid");
    if (grid) {
      grid.innerHTML = D.BADGES.map((b) => {
        const isUnlocked = unlockedSet.has(b.id);
        return `
          <div class="badge-tile ${isUnlocked ? "unlocked" : ""}">
            <span class="eyebrow-tag">${b.icon} ${isUnlocked ? "UNLOCKED" : "LOCKED"}</span>
            <div class="slot-title-txt">${escapeHtml(b.name)}</div>
            <div class="slot-sub-meta">${escapeHtml(b.desc)}</div>
          </div>
        `;
      }).join("");
    }

    Pro.renderAllPro();
  }

  /* ========================================================================
     RENDER TAB 4: EXPLORE CARTRIDGES & OPPORTUNITIES
     ======================================================================== */
  function renderExploreCatalogs() {
    const cGrid = document.getElementById("cartridges-grid");
    if (cGrid) {
      const items = activeCartridgeFilter === "all"
        ? D.KNOWLEDGE_CARTRIDGES
        : D.KNOWLEDGE_CARTRIDGES.filter((k) => k.cat === activeCartridgeFilter);

      cGrid.innerHTML = items.map((k) => `
        <article class="res-tile">
          <span class="eyebrow-tag">${escapeHtml(k.source)}</span>
          <h3 class="slot-title-txt">${escapeHtml(k.title)}</h3>
          <p class="block-sub">${escapeHtml(k.desc)}</p>
          ${k.offlineBody ? `<pre class="sm2-code-block">${escapeHtml(k.offlineBody)}</pre>` : ""}
          ${k.url ? `<a href="${escapeHtml(k.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Launch Resource</a>` : ""}
        </article>
      `).join("");
    }

    const opGrid = document.getElementById("opportunities-grid");
    if (opGrid) {
      opGrid.innerHTML = D.OPPORTUNITIES_RADAR.map((op) => `
        <article class="res-tile">
          <span class="eyebrow-tag">${escapeHtml(op.region)} · ${escapeHtml(op.org)}</span>
          <h3 class="slot-title-txt">${escapeHtml(op.title)}</h3>
          <p class="block-sub">${escapeHtml(op.desc)}</p>
          <a href="${escapeHtml(op.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Open Portal</a>
        </article>
      `).join("");
    }
  }

  /* ========================================================================
     RENDER TAB 5: VAULT, ALARMS & INDEXEDDB TRACK LIST
     ======================================================================== */
  async function renderVaultTab() {
    const st = S.getState();
    const motifSel = document.getElementById("alarm-motif-select");
    if (motifSel && motifSel.options.length === 0) {
      motifSel.innerHTML = D.ALARM_MOTIFS.map((m) =>
        `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`
      ).join("");
    }
    if (motifSel) motifSel.value = st.settings.alarmMotif || "bach_prelude";

    const boostSlider = document.getElementById("alarm-boost-slider");
    const boostLbl = document.getElementById("alarm-boost-label");
    if (boostSlider) boostSlider.value = String(st.settings.alarmBoost || 180);
    if (boostLbl) boostLbl.textContent = `${st.settings.alarmBoost || 180}%`;

    const daemonChk = document.getElementById("alarm-daemon-enabled-chk");
    if (daemonChk) daemonChk.checked = Boolean(st.settings.alarmDaemonEnabled);

    const hideNotesChk = document.getElementById("png-privacy-shield-chk");
    if (hideNotesChk) hideNotesChk.checked = Boolean(st.settings.hideNotesOnPng);

    // System calibration inputs
    document.getElementById("set-operator-name").value = st.settings.operatorName || "Operator";
    document.getElementById("set-timezone-select").value = st.settings.timezone || "auto";
    document.getElementById("set-rollover-hour").value = String(st.settings.rolloverHour ?? 3);
    document.getElementById("set-phone-cap").value = String(st.settings.phoneCapMins || 180);
    document.getElementById("set-glow-intensity").value = String(st.settings.glowIntensity || 100);
    document.getElementById("set-surface-contrast").value = String(st.settings.surfaceContrast || 100);

    // IndexedDB Music Vault tracks
    const tracks = await S.listAudioTracksFromDB();
    const vaultList = document.getElementById("audio-vault-tracks-list");
    const dspSelect = document.getElementById("dsp-vault-track-select");
    const quotaLbl = document.getElementById("idb-storage-quota-label");

    const totalMb = (tracks.reduce((acc, t) => acc + (t.size || 0), 0) / (1024 * 1024)).toFixed(1);
    if (quotaLbl) quotaLbl.textContent = `${tracks.length} tracks stored offline (${totalMb} MB in IndexedDB)`;

    if (dspSelect) {
      const prev = dspSelect.value;
      dspSelect.innerHTML = tracks.length === 0
        ? `<option value="">No Track Uploaded</option>`
        : tracks.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");
      if (prev) dspSelect.value = prev;
    }

    if (vaultList) {
      vaultList.innerHTML = tracks.length === 0
        ? `<li class="block-sub">No custom audio uploaded yet. Upload .mp3/.m4a/.wav focus music above.</li>`
        : tracks.map((t) => `
          <li class="vault-track-row">
            <span>${escapeHtml(t.name)} <small class="slot-sub-meta">(${(t.size / (1024 * 1024)).toFixed(1)} MB)</small></span>
            <button type="button" class="btn btn-danger btn-xs" data-del-track="${escapeHtml(t.id)}">Delete</button>
          </li>
        `).join("");

      vaultList.querySelectorAll("[data-del-track]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await S.deleteAudioTrackFromDB(btn.dataset.delTrack);
          renderVaultTab();
          showToast("Track removed from IndexedDB Vault.");
        });
      });
    }

    Pro.renderPngCard();
  }

  /* ========================================================================
     CUSTOM MODE & SLOT CRUD ARCHITECT
     ======================================================================== */
  function openSlotForEditing(slotId) {
    const st = S.getState();
    const mode = st.modes[st.activeModeId];
    const slot = mode?.slots?.find((x) => x.id === slotId);
    if (!slot) return;

    document.getElementById("edit-slot-id").value = slot.id;
    document.getElementById("slot-form-heading").textContent = `Edit Slot: ${slot.title}`;
    document.getElementById("slot-start-input").value = slot.start;
    document.getElementById("slot-end-input").value = slot.end;
    document.getElementById("slot-title-input").value = slot.title;
    document.getElementById("slot-cat-select").value = slot.category;
    document.getElementById("slot-pts-input").value = String(slot.points || 20);
    document.getElementById("slot-minviable-input").value = slot.minViable || "";
    document.getElementById("mode-editor-modal")?.classList.remove("hidden");
  }

  /* ========================================================================
     COMMAND PALETTE 2.0 (Cmd+K)
     ======================================================================== */
  function openCommandPalette() {
    const modal = document.getElementById("cmd-palette-modal");
    const input = document.getElementById("cmd-palette-input");
    if (!modal || !input) return;
    modal.classList.remove("hidden");
    input.value = "";
    renderCommandResults("");
    setTimeout(() => input.focus(), 30);
  }

  function renderCommandResults(query) {
    const list = document.getElementById("cmd-palette-results");
    if (!list) return;
    const st = S.getState();
    const q = String(query || "").toLowerCase().trim();

    const commands = [
      { label: "Start 25m Focus Sprint", key: "FOCUS", run: () => { switchTab("home"); Studio.setEngine("countdown", 25); Studio.startTimer(); } },
      { label: "Start 50m Deep Work Block", key: "FOCUS", run: () => { switchTab("home"); Studio.setEngine("countdown", 50); Studio.startTimer(); } },
      { label: "Launch 10-Second Urge Breaker", key: "SHIELD", run: () => Studio.launchUrgeBreaker() },
      { label: "Log Proof-of-Work Artifact (+30 XP)", key: "POW", run: () => document.getElementById("pow-modal")?.classList.remove("hidden") },
      { label: "Open SM-2 Flashcard Recall Arena", key: "RECALL", run: () => { switchTab("explore"); switchExplorePane("sm2"); } },
      { label: "Open Distraction-Free YouTube Study Theatre", key: "VIDEO", run: () => { switchTab("explore"); switchExplorePane("theatre"); } },
      { label: "Jump to 365-Day Telemetry & Radar", key: "STATS", run: () => switchTab("telemetry") },
      { label: "Export Schema v5 JSON Backup", key: "BACKUP", run: () => S.exportJsonBackup() },
      ...Object.values(st.modes).map((m) => ({
        label: `Switch Mode → ${m.name}`,
        key: "MODE",
        run: () => { st.activeModeId = m.id; S.saveState(); refreshAll(); showToast(`Activated ${m.name}`); }
      }))
    ];

    const filtered = commands.filter((c) => !q || c.label.toLowerCase().includes(q) || c.key.toLowerCase().includes(q));
    list.innerHTML = filtered.map((c, idx) => `
      <li>
        <button type="button" class="cmd-item-btn" data-cmd-idx="${idx}">
          <span>${escapeHtml(c.label)}</span>
          <span class="eyebrow-tag">${escapeHtml(c.key)}</span>
        </button>
      </li>
    `).join("");

    list.querySelectorAll("[data-cmd-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = filtered[Number(btn.dataset.cmdIdx)];
        document.getElementById("cmd-palette-modal")?.classList.add("hidden");
        if (chosen) chosen.run();
      });
    });
  }

  /* ========================================================================
     WEEKLY 5-MINUTE EXECUTIVE REVIEW
     ======================================================================== */
  function openWeeklyReview() {
    const modal = document.getElementById("weekly-review-modal");
    const body = document.getElementById("weekly-review-body");
    if (!modal || !body) return;

    const todayKey = S.getLogicalDateKey();
    let totalScore = 0;
    let totalFocus = 0;
    let totalUrges = 0;
    let bestDay = { dk: todayKey, sc: -1 };

    for (let i = 0; i < 7; i++) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const dk = d.toISOString().slice(0, 10);
      const t = S.computeDayTelemetry(dk);
      totalScore += t.scorePct;
      totalFocus += t.focusMins;
      totalUrges += t.urgesResisted;
      if (t.scorePct > bestDay.sc) bestDay = { dk, sc: t.scorePct };
    }

    body.innerHTML = `
      <div class="telemetry-kpis">
        <div class="kpi-box"><span class="kpi-num mono-num">${Math.round(totalScore / 7)}%</span><span class="kpi-lbl">7d Avg Score</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${(totalFocus / 60).toFixed(1)}h</span><span class="kpi-lbl">7d Focus</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${totalUrges}</span><span class="kpi-lbl">Urges Broken</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${bestDay.sc}%</span><span class="kpi-lbl">${bestDay.dk.slice(5)} Peak</span></div>
      </div>
      <p class="block-sub">Audit your lowest-scoring slot category in Telemetry, prune friction, and lock next week's Target D-Day.</p>
      <button type="button" class="btn btn-primary btn-block" id="export-weekly-dossier-btn">Download Weekly Markdown Dossier</button>
    `;

    document.getElementById("export-weekly-dossier-btn")?.addEventListener("click", () => S.exportMarkdownDossier());
    modal.classList.remove("hidden");
  }

  /* ========================================================================
     TAB & PANE NAVIGATION
     ======================================================================== */
  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll(".os-tab").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${tabName}`);
    });
    document.querySelectorAll(".os-bottom-nav .nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    Studio.syncStudioUi();
    if (tabName === "telemetry") renderTelemetryTab();
    if (tabName === "vault") renderVaultTab();
  }

  function switchExplorePane(paneName) {
    document.querySelectorAll("#explore-subtabs .pill-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.exview === paneName);
    });
    document.querySelectorAll(".explore-pane").forEach((p) => {
      p.classList.toggle("hidden", p.id !== `explore-pane-${paneName}`);
      p.classList.toggle("active", p.id === `explore-pane-${paneName}`);
    });
    if (paneName === "live") {
      const q = document.getElementById("live-resource-query")?.value || "algorithms systems";
      const src = document.getElementById("live-api-source-select")?.value || "both";
      Pro.fetchLiveResources(q, src);
    }
  }

  function refreshAll() {
    applyVisualCalibration();
    renderHomeHud();
    renderMissionTab();
    if (activeTab === "telemetry") renderTelemetryTab();
    if (activeTab === "vault") renderVaultTab();
    Pro.renderSm2Arena();
  }

  /* ========================================================================
     GLOBAL EVENT WIRING (SINGLE INITIALIZATION)
     ======================================================================== */
  function bindGlobalEvents() {
    // Spotlight radial border tracking
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest(".spotlight-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    }, { passive: true });

    // Bottom Navigation
    document.querySelectorAll(".os-bottom-nav .nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Header Controls
    document.getElementById("brand-home-btn")?.addEventListener("click", () => switchTab("home"));
    document.getElementById("open-cmd-palette-btn")?.addEventListener("click", openCommandPalette);
    document.getElementById("header-urge-btn")?.addEventListener("click", () => Studio.launchUrgeBreaker());

    document.getElementById("quick-mode-cycle-btn")?.addEventListener("click", () => {
      const st = S.getState();
      const ids = Object.keys(st.modes);
      const nextIdx = (ids.indexOf(st.activeModeId) + 1) % ids.length;
      st.activeModeId = ids[nextIdx];
      S.ensureDayRecord(S.getLogicalDateKey()).modeId = st.activeModeId;
      S.saveState();
      refreshAll();
      showToast(`Mode: ${st.modes[st.activeModeId].name}`);
    });

    // Keyboard shortcuts (Cmd+K, Escape, SM-2 Space/1-4)
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCommandPalette();
        return;
      }
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay").forEach((m) => m.classList.add("hidden"));
        return;
      }
      Pro.handleSm2Keydown(e);
    });

    document.getElementById("cmd-palette-input")?.addEventListener("input", (e) => {
      renderCommandResults(e.target.value);
    });

    // Modal Close Buttons & Backdrop Clicks
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.closeModal)?.classList.add("hidden");
      });
    });
    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.classList.add("hidden");
      });
    });

    // Now Playing Slot Quick Actions
    document.getElementById("np-quick-ontime-btn")?.addEventListener("click", (e) => {
      const sid = e.currentTarget.dataset.slotId;
      if (sid) logSlotStatus(sid, "ontime", 1);
    });
    document.getElementById("np-quick-late-btn")?.addEventListener("click", (e) => {
      const sid = e.currentTarget.dataset.slotId;
      if (sid) openLateModal(sid);
    });
    document.getElementById("np-launch-focus-btn")?.addEventListener("click", (e) => {
      const sid = e.currentTarget.dataset.slotId;
      if (sid) jumpToFocusForSlot(sid);
    });

    // Add Target D-Day
    document.getElementById("add-dday-btn")?.addEventListener("click", () => {
      const title = prompt("Target Milestone Name (e.g. GATE Exam / Product Launch):");
      if (!title || !title.trim()) return;
      const date = prompt("Target Date (YYYY-MM-DD):", S.getLogicalDateKey());
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
        showToast("Use YYYY-MM-DD format.");
        return;
      }
      const st = S.getState();
      st.ddays.push({ id: `dd_${Date.now()}`, title: title.trim(), date: date.trim() });
      S.saveState();
      renderDdayStrip();
    });

    // Zen Focus Studio Controls
    document.querySelectorAll("#focus-engine-tabs .pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#focus-engine-tabs .pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const eng = btn.dataset.engine;
        document.getElementById("countdown-presets")?.classList.toggle("hidden", eng === "breathing" || eng === "flowtime");
        document.getElementById("breathing-presets")?.classList.toggle("hidden", eng !== "breathing");
        Studio.setEngine(eng);
      });
    });

    document.querySelectorAll("#countdown-presets .mini-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#countdown-presets .mini-chip").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const mins = Number(btn.dataset.mins || 25);
        document.getElementById("studio-custom-mins").value = String(mins);
        Studio.setDurationMinutes(mins);
      });
    });

    document.getElementById("studio-custom-mins")?.addEventListener("change", (e) => {
      Studio.setDurationMinutes(Number(e.target.value || 25));
    });

    document.querySelectorAll("#breathing-presets .mini-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#breathing-presets .mini-chip").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        Studio.getTimerState().breathPattern = btn.dataset.breath;
      });
    });

    document.getElementById("studio-slot-selector")?.addEventListener("change", (e) => {
      Studio.getTimerState().boundSlotId = e.target.value;
      const lbl = document.getElementById("studio-active-slot-bind");
      if (lbl) lbl.textContent = e.target.value ? `Bound: ${e.target.selectedOptions[0].textContent}` : "Unbound Deep Work Session";
    });

    document.getElementById("studio-start-btn")?.addEventListener("click", () => {
      if (Studio.getTimerState().running) Studio.pauseTimer();
      else Studio.startTimer();
    });
    document.getElementById("studio-lap-btn")?.addEventListener("click", () => Studio.recordLapSplit());
    document.getElementById("studio-reset-btn")?.addEventListener("click", () => Studio.resetTimer());
    document.getElementById("studio-finish-btn")?.addEventListener("click", () => Studio.completeAndLogSession());
    document.getElementById("studio-distraction-btn")?.addEventListener("click", () => Studio.logDistractionPenalty());
    document.getElementById("studio-urge-btn")?.addEventListener("click", () => Studio.launchUrgeBreaker());
    document.getElementById("claim-urge-victory-btn")?.addEventListener("click", () => Studio.claimUrgeVictory());

    document.getElementById("launch-pip-btn")?.addEventListener("click", async () => {
      try {
        const active = await Studio.togglePictureInPicture();
        showToast(active ? "Floating PiP Timer active." : "PiP Timer closed.");
      } catch (err) {
        showToast(err.message);
      }
    });

    // Mini Zen Dock
    document.getElementById("mzd-toggle-btn")?.addEventListener("click", () => {
      if (Studio.getTimerState().running) Studio.pauseTimer();
      else Studio.startTimer();
    });
    document.getElementById("mzd-jump-btn")?.addEventListener("click", () => switchTab("home"));

    // 3-Layer DSP Mixer
    document.getElementById("dsp-binaural-select")?.addEventListener("change", (e) => {
      Studio.setBinauralLayer(e.target.value, document.getElementById("dsp-binaural-vol")?.value);
    });
    document.getElementById("dsp-binaural-vol")?.addEventListener("input", (e) => {
      Studio.updateBinauralVolume(e.target.value);
    });

    document.getElementById("dsp-noise-select")?.addEventListener("change", (e) => {
      Studio.setAcousticNoiseLayer(e.target.value, document.getElementById("dsp-noise-vol")?.value);
    });
    document.getElementById("dsp-noise-vol")?.addEventListener("input", (e) => {
      Studio.updateNoiseVolume(e.target.value);
    });

    document.getElementById("dsp-vault-play-btn")?.addEventListener("click", async (e) => {
      const trackId = document.getElementById("dsp-vault-track-select")?.value;
      const vol = document.getElementById("dsp-vault-vol")?.value;
      if (!trackId) {
        showToast("Upload an audio file in the Vault tab first.");
        return;
      }
      const playing = await Studio.toggleVaultTrackPlayback(trackId, vol);
      e.currentTarget.textContent = playing ? "Pause" : "Play";
    });
    document.getElementById("dsp-vault-vol")?.addEventListener("input", (e) => {
      Studio.setVaultTrackVolume(e.target.value);
    });

    document.getElementById("dsp-master-kill-btn")?.addEventListener("click", () => {
      Studio.killAllDsp();
      document.getElementById("dsp-binaural-select").value = "none";
      document.getElementById("dsp-noise-select").value = "none";
      document.getElementById("dsp-vault-play-btn").textContent = "Play";
      showToast("All DSP audio layers stopped.");
    });

    // Distraction Park Inbox
    document.getElementById("park-thought-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("park-thought-input");
      if (!input || !input.value.trim()) return;
      const st = S.getState();
      st.parkedThoughts.unshift({ text: input.value.trim(), ts: Date.now() });
      input.value = "";
      S.saveState();
      renderParkedThoughts();
    });
    document.getElementById("clear-parked-thoughts-btn")?.addEventListener("click", () => {
      S.getState().parkedThoughts = [];
      S.saveState();
      renderParkedThoughts();
    });

    // Mission Tab Controls
    document.querySelectorAll("[data-domino]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mins = Number(btn.dataset.domino || 0);
        const st = S.getState();
        st.dominoShiftMins = mins === 0 ? 0 : (st.dominoShiftMins || 0) + mins;
        S.saveState();
        refreshAll();
        showToast(mins === 0 ? "Domino shift reset." : `Remaining slots shifted +${mins}m.`);
      });
    });

    document.getElementById("daily-phone-mins-input")?.addEventListener("change", (e) => {
      const todayKey = S.getLogicalDateKey();
      const day = S.ensureDayRecord(todayKey);
      day.phoneMins = Math.max(0, Number(e.target.value || 0));
      S.saveState();
      refreshAll();
    });

    document.querySelectorAll("#daily-context-tags .ctx-tag").forEach((btn) => {
      btn.addEventListener("click", () => {
        const day = S.ensureDayRecord(S.getLogicalDateKey());
        const tag = btn.dataset.tag;
        const idx = day.tags.indexOf(tag);
        if (idx >= 0) day.tags.splice(idx, 1);
        else day.tags.push(tag);
        S.saveState();
        renderMissionTab();
      });
    });

    document.getElementById("daily-note-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("daily-note-input");
      if (!input) return;
      const day = S.ensureDayRecord(S.getLogicalDateKey());
      day.note = input.value.trim();
      S.saveState();
      showToast("Daily debrief saved.");
    });

    // Late Score Modal
    document.querySelectorAll("[data-late-pct]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!lateTargetSlotId) return;
        const pct = Number(btn.dataset.latePct);
        logSlotStatus(lateTargetSlotId, pct > 0 ? "late" : "missed", pct / 100);
        document.getElementById("late-score-modal")?.classList.add("hidden");
      });
    });

    document.getElementById("late-custom-slider")?.addEventListener("input", (e) => {
      document.getElementById("late-custom-pct-lbl").textContent = `${e.target.value}%`;
    });

    document.getElementById("apply-custom-late-btn")?.addEventListener("click", () => {
      if (!lateTargetSlotId) return;
      const pct = Number(document.getElementById("late-custom-slider")?.value || 50);
      logSlotStatus(lateTargetSlotId, pct > 0 ? "late" : "missed", pct / 100);
      document.getElementById("late-score-modal")?.classList.add("hidden");
    });

    // Proof-of-Work Modal
    const openPow = () => document.getElementById("pow-modal")?.classList.remove("hidden");
    document.getElementById("studio-pow-btn")?.addEventListener("click", openPow);
    document.getElementById("mission-log-pow-btn")?.addEventListener("click", openPow);

    document.getElementById("pow-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const titleIn = document.getElementById("pow-title-input");
      const linkIn = document.getElementById("pow-link-input");
      const autoSm2 = document.getElementById("pow-auto-sm2-chk")?.checked;
      if (!titleIn || !titleIn.value.trim()) return;

      const st = S.getState();
      const todayKey = S.getLogicalDateKey();
      const day = S.ensureDayRecord(todayKey);
      day.powArtifacts.unshift({
        id: `pow_${Date.now()}`,
        title: titleIn.value.trim(),
        link: linkIn?.value.trim() || "",
        ts: todayKey
      });
      st.stats.powCount = Number(st.stats.powCount || 0) + 1;
      S.addXp(30);

      if (autoSm2) {
        st.flashcards.unshift({
          id: `fc_${Date.now()}`,
          subject: "Proof-of-Work",
          isCode: false,
          front: `Recall key architecture / lesson from: ${titleIn.value.trim()}`,
          back: linkIn?.value.trim() || "Review your shipped deliverable and verify edge cases.",
          interval: 1,
          repetition: 0,
          easeFactor: 2.5,
          dueDate: todayKey
        });
      }

      titleIn.value = "";
      if (linkIn) linkIn.value = "";
      S.saveState();
      document.getElementById("pow-modal")?.classList.add("hidden");
      refreshAll();
      showToast("Proof-of-Work committed (+30 XP)!");
    });

    // Mode & Slot Architect Modal
    const openModeEditor = () => {
      document.getElementById("edit-slot-id").value = "";
      document.getElementById("slot-form-heading").textContent = "Add New Schedule Slot";
      document.getElementById("mode-editor-modal")?.classList.remove("hidden");
    };
    document.getElementById("open-mode-editor-btn")?.addEventListener("click", openModeEditor);
    document.getElementById("quick-add-slot-btn")?.addEventListener("click", openModeEditor);
    document.getElementById("open-weekly-review-btn")?.addEventListener("click", openWeeklyReview);

    document.getElementById("create-custom-mode-btn")?.addEventListener("click", () => {
      const nameIn = document.getElementById("new-mode-name-input");
      if (!nameIn || !nameIn.value.trim()) return;
      const st = S.getState();
      const id = `custom_${Date.now()}`;
      st.modes[id] = { id, name: nameIn.value.trim(), builtIn: false, description: "Custom user schedule mode", slots: [] };
      st.activeModeId = id;
      nameIn.value = "";
      S.saveState();
      refreshAll();
      showToast("Created custom mode.");
    });

    document.getElementById("clone-current-mode-btn")?.addEventListener("click", () => {
      const st = S.getState();
      const src = st.modes[st.activeModeId];
      if (!src) return;
      const id = `clone_${Date.now()}`;
      st.modes[id] = {
        id,
        name: `${src.name} (Copy)`,
        builtIn: false,
        description: src.description,
        slots: JSON.parse(JSON.stringify(src.slots))
      };
      st.activeModeId = id;
      S.saveState();
      refreshAll();
      showToast("Cloned active mode.");
    });

    document.getElementById("delete-custom-mode-btn")?.addEventListener("click", () => {
      const st = S.getState();
      const cur = st.modes[st.activeModeId];
      if (!cur || cur.builtIn) {
        showToast("Built-in modes cannot be deleted.");
        return;
      }
      delete st.modes[cur.id];
      st.activeModeId = Object.keys(st.modes)[0];
      S.saveState();
      refreshAll();
      showToast("Deleted custom mode.");
    });

    document.getElementById("slot-editor-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const st = S.getState();
      const mode = st.modes[st.activeModeId];
      if (!mode) return;

      const editId = document.getElementById("edit-slot-id").value;
      const slotData = {
        id: editId || `sl_${Date.now()}`,
        start: document.getElementById("slot-start-input").value,
        end: document.getElementById("slot-end-input").value,
        title: document.getElementById("slot-title-input").value.trim(),
        category: document.getElementById("slot-cat-select").value,
        points: Number(document.getElementById("slot-pts-input").value || 20),
        minViable: document.getElementById("slot-minviable-input").value.trim()
      };

      if (editId) {
        const idx = mode.slots.findIndex((s) => s.id === editId);
        if (idx >= 0) mode.slots[idx] = slotData;
      } else {
        mode.slots.push(slotData);
      }

      mode.slots.sort((a, b) => parseTimeMins(a.start) - parseTimeMins(b.start));
      S.saveState();
      document.getElementById("mode-editor-modal")?.classList.add("hidden");
      refreshAll();
      showToast("Schedule slot saved.");
    });

    // Telemetry Heatmap Selector
    document.getElementById("heatmap-metric-select")?.addEventListener("change", (e) => {
      Pro.renderHeatmapSvg(e.target.value);
    });

    // Explore Sub-Tabs & Forms
    document.querySelectorAll("#explore-subtabs .pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchExplorePane(btn.dataset.exview));
    });

    document.getElementById("toggle-add-card-btn")?.addEventListener("click", () => {
      document.getElementById("sm2-add-form")?.classList.toggle("hidden");
    });

    document.getElementById("sm2-add-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const st = S.getState();
      st.flashcards.unshift({
        id: `fc_${Date.now()}`,
        subject: document.getElementById("sm2-subject-input").value.trim() || "General",
        isCode: document.getElementById("sm2-is-code-select").value === "code",
        front: document.getElementById("sm2-front-input").value.trim(),
        back: document.getElementById("sm2-back-input").value.trim(),
        interval: 1,
        repetition: 0,
        easeFactor: 2.5,
        dueDate: S.getLogicalDateKey()
      });
      document.getElementById("sm2-front-input").value = "";
      document.getElementById("sm2-back-input").value = "";
      S.saveState();
      Pro.renderSm2Arena();
      showToast("Flashcard added to SM-2 deck.");
    });

    document.getElementById("yt-theatre-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      Pro.loadYouTubeTheatre(document.getElementById("yt-url-input")?.value);
    });

    const notesArea = document.getElementById("theatre-notes-textarea");
    if (notesArea) {
      notesArea.value = S.getState().theatreNotes || "";
      notesArea.addEventListener("input", () => {
        S.getState().theatreNotes = notesArea.value;
        S.saveState();
      });
    }

    document.getElementById("export-theatre-notes-btn")?.addEventListener("click", () => {
      navigator.clipboard?.writeText(S.getState().theatreNotes || "");
      showToast("Study notes copied to clipboard.");
    });

    document.querySelectorAll("#cartridge-category-pills .pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#cartridge-category-pills .pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeCartridgeFilter = btn.dataset.ccat;
        renderExploreCatalogs();
      });
    });

    document.getElementById("live-resource-search-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      Pro.fetchLiveResources(
        document.getElementById("live-resource-query")?.value,
        document.getElementById("live-api-source-select")?.value
      );
    });

    // Vault Tab Controls
    document.getElementById("preview-alarm-btn")?.addEventListener("click", () => {
      const motif = document.getElementById("alarm-motif-select")?.value;
      const boost = document.getElementById("alarm-boost-slider")?.value;
      Studio.playMotifAlarm(motif, boost, true);
      showToast("Auditioning classical alarm motif...");
    });
    document.getElementById("stop-alarm-btn")?.addEventListener("click", () => {
      Studio.stopAlarm();
      showToast("Alarm stopped.");
    });
    document.getElementById("export-ics-btn")?.addEventListener("click", () => S.exportScheduleIcs());

    document.getElementById("alarm-boost-slider")?.addEventListener("input", (e) => {
      document.getElementById("alarm-boost-label").textContent = `${e.target.value}%`;
    });

    document.getElementById("upload-audio-vault-input")?.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        await S.saveAudioTrackToDB(f);
      }
      e.target.value = "";
      renderVaultTab();
      showToast(`Uploaded ${files.length} track(s) to IndexedDB Vault.`);
    });

    document.querySelectorAll("#png-template-selector .pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#png-template-selector .pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        Pro.renderPngCard(btn.dataset.tpl);
      });
    });

    document.getElementById("png-privacy-shield-chk")?.addEventListener("change", (e) => {
      S.getState().settings.hideNotesOnPng = e.target.checked;
      S.saveState();
      Pro.renderPngCard();
    });

    document.getElementById("download-png-card-btn")?.addEventListener("click", () => Pro.downloadPngCard());
    document.getElementById("share-png-card-btn")?.addEventListener("click", () => Pro.sharePngCard());

    document.querySelectorAll("#theme-selector-grid .theme-swatch").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.getState().settings.theme = btn.dataset.themeId;
        S.saveState();
        applyVisualCalibration();
      });
    });

    document.getElementById("save-system-settings-btn")?.addEventListener("click", () => {
      const st = S.getState();
      st.settings.operatorName = document.getElementById("set-operator-name").value.trim() || "Operator";
      st.settings.timezone = document.getElementById("set-timezone-select").value;
      st.settings.rolloverHour = Number(document.getElementById("set-rollover-hour").value);
      st.settings.phoneCapMins = Math.max(15, Number(document.getElementById("set-phone-cap").value || 180));
      st.settings.glowIntensity = Number(document.getElementById("set-glow-intensity").value || 100);
      st.settings.surfaceContrast = Number(document.getElementById("set-surface-contrast").value || 100);
      st.settings.alarmMotif = document.getElementById("alarm-motif-select").value;
      st.settings.alarmBoost = Number(document.getElementById("alarm-boost-slider").value || 180);
      st.settings.alarmDaemonEnabled = document.getElementById("alarm-daemon-enabled-chk").checked;
      S.saveState();
      refreshAll();
      showToast("System calibration saved.");
    });

    // Data Portability & Demo Data
    document.getElementById("btn-export-json")?.addEventListener("click", () => S.exportJsonBackup());
    document.getElementById("btn-export-csv")?.addEventListener("click", () => S.exportCsvTelemetry());
    document.getElementById("btn-export-md")?.addEventListener("click", () => S.exportMarkdownDossier());

    document.getElementById("input-import-json")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          S.importJsonBackup(String(reader.result));
          refreshAll();
          showToast("Backup restored & migrated to Schema v5!");
        } catch (err) {
          showToast(`Import failed: ${err.message}`);
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    document.getElementById("btn-load-demo")?.addEventListener("click", () => {
      S.loadDemoData();
      refreshAll();
      showToast("30-Day Demo Telemetry loaded.");
    });

    document.getElementById("btn-clear-demo")?.addEventListener("click", () => {
      S.clearDemoData();
      refreshAll();
      showToast("Demo data cleared.");
    });

    let resetArmed = false;
    document.getElementById("btn-factory-reset")?.addEventListener("click", (e) => {
      if (!resetArmed) {
        resetArmed = true;
        e.currentTarget.textContent = "Confirm Erase All?";
        setTimeout(() => {
          resetArmed = false;
          if (e.currentTarget) e.currentTarget.textContent = "Factory Reset";
        }, 4000);
        return;
      }
      resetArmed = false;
      e.currentTarget.textContent = "Factory Reset";
      S.factoryReset();
      refreshAll();
      showToast("Comeback OS reset to factory defaults.");
    });

    // Onboarding Wizard
    document.getElementById("reopen-onboarding-btn")?.addEventListener("click", () => {
      document.getElementById("onboarding-modal")?.classList.remove("hidden");
    });

    document.querySelectorAll("#ob-archetype-grid .arch-card").forEach((card) => {
      card.addEventListener("click", () => {
        document.querySelectorAll("#ob-archetype-grid .arch-card").forEach((c) => c.classList.remove("active"));
        card.classList.add("active");
        selectedOnboardingArch = card.dataset.arch;
      });
    });

    document.getElementById("ob-skip-btn")?.addEventListener("click", () => {
      S.getState().onboardingComplete = true;
      S.saveState();
      document.getElementById("onboarding-modal")?.classList.add("hidden");
    });

    document.getElementById("onboarding-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const st = S.getState();
      st.onboardingComplete = true;
      st.settings.operatorName = document.getElementById("ob-name-input").value.trim() || "Operator";
      st.settings.archetype = selectedOnboardingArch;
      st.settings.phoneCapMins = Math.max(30, Number(document.getElementById("ob-phone-cap-input").value || 180));
      if (selectedOnboardingArch === "exam") st.activeModeId = "exam_sprint";
      S.saveState();
      document.getElementById("onboarding-modal")?.classList.add("hidden");
      refreshAll();
      showToast("Comeback OS v5.0 calibrated and ready.");
    });
  }

  /* ========================================================================
     BOOT SEQUENCE & SERVICE WORKER REGISTRATION
     ======================================================================== */
  function boot() {
    bindGlobalEvents();
    renderExploreCatalogs();
    refreshAll();
    Studio.syncStudioUi();
    startClockAndAlarmDaemon();

    // Handle URL shortcut query actions (from manifest.json shortcuts)
    const params = new URLSearchParams(window.location.search);
    const shortcut = params.get("action");
    if (shortcut === "focus") {
      switchTab("home");
      Studio.setEngine("countdown", 25);
    } else if (shortcut === "mission") {
      switchTab("mission");
    } else if (shortcut === "urge") {
      Studio.launchUrgeBreaker();
    } else if (shortcut === "sm2") {
      switchTab("explore");
      switchExplorePane("sm2");
    }

    if (!S.getState().onboardingComplete) {
      document.getElementById("onboarding-modal")?.classList.remove("hidden");
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  global.ComebackApp = {
    switchTab,
    switchExplorePane,
    refreshAll,
    showToast
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
