/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — app.js
   Master Orchestration & Runtime Controller:
   - Real-Time Clock Daemon (1Hz) + 03:00 AM Logical Day Rollover + Alarm Watchdog
   - Zero-Default Boot HUD + Dynamic Reactor Core SVG Segment Engine
   - Schedules Hub (College Mode 20, Study/Holiday Mode 20, Custom N-Session
     Architect with Live Proportional Math Preview & JSON Import/Export)
   - Swipeable Session Execution Timeline (Right = 100%, Left = Late %)
   - Custom N-Session Builder Rows (17, 20, 22, 30+ sessions supported)
   - Explore Hub Controller (SM-2 Arena, YouTube Study Theatre, CS Cartridges,
     Indian Student Opportunities Radar, Open Library & Dev.to Live Feeds)
   - Vault Controller (20 Alarm Motifs, IndexedDB Audio Upload/Playback,
     PNG Receipt Studio, 6 Themes, System Calibration, v5 Backup/Restore)
   - Cmd+K Global Command Palette, 10s Urge Shield, Weekly Review & Onboarding
   ========================================================================== */

(function (global) {
  "use strict";

  const App = {
    activeTab: "home",
    filterPendingOnly: false,
    lateTargetSlotId: null,
    inspectedScheduleId: null,
    urgeTimerId: null,
    urgeSecondsLeft: 10,
    toastTimeout: null
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const rack = document.getElementById("toast-rack");
    if (!rack) return;
    rack.innerHTML = `<div class="toast-pill"><span>${escapeHtml(msg)}</span></div>`;
    if (App.toastTimeout) clearTimeout(App.toastTimeout);
    App.toastTimeout = setTimeout(() => {
      rack.innerHTML = "";
    }, 3600);
  }

  /* ========================================================================
     1. THEME, CALIBRATION & NAVIGATION ROUTER
     ======================================================================== */
  function applyVisualSettings() {
    const st = global.ComebackStorage.getState();
    const s = st.settings;
    document.documentElement.setAttribute("data-theme", s.theme || "obsidian");
    document.documentElement.style.setProperty("--glow-mult", String((Number(s.glowIntensity) || 100) / 100));
    document.documentElement.style.setProperty("--contrast-mult", String((Number(s.surfaceContrast) || 100) / 100));

    document.querySelectorAll(".theme-swatch").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.themeId === (s.theme || "obsidian"));
    });
  }

  function switchTab(tabId) {
    App.activeTab = tabId;
    document.querySelectorAll(".os-tab").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${tabId}`);
    });
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabId);
    });
    updateMiniZenDock();

    if (tabId === "telemetry") {
      renderTelemetryView();
    } else if (tabId === "explore") {
      global.ComebackPro?.renderSm2Arena();
      renderCartridgesGrid("all");
      renderOpportunitiesGrid();
    } else if (tabId === "vault") {
      refreshAudioVaultUI();
      global.ComebackPro?.renderPngCard();
    }
  }

  function updateMiniZenDock() {
    const dock = document.getElementById("mini-zen-dock");
    if (!dock) return;
    const isRunning = global.ComebackStudio?.state?.running;
    const shouldShow = Boolean(isRunning && App.activeTab !== "home");
    dock.classList.toggle("hidden", !shouldShow);

    const slotSel = document.getElementById("studio-slot-selector");
    const slotLbl = document.getElementById("mzd-slot-lbl");
    if (slotLbl && slotSel) {
      const opt = slotSel.options[slotSel.selectedIndex];
      slotLbl.textContent = opt && opt.value ? opt.textContent : "Deep Work Sprint";
    }
  }

  /* ========================================================================
     2. REAL-TIME 1HZ CLOCK DAEMON & CURRENT SLOT DETECTOR
     ======================================================================== */
  function startClockDaemon() {
    const tick = () => {
      const S = global.ComebackStorage;
      const now = S.getEffectiveNow();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");

      const clockEl = document.getElementById("header-live-clock");
      if (clockEl) clockEl.textContent = `${hh}:${mm}:${ss}`;

      const tz = S.getState().settings.timezone;
      const tzEl = document.getElementById("header-tz-badge");
      if (tzEl) {
        tzEl.textContent =
          tz === "auto"
            ? Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop().slice(0, 6).toUpperCase()
            : tz.split("/").pop().slice(0, 6).toUpperCase();
      }

      const dayKey = S.getLogicalDayKey(now);
      const dayChip = document.getElementById("header-logical-day-chip");
      if (dayChip) dayChip.textContent = `DAY: ${dayKey}`;

      const hudDate = document.getElementById("hud-logical-date");
      if (hudDate) hudDate.textContent = `LOGICAL DAY · ${dayKey}`;

      global.ComebackStudio?.evaluateLiveScheduleAlarms(now);
      updateLiveScheduleNowPlaying(now);
    };

    tick();
    setInterval(tick, 1000);
  }

  function parseTimeMins(hhmm) {
    const [h, m] = String(hhmm || "00:00").split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function formatMinsToHHMM(totalMins) {
    const wrapped = ((totalMins % 1440) + 1440) % 1440;
    const h = String(Math.floor(wrapped / 60)).padStart(2, "0");
    const m = String(wrapped % 60).padStart(2, "0");
    return `${h}:${m}`;
  }

  function findCurrentSlotContext(nowDate) {
    const S = global.ComebackStorage;
    const sched = S.getActiveSchedule();
    if (!sched || !sched.slots || sched.slots.length === 0) return null;

    const day = S.getDayRecord(S.getLogicalDayKey(nowDate));
    const offset = Number(day.dominoOffsetMins) || 0;
    const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();

    let activeSlot = null;
    let nextSlot = null;
    let progressPct = 0;

    for (let i = 0; i < sched.slots.length; i++) {
      const sl = sched.slots[i];
      const s = parseTimeMins(sl.start) + offset;
      const e = parseTimeMins(sl.end) + offset;
      if (nowMins >= s && nowMins < e) {
        activeSlot = sl;
        progressPct = Math.min(100, Math.max(0, Math.round(((nowMins - s) / Math.max(1, e - s)) * 100)));
        break;
      }
      if (!nextSlot && s > nowMins) {
        nextSlot = sl;
      }
    }

    return {
      sched,
      offset,
      activeSlot,
      nextSlot,
      progressPct
    };
  }

  function updateLiveScheduleNowPlaying(nowDate) {
    const S = global.ComebackStorage;
    const emptyBox = document.getElementById("hud-no-schedule-state");
    const activeBox = document.getElementById("hud-active-schedule-state");
    const headerPill = document.getElementById("header-schedule-pill");
    const headerModeName = document.getElementById("header-active-mode-name");

    const ctx = findCurrentSlotContext(nowDate || S.getEffectiveNow());

    if (!ctx) {
      emptyBox?.classList.remove("hidden");
      activeBox?.classList.add("hidden");
      headerPill?.classList.remove("active-schedule");
      if (headerModeName) headerModeName.textContent = "NO SCHEDULE ACTIVE";
      return;
    }

    emptyBox?.classList.add("hidden");
    activeBox?.classList.remove("hidden");
    headerPill?.classList.add("active-schedule");
    if (headerModeName) headerModeName.textContent = ctx.sched.name.toUpperCase();

    const modePill = document.getElementById("np-mode-pill");
    const winEl = document.getElementById("np-slot-window");
    const titleEl = document.getElementById("np-slot-title");
    const mvEl = document.getElementById("np-slot-minviable");
    const progEl = document.getElementById("np-slot-progress");

    if (modePill) {
      modePill.textContent = `${ctx.sched.name.toUpperCase()} · ${ctx.sched.slots.length} SESSIONS`;
    }

    const target = ctx.activeSlot || ctx.nextSlot || ctx.sched.slots[0];
    if (target) {
      const sFmt = formatMinsToHHMM(parseTimeMins(target.start) + ctx.offset);
      const eFmt = formatMinsToHHMM(parseTimeMins(target.end) + ctx.offset);
      if (winEl) winEl.textContent = `${sFmt} – ${eFmt}`;
      if (titleEl) {
        titleEl.textContent = ctx.activeSlot
          ? target.title
          : `Upcoming: ${target.title}`;
      }
      if (mvEl) {
        mvEl.textContent = `Min-Viable: ${target.minViable || "Execute core block"}`;
      }
      if (progEl) {
        progEl.style.width = `${ctx.activeSlot ? ctx.progressPct : 0}%`;
      }
    }
  }

  /* ========================================================================
     3. HERO REACTOR CORE & VIEW 1 HUD RENDERER
     ======================================================================== */
  function renderHeroAndReactor() {
    const S = global.ComebackStorage;
    const st = S.getState();
    const todayKey = S.getLogicalDayKey();
    const day = S.getDayRecord(todayKey);
    const sc = S.computeDayScore(todayKey);
    const streaks = S.recalculateStreaksAndShields();
    const rank = S.getRankInfo();

    // Header Rank & Greeting
    const headerRank = document.getElementById("header-rank-badge");
    if (headerRank) {
      headerRank.textContent = `LVL ${rank.current.level} · ${rank.current.name.toUpperCase()}`;
    }

    const greetEl = document.getElementById("hud-greeting-text");
    if (greetEl) {
      const hr = S.getEffectiveNow().getHours();
      const salutation = hr < 12 ? "Good Morning" : hr < 17 ? "Good Afternoon" : "Good Evening";
      greetEl.textContent = `${salutation}, ${st.settings.operatorName || "Operator"}.`;
    }

    // Thermal Badge
    const phoneCap = Number(st.settings.phoneCapMins) || 180;
    const phoneMins = Number(day.phoneMins) || 0;
    const thermalEl = document.getElementById("hud-thermal-badge");
    if (thermalEl) {
      thermalEl.classList.remove("warm", "overheat");
      if (phoneMins > phoneCap) {
        thermalEl.textContent = `PHONE THERMAL: OVERHEAT (-${sc.phonePenalty} PTS)`;
        thermalEl.classList.add("overheat");
      } else if (phoneMins > phoneCap * 0.75) {
        thermalEl.textContent = `PHONE THERMAL: WARM (${phoneMins}/${phoneCap}M)`;
        thermalEl.classList.add("warm");
      } else {
        thermalEl.textContent = `PHONE THERMAL: COOL (${phoneMins}/${phoneCap}M)`;
      }
    }

    // Reactor SVG Arc & Orbital Nodes
    const arc = document.getElementById("reactor-score-arc");
    const pctEl = document.getElementById("reactor-score-pct");
    const ptsEl = document.getElementById("reactor-pts-label");
    const stateTag = document.getElementById("reactor-state-label");
    const ratioEl = document.getElementById("reactor-session-ratio");
    const segmentsGroup = document.getElementById("reactor-slot-segments");

    const circumference = 515.22;
    if (arc) {
      arc.style.strokeDashoffset = String(circumference * (1 - sc.pct / 100));
    }
    if (pctEl) pctEl.textContent = `${sc.pct}%`;
    if (ptsEl) ptsEl.textContent = `${sc.finalPts} / 1000 PTS`;
    if (stateTag) {
      stateTag.textContent = sc.hasSchedule
        ? sc.pct >= 75
          ? "OPTIMAL FLOW"
          : "ROUTINE ACTIVE"
        : "ZERO-DEFAULT STANDBY";
    }
    if (ratioEl) {
      ratioEl.textContent = sc.hasSchedule
        ? `${sc.completedCount} / ${sc.totalSessions} SESSIONS`
        : "UNSCHEDULED MODE";
    }

    // Render orbital nodes around reactor ring for each active session
    if (segmentsGroup) {
      if (!sc.hasSchedule || sc.slotBreakdown.length === 0) {
        segmentsGroup.innerHTML = "";
      } else {
        const total = sc.slotBreakdown.length;
        const rOrbit = 94;
        segmentsGroup.innerHTML = sc.slotBreakdown
          .map((item, i) => {
            const ang = (Math.PI * 2 * i) / total;
            const cx = 130 + rOrbit * Math.cos(ang);
            const cy = 130 + rOrbit * Math.sin(ang);
            const fill =
              item.status === "ontime"
                ? "#00f5d4"
                : item.status === "late"
                ? "#f59e0b"
                : item.status === "missed"
                ? "#f43f5e"
                : "rgba(255,255,255,0.2)";
            return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.4" fill="${fill}" />`;
          })
          .join("");
      }
    }

    // 5 Hardware KPIs
    const fdr = phoneMins > 0 ? ((day.focusMins || 0) / phoneMins).toFixed(1) : (day.focusMins || 0).toFixed(1);
    document.getElementById("hud-streak-val").textContent = `${streaks.currentStreak}d`;
    document.getElementById("hud-integrity-val").textContent = `${streaks.integrity30}%`;
    document.getElementById("hud-shields-val").textContent = `${streaks.cryoShields}/4`;
    document.getElementById("hud-focus-mins").textContent = `${day.focusMins || 0}m`;
    document.getElementById("hud-fdr-val").textContent = `${fdr}x`;

    // Sync Studio Slot Selector Dropdown
    const slotSel = document.getElementById("studio-slot-selector");
    if (slotSel) {
      const prevVal = slotSel.value;
      const sched = S.getActiveSchedule();
      let opts = `<option value="">Unbound Deep Work Sprint</option>`;
      if (sched && sched.slots) {
        sched.slots.forEach((sl) => {
          opts += `<option value="${escapeHtml(sl.id)}">${escapeHtml(sl.start)} · ${escapeHtml(sl.title)}</option>`;
        });
      }
      slotSel.innerHTML = opts;
      if (prevVal) slotSel.value = prevVal;
    }

    renderDdayCards();
    renderParkedThoughts();
    updateLiveScheduleNowPlaying();
  }

  function renderDdayCards() {
    const row = document.getElementById("dday-cards-row");
    if (!row) return;
    const S = global.ComebackStorage;
    const st = S.getState();
    const todayMs = new Date(S.getLogicalDayKey() + "T00:00:00Z").getTime();

    row.innerHTML = (st.ddays || [])
      .map((dd) => {
        const targetMs = new Date(dd.date + "T00:00:00Z").getTime();
        const diffDays = Math.ceil((targetMs - todayMs) / 86400000);
        const label = diffDays > 0 ? `D-${diffDays}` : diffDays === 0 ? "D-DAY" : `D+${Math.abs(diffDays)}`;
        return `
          <div class="dday-pill-card">
            <div class="panel-header-row" style="margin-bottom:0">
              <span class="dday-days mono-num">${label}</span>
              <button type="button" class="btn btn-ghost btn-xs" data-del-dday="${escapeHtml(dd.id)}" aria-label="Remove Target">&times;</button>
            </div>
            <span class="dday-name">${escapeHtml(dd.title)}</span>
            <span class="slot-sub-meta mono-num">${escapeHtml(dd.date)}</span>
          </div>
        `;
      })
      .join("");

    row.querySelectorAll("[data-del-dday]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.ddays = st.ddays.filter((x) => x.id !== btn.dataset.delDday);
        S.saveState();
        renderDdayCards();
      });
    });
  }

  function renderParkedThoughts() {
    const list = document.getElementById("parked-thoughts-list");
    if (!list) return;
    const st = global.ComebackStorage.getState();
    if (!st.parkedThoughts || st.parkedThoughts.length === 0) {
      list.innerHTML = `<li class="block-sub">Distraction park empty. Stay locked in.</li>`;
      return;
    }
    list.innerHTML = st.parkedThoughts
      .map(
        (t, idx) => `
        <li class="parked-item">
          <span>${escapeHtml(t)}</span>
          <button type="button" class="btn btn-ghost btn-xs" data-del-park="${idx}">&times;</button>
        </li>
      `
      )
      .join("");

    list.querySelectorAll("[data-del-park]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.parkedThoughts.splice(Number(btn.dataset.delPark), 1);
        global.ComebackStorage.saveState();
        renderParkedThoughts();
      });
    });
  }

  /* ========================================================================
     4. SCHEDULES HUB & CUSTOM N-SESSION BUILDER
     ======================================================================== */
  function renderSchedulesView() {
    const S = global.ComebackStorage;
    const st = S.getState();
    const activeSched = S.getActiveSchedule();
    const todayKey = S.getLogicalDayKey();
    const day = S.getDayRecord(todayKey);
    const sc = S.computeDayScore(todayKey);

    // Highlight Built-In Cards
    document.querySelectorAll("[data-schedule-card]").forEach((card) => {
      card.classList.toggle("is-active", card.dataset.scheduleCard === st.activeScheduleId);
    });

    // Render Custom Schedules Shelf
    const customGrid = document.getElementById("custom-schedules-grid");
    const customList = Object.values(st.customSchedules || {});
    if (customGrid) {
      if (customList.length === 0) {
        customGrid.innerHTML = `
          <div class="empty-shelf-banner">
            <span>No custom schedules created yet. Click <strong>+ Create Custom Schedule</strong> to build a custom College Mode, Holiday Mode, or Exam Sprint with 17, 22, 30, or any number of sessions.</span>
          </div>
        `;
      } else {
        customGrid.innerHTML = customList
          .map((cs) => {
            const n = cs.slots.length;
            const perPts = n > 0 ? (1000 / n).toFixed(2) : "0";
            const isAct = st.activeScheduleId === cs.id;
            return `
              <div class="schedule-select-card ${isAct ? "is-active" : ""}">
                <div class="sc-card-top">
                  <span class="eyebrow-tag">CUSTOM · ${n} SESSIONS</span>
                  <span class="mono-num sc-pts-pill">${perPts} PTS / SESSION</span>
                </div>
                <h3 class="sc-card-title">${escapeHtml(cs.name)}</h3>
                <p class="sc-card-desc">${escapeHtml(cs.description)}</p>
                <div class="sc-card-footer">
                  <button type="button" class="btn btn-primary btn-xs" data-activate-schedule="${escapeHtml(cs.id)}">${isAct ? "Active ✓" : "Activate"}</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-inspect-schedule="${escapeHtml(cs.id)}">Inspect</button>
                  <button type="button" class="btn btn-danger btn-xs" data-delete-schedule="${escapeHtml(cs.id)}">Delete</button>
                </div>
              </div>
            `;
          })
          .join("");
      }
    }

    // Bind Activate / Inspect / Delete buttons across built-in and custom cards
    document.querySelectorAll("[data-activate-schedule]").forEach((btn) => {
      btn.onclick = () => {
        const chosen = S.activateSchedule(btn.dataset.activateSchedule);
        if (chosen) {
          showToast(`Activated ${chosen.name} (${chosen.slots.length} sessions · ${(1000 / chosen.slots.length).toFixed(2)} pts/session).`);
          refreshAllViews();
        }
      };
    });

    document.querySelectorAll("[data-inspect-schedule]").forEach((btn) => {
      btn.onclick = () => openScheduleInspector(btn.dataset.inspectSchedule);
    });

    document.querySelectorAll("[data-delete-schedule]").forEach((btn) => {
      btn.onclick = () => {
        S.deleteCustomSchedule(btn.dataset.deleteSchedule);
        showToast("Custom schedule deleted.");
        refreshAllViews();
      };
    });

    // Toggle Active Schedule Workspace vs Unscheduled Card
    const workspace = document.getElementById("active-schedule-workspace");
    const unschedCard = document.getElementById("unscheduled-pow-card");
    const deactivateBtn = document.getElementById("deactivate-schedule-btn");

    if (!activeSched) {
      workspace?.classList.add("hidden");
      unschedCard?.classList.remove("hidden");
      deactivateBtn?.classList.add("hidden");
      renderPowFeed("unscheduled-pow-list", day.pow || []);
      return;
    }

    workspace?.classList.remove("hidden");
    unschedCard?.classList.add("hidden");
    deactivateBtn?.classList.remove("hidden");

    const n = activeSched.slots.length;
    document.getElementById("mission-math-formula-tag").textContent =
      `${n} SESSIONS × ${sc.avgPtsPerSession.toFixed(2)} AVG PTS = 1000 PTS (100%)`;
    document.getElementById("mission-mode-heading").textContent = activeSched.name;
    document.getElementById("math-total-n").textContent = String(n);
    document.getElementById("math-per-slot").textContent =
      `${sc.avgPtsPerSession.toFixed(1)} pts (${(100 / Math.max(1, n)).toFixed(1)}%)`;
    document.getElementById("math-earned-pts").textContent = `${sc.finalPts} / 1000 pts`;
    document.getElementById("math-phone-penalty").textContent = `-${sc.phonePenalty} pts`;
    document.getElementById("domino-active-offset").textContent = `Offset: ${day.dominoOffsetMins || 0}m`;

    // Phone Cap Bar
    const phoneCap = Number(st.settings.phoneCapMins) || 180;
    const phoneMins = Number(day.phoneMins) || 0;
    const phoneInput = document.getElementById("daily-phone-mins-input");
    if (phoneInput) phoneInput.value = String(phoneMins);
    const phonePct = Math.min(100, Math.round((phoneMins / phoneCap) * 100));
    const phoneFill = document.getElementById("phone-cap-bar-fill");
    if (phoneFill) phoneFill.style.width = `${phonePct}%`;
    const phoneTxt = document.getElementById("phone-cap-status-text");
    if (phoneTxt) {
      phoneTxt.textContent = `${phoneMins}m / ${phoneCap}m cap · ${
        phoneMins > phoneCap ? `OVERHEAT (-${sc.phonePenalty} pts)` : "COOL (0 Penalty)"
      }`;
    }

    // Context Tags
    document.querySelectorAll("#daily-context-tags .ctx-tag").forEach((tagBtn) => {
      tagBtn.classList.toggle("active", (day.tags || []).includes(tagBtn.dataset.tag));
    });

    // Debrief Note & PoW
    const noteEl = document.getElementById("daily-note-input");
    if (noteEl && document.activeElement !== noteEl) {
      noteEl.value = day.note || "";
    }
    renderPowFeed("today-pow-list", day.pow || []);

    // Session Timeline Cards
    document.getElementById("mission-completion-summary").textContent =
      `${sc.completedCount} of ${n} sessions executed · ${sc.finalPts}/1000 pts (${sc.pct}%)`;

    const listEl = document.getElementById("mission-slot-list");
    if (!listEl) return;

    const nowMins = S.getEffectiveNow().getHours() * 60 + S.getEffectiveNow().getMinutes();
    const offset = Number(day.dominoOffsetMins) || 0;

    const items = sc.slotBreakdown.filter((item) =>
      App.filterPendingOnly ? item.status === "pending" : true
    );

    listEl.innerHTML = items
      .map((item) => {
        const sl = item.slot;
        const sM = parseTimeMins(sl.start) + offset;
        const eM = parseTimeMins(sl.end) + offset;
        const isNow = nowMins >= sM && nowMins < eM;
        const statusCls = item.status !== "pending" ? `status-${item.status}` : "";

        return `
          <li class="slot-card ${isNow ? "active-now" : ""} ${statusCls}" data-slot-id="${escapeHtml(sl.id)}">
            <div class="slot-main-row">
              <div>
                <span class="slot-time-pill mono-num">${formatMinsToHHMM(sM)} – ${formatMinsToHHMM(eM)} · ${escapeHtml(sl.cat)}</span>
                <div class="slot-title-txt">${escapeHtml(sl.title)}</div>
                <div class="slot-sub-meta">Min-Viable: ${escapeHtml(sl.minViable || "Core block")}</div>
              </div>
              <div class="text-right">
                <strong class="mono-num text-accent">${item.earnedPts} / ${item.maxPts} pts</strong>
                <div class="slot-sub-meta mono-num">${item.status.toUpperCase()} (${item.creditPct}%)</div>
              </div>
            </div>
            <div class="slot-actions-bar">
              <div class="btn-cluster">
                <button type="button" class="btn btn-primary btn-xs" data-slot-act="ontime" data-sid="${escapeHtml(sl.id)}">On Time (100%)</button>
                <button type="button" class="btn btn-ghost btn-xs" data-slot-act="late" data-sid="${escapeHtml(sl.id)}">Late / Partial %</button>
                <button type="button" class="btn btn-danger btn-xs" data-slot-act="missed" data-sid="${escapeHtml(sl.id)}">Missed</button>
                <button type="button" class="btn btn-ghost btn-xs" data-slot-act="exempt" data-sid="${escapeHtml(sl.id)}">Exempt</button>
              </div>
              <div class="btn-cluster">
                <button type="button" class="btn btn-ghost btn-xs" data-slot-act="focus" data-sid="${escapeHtml(sl.id)}">Focus</button>
                <button type="button" class="btn btn-ghost btn-xs" data-slot-act="edit" data-sid="${escapeHtml(sl.id)}">Edit</button>
                ${item.status !== "pending" ? `<button type="button" class="btn btn-ghost btn-xs" data-slot-act="reset" data-sid="${escapeHtml(sl.id)}">Reset</button>` : ""}
              </div>
            </div>
          </li>
        `;
      })
      .join("");

    // Bind Slot Action Buttons & Touch Swipe Gestures
    listEl.querySelectorAll("[data-slot-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.dataset.sid;
        const act = btn.dataset.slotAct;
        if (act === "ontime") {
          S.logSlotExecution(sid, 100, "ontime");
          refreshAllViews();
        } else if (act === "late") {
          openLateScoreModal(sid);
        } else if (act === "missed") {
          S.logSlotExecution(sid, 0, "missed");
          refreshAllViews();
        } else if (act === "exempt") {
          S.logSlotExecution(sid, 0, "exempt");
          refreshAllViews();
        } else if (act === "reset") {
          S.clearSlotLog(sid);
          refreshAllViews();
        } else if (act === "focus") {
          const sel = document.getElementById("studio-slot-selector");
          if (sel) sel.value = sid;
          switchTab("home");
          global.ComebackStudio?.startTimer();
        } else if (act === "edit") {
          openSlotEditorModal(sid);
        }
      });
    });

    listEl.querySelectorAll(".slot-card").forEach((card) => {
      let startX = 0;
      card.addEventListener("touchstart", (e) => {
        startX = e.touches[0].clientX;
      }, { passive: true });
      card.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].clientX - startX;
        const sid = card.dataset.slotId;
        if (dx > 75) {
          S.logSlotExecution(sid, 100, "ontime");
          showToast("Swiped Right: Logged On Time (100%)");
          refreshAllViews();
        } else if (dx < -75) {
          openLateScoreModal(sid);
        }
      }, { passive: true });
    });
  }

  function renderPowFeed(containerId, items) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!items || items.length === 0) {
      el.innerHTML = `<p class="block-sub">No Proof-of-Work artifacts logged yet today.</p>`;
      return;
    }
    el.innerHTML = items
      .map(
        (p) => `
        <div class="pow-card">
          <div>
            <strong class="slot-title-txt">${escapeHtml(p.title)}</strong>
            ${p.link ? `<div class="slot-sub-meta">${escapeHtml(p.link)}</div>` : ""}
          </div>
          <span class="eyebrow-tag">+30 XP</span>
        </div>
      `
      )
      .join("");
  }

  /* ========================================================================
     5. CUSTOM N-SESSION SCHEDULE ARCHITECT MODAL (17, 20, 22, 30+ SESSIONS)
     ======================================================================== */
  function openCustomScheduleBuilder(prefillCount) {
    const modal = document.getElementById("custom-schedule-modal");
    const rowsContainer = document.getElementById("cs-session-rows-list");
    const nameInput = document.getElementById("cs-name-input");
    if (!modal || !rowsContainer) return;

    const count = prefillCount || 17;
    if (nameInput && !nameInput.value) {
      nameInput.value = `Custom ${count}-Session Routine`;
    }
    const seedSlots = global.COMEBACK_DATA.generateTemplateSlots(count);
    rowsContainer.innerHTML = seedSlots.map((sl) => buildCustomBuilderRowHTML(sl)).join("");
    updateCustomBuilderMathPreview();
    modal.classList.remove("hidden");
  }

  function buildCustomBuilderRowHTML(sl) {
    const cats = ["DSA & Coding", "Core Academics", "System Build", "Health & Mind", "Recovery & Logistics"];
    const catOpts = cats
      .map((c) => `<option value="${c}" ${sl.cat === c ? "selected" : ""}>${c}</option>`)
      .join("");
    return `
      <div class="cs-builder-row">
        <input type="time" class="os-input cs-row-start" value="${escapeHtml(sl.start || "08:00")}" />
        <input type="time" class="os-input cs-row-end" value="${escapeHtml(sl.end || "09:00")}" />
        <input type="text" class="os-input cs-row-title" value="${escapeHtml(sl.title || "")}" placeholder="Session title..." />
        <select class="os-select cs-row-cat">${catOpts}</select>
        <input type="number" class="os-input cs-row-weight" min="0.5" max="10" step="0.5" value="${sl.weight || 1}" title="Weight" />
        <button type="button" class="btn btn-danger btn-xs cs-del-row-btn" title="Remove Session">&times;</button>
      </div>
    `;
  }

  function updateCustomBuilderMathPreview() {
    const rows = document.querySelectorAll("#cs-session-rows-list .cs-builder-row");
    const n = rows.length;
    const summaryEl = document.getElementById("cs-math-summary");
    if (!summaryEl) return;
    if (n === 0) {
      summaryEl.textContent = "0 sessions · Add at least 1 session row.";
      return;
    }
    const avgPts = (1000 / n).toFixed(2);
    const pctEach = (100 / n).toFixed(2);
    summaryEl.textContent = `${n} sessions × ${avgPts} avg pts (${pctEach}% each) = 1,000 pts total (100%)`;
  }

  function saveAndActivateCustomBuilder() {
    const name = document.getElementById("cs-name-input")?.value.trim();
    const archetype = document.getElementById("cs-category-type")?.value || "college";
    const rowEls = Array.from(document.querySelectorAll("#cs-session-rows-list .cs-builder-row"));

    if (rowEls.length === 0) {
      showToast("Add at least 1 session before saving your schedule.");
      return;
    }

    const slots = rowEls.map((row, idx) => ({
      id: `cs_${Date.now()}_${idx + 1}`,
      start: row.querySelector(".cs-row-start")?.value || "08:00",
      end: row.querySelector(".cs-row-end")?.value || "09:00",
      title: row.querySelector(".cs-row-title")?.value.trim() || `Session ${idx + 1}`,
      cat: row.querySelector(".cs-row-cat")?.value || "Core Academics",
      weight: Math.max(0.1, Number(row.querySelector(".cs-row-weight")?.value) || 1),
      minViable: `Complete core minimum block for Session ${idx + 1}`
    }));

    const S = global.ComebackStorage;
    const created = S.saveCustomSchedule({
      name: name || `Custom ${slots.length}-Session Routine`,
      archetype,
      slots
    });
    S.activateSchedule(created.id);
    document.getElementById("custom-schedule-modal")?.classList.add("hidden");
    showToast(`Created & activated "${created.name}" (${slots.length} sessions · ${(1000 / slots.length).toFixed(2)} pts/session).`);
    refreshAllViews();
  }

  /* ========================================================================
     6. MODALS (INSPECTOR, LATE SCORE, SLOT EDITOR, URGE SHIELD, CMD+K)
     ======================================================================== */
  function openScheduleInspector(scheduleId) {
    const sched = global.ComebackStorage.getScheduleById(scheduleId);
    if (!sched) return;
    App.inspectedScheduleId = sched.id;
    const n = sched.slots.length;
    document.getElementById("sched-insp-title").textContent = sched.name;
    document.getElementById("sched-insp-meta").textContent =
      `${n} SESSIONS · ${(1000 / Math.max(1, n)).toFixed(2)} AVG PTS / SESSION = 1000 PTS`;

    document.getElementById("sched-insp-list").innerHTML = sched.slots
      .map(
        (sl, idx) => `
        <div class="parked-item">
          <div>
            <strong class="mono-num text-accent">#${idx + 1} · ${escapeHtml(sl.start)}–${escapeHtml(sl.end)}</strong>
            <div>${escapeHtml(sl.title)}</div>
          </div>
          <span class="eyebrow-tag">${escapeHtml(sl.cat)}</span>
        </div>
      `
      )
      .join("");

    document.getElementById("schedule-inspector-modal")?.classList.remove("hidden");
  }

  function openLateScoreModal(slotId) {
    App.lateTargetSlotId = slotId;
    document.getElementById("late-score-modal")?.classList.remove("hidden");
  }

  function openSlotEditorModal(slotId) {
    const sched = global.ComebackStorage.getActiveSchedule();
    if (!sched) return;
    const slot = slotId ? sched.slots.find((s) => s.id === slotId) : null;
    document.getElementById("edit-slot-id").value = slot ? slot.id : "";
    document.getElementById("slot-start-input").value = slot ? slot.start : "09:00";
    document.getElementById("slot-end-input").value = slot ? slot.end : "10:00";
    document.getElementById("slot-title-input").value = slot ? slot.title : "";
    document.getElementById("slot-cat-select").value = slot ? slot.cat : "DSA & Coding";
    document.getElementById("slot-weight-input").value = slot ? slot.weight || 1 : 1;
    document.getElementById("slot-minviable-input").value = slot ? slot.minViable || "" : "";
    document.getElementById("mode-editor-modal")?.classList.remove("hidden");
  }

  function launchUrgeBreaker() {
    const modal = document.getElementById("urge-breaker-modal");
    const numEl = document.getElementById("urge-timer-num");
    const claimBtn = document.getElementById("claim-urge-victory-btn");
    const statusEl = document.getElementById("urge-status-lbl");
    if (!modal || !numEl || !claimBtn) return;

    if (App.urgeTimerId) clearInterval(App.urgeTimerId);
    App.urgeSecondsLeft = 10;
    numEl.textContent = "10";
    claimBtn.disabled = true;
    claimBtn.textContent = "Hold 10s to Defeat Urge...";
    if (statusEl) statusEl.textContent = "Breathe out slowly. Let the dopamine wave peak and dissolve.";
    modal.classList.remove("hidden");

    App.urgeTimerId = setInterval(() => {
      App.urgeSecondsLeft -= 1;
      numEl.textContent = String(Math.max(0, App.urgeSecondsLeft));
      if (App.urgeSecondsLeft <= 0) {
        clearInterval(App.urgeTimerId);
        App.urgeTimerId = null;
        claimBtn.disabled = false;
        claimBtn.textContent = "Claim Urge Victory (+25 XP)";
        if (statusEl) statusEl.textContent = "Impulse wave broken. Prefrontal control restored.";
      }
    }, 1000);
  }

  function openWeeklyReviewModal() {
    const modal = document.getElementById("weekly-review-modal");
    const body = document.getElementById("weekly-review-body");
    if (!modal || !body) return;
    const S = global.ComebackStorage;
    let sumScore = 0;
    let sumFocus = 0;
    let cleanDays = 0;
    for (let i = 0; i < 7; i++) {
      const k = S.getOffsetDateISO(-i);
      const sc = S.computeDayScore(k);
      const day = S.getDayRecord(k);
      sumScore += sc.pct;
      sumFocus += day.focusMins || 0;
      if (sc.pct >= 75) cleanDays += 1;
    }
    body.innerHTML = `
      <div class="telemetry-kpis">
        <div class="kpi-box"><span class="kpi-num mono-num">${Math.round(sumScore / 7)}%</span><span class="kpi-lbl">7d Avg Score</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${cleanDays}/7</span><span class="kpi-lbl">Clean Days</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${(sumFocus / 60).toFixed(1)}h</span><span class="kpi-lbl">7d Deep Focus</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${S.getState().cryoShields}/4</span><span class="kpi-lbl">Cryo Shields</span></div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  function openCommandPalette() {
    const modal = document.getElementById("cmd-palette-modal");
    const input = document.getElementById("cmd-palette-input");
    if (!modal || !input) return;
    input.value = "";
    renderCommandResults("");
    modal.classList.remove("hidden");
    setTimeout(() => input.focus(), 50);
  }

  function renderCommandResults(query) {
    const list = document.getElementById("cmd-palette-results");
    if (!list) return;
    const q = String(query || "").toLowerCase();
    const commands = [
      { label: "Activate College Mode (20 Sessions)", run: () => { global.ComebackStorage.activateSchedule("college_20"); refreshAllViews(); } },
      { label: "Activate Study / Holiday Mode (20 Sessions)", run: () => { global.ComebackStorage.activateSchedule("study_holiday_20"); refreshAllViews(); } },
      { label: "Create Custom N-Session Schedule (17/22/30+)", run: () => openCustomScheduleBuilder(17) },
      { label: "Unload Active Schedule (Zero-Default Standby)", run: () => { global.ComebackStorage.deactivateSchedule(); refreshAllViews(); } },
      { label: "Start Deep Focus Timer (Studio)", run: () => { switchTab("home"); global.ComebackStudio?.startTimer(); } },
      { label: "Launch 10-Second Urge Shield", run: () => launchUrgeBreaker() },
      { label: "Open SM-2 Spaced Repetition Arena", run: () => switchTab("explore") },
      { label: "Open Telemetry & 365-Day Heatmap", run: () => switchTab("telemetry") },
      { label: "Export 1080x1350 PNG Receipt Card", run: () => global.ComebackPro?.downloadPngCard() }
    ];

    const matched = commands.filter((c) => c.label.toLowerCase().includes(q));
    list.innerHTML = matched
      .map((c, i) => `<li><button type="button" class="cmd-item-btn" data-cmd-idx="${i}"><span>${escapeHtml(c.label)}</span><span class="eyebrow-tag">RUN</span></button></li>`)
      .join("");

    list.querySelectorAll("[data-cmd-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("cmd-palette-modal")?.classList.add("hidden");
        matched[Number(btn.dataset.cmdIdx)].run();
      });
    });
  }

  /* ========================================================================
     7. TELEMETRY VIEW, EXPLORE CARTRIDGES & INDEXEDDB AUDIO VAULT
     ======================================================================== */
  function renderTelemetryView() {
    const S = global.ComebackStorage;
    const st = S.getState();
    const rank = S.getRankInfo();
    const streaks = S.recalculateStreaksAndShields();

    document.getElementById("tele-rank-title").textContent = `Crystalline Rank: ${rank.current.name} (Level ${rank.current.level})`;
    document.getElementById("tele-xp-sub").textContent = rank.next
      ? `${rank.xp} XP · Next rank (${rank.next.name}) at ${rank.next.minXp} XP`
      : `${rank.xp} XP · Maximum Titanium Rank Achieved`;
    document.getElementById("tele-xp-fill").style.width = `${rank.progressPct}%`;

    let sum7 = 0;
    for (let i = 0; i < 7; i++) sum7 += S.computeDayScore(S.getOffsetDateISO(-i)).pct;
    const avg7 = Math.round(sum7 / 7);
    const grade = avg7 >= 90 ? "S" : avg7 >= 80 ? "A" : avg7 >= 70 ? "B" : avg7 >= 50 ? "C" : "D";
    document.getElementById("tele-7d-grade").textContent = `7D GRADE: ${grade} (${avg7}%)`;

    document.getElementById("tele-kpi-velocity").textContent = `${avg7 >= 75 ? "+" : ""}${avg7 - 75}%`;
    document.getElementById("tele-kpi-recovery").textContent = `${Math.min(100, (st.totalUrgesDefeated || 0) * 10 + 40)}%`;
    document.getElementById("tele-kpi-focus-hrs").textContent = `${((st.totalFocusMins || 0) / 60).toFixed(1)}h`;
    document.getElementById("tele-kpi-best-streak").textContent = `${streaks.bestStreak}d`;

    // Badges Grid
    const unlocked = st.unlockedBadges || {};
    const badges = global.COMEBACK_DATA.BADGES;
    const unlockedCount = badges.filter((b) => unlocked[b.id]).length;
    document.getElementById("tele-badges-summary").textContent = `${unlockedCount} / ${badges.length} Unlocked`;

    document.getElementById("telemetry-badges-grid").innerHTML = badges
      .map(
        (b) => `
        <div class="badge-tile ${unlocked[b.id] ? "unlocked" : ""}">
          <span class="eyebrow-tag">${unlocked[b.id] ? "UNLOCKED ✓" : "LOCKED"}</span>
          <div class="slot-title-txt">${escapeHtml(b.title)}</div>
          <p class="block-sub">${escapeHtml(b.desc)}</p>
        </div>
      `
      )
      .join("");

    global.ComebackPro?.renderAllPro();
  }

  function renderCartridgesGrid(catFilter) {
    const grid = document.getElementById("cartridges-grid");
    if (!grid) return;
    const items = global.COMEBACK_DATA.CS_CARTRIDGES.filter((c) =>
      catFilter === "all" ? true : c.category === catFilter
    );
    grid.innerHTML = items
      .map(
        (c) => `
        <article class="res-tile">
          <span class="eyebrow-tag">${escapeHtml(c.badge)}</span>
          <h3 class="slot-title-txt">${escapeHtml(c.title)}</h3>
          <p class="block-sub">${escapeHtml(c.summary)}</p>
          <ul class="parked-list mt-10">
            ${c.bullets.map((b) => `<li class="parked-item"><span>• ${escapeHtml(b)}</span></li>`).join("")}
          </ul>
        </article>
      `
      )
      .join("");
  }

  function renderOpportunitiesGrid() {
    const grid = document.getElementById("opportunities-grid");
    if (!grid) return;
    grid.innerHTML = global.COMEBACK_DATA.OPPORTUNITIES.map(
      (op) => `
        <article class="res-tile">
          <span class="eyebrow-tag">${escapeHtml(op.tag)}</span>
          <h3 class="slot-title-txt">${escapeHtml(op.title)}</h3>
          <span class="slot-sub-meta mono-num">${escapeHtml(op.window)}</span>
          <p class="block-sub">${escapeHtml(op.desc)}</p>
          <a href="${escapeHtml(op.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Official Portal</a>
        </article>
      `
    ).join("");
  }

  async function refreshAudioVaultUI() {
    const list = document.getElementById("audio-vault-tracks-list");
    const sel = document.getElementById("dsp-vault-track-select");
    const quotaLbl = document.getElementById("idb-storage-quota-label");
    if (!list) return;

    try {
      const tracks = await global.ComebackStorage.listAudioVaultTracks();
      const totalBytes = tracks.reduce((acc, t) => acc + (t.size || 0), 0);
      if (quotaLbl) {
        quotaLbl.textContent = `${tracks.length} tracks stored offline (${(totalBytes / (1024 * 1024)).toFixed(1)} MB in IndexedDB)`;
      }

      if (sel) {
        sel.innerHTML =
          tracks.length === 0
            ? `<option value="">No Track Uploaded in Vault</option>`
            : tracks.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");
      }

      list.innerHTML =
        tracks.length === 0
          ? `<li class="block-sub">No offline audio files uploaded yet. Upload .mp3, .m4a, or .wav focus tracks above.</li>`
          : tracks
              .map(
                (t) => `
                <li class="vault-track-row">
                  <div>
                    <strong class="slot-title-txt">${escapeHtml(t.name)}</strong>
                    <div class="slot-sub-meta mono-num">${(t.size / (1024 * 1024)).toFixed(2)} MB</div>
                  </div>
                  <div class="btn-cluster">
                    <button type="button" class="btn btn-primary btn-xs" data-play-vault="${escapeHtml(t.id)}">Play</button>
                    <button type="button" class="btn btn-danger btn-xs" data-del-vault="${escapeHtml(t.id)}">Delete</button>
                  </div>
                </li>
              `
              )
              .join("");

      list.querySelectorAll("[data-play-vault]").forEach((btn) => {
        btn.addEventListener("click", () => global.ComebackStudio?.toggleVaultTrackPlayback(btn.dataset.playVault));
      });
      list.querySelectorAll("[data-del-vault]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await global.ComebackStorage.deleteAudioVaultTrack(btn.dataset.delVault);
          refreshAudioVaultUI();
          showToast("Track removed from IndexedDB vault.");
        });
      });
    } catch (_) {}
  }

  /* ========================================================================
     8. EVENT WIRING & INITIALIZATION
     ======================================================================== */
  function bindAllEvents() {
    const S = global.ComebackStorage;
    const Studio = global.ComebackStudio;
    const Pro = global.ComebackPro;

    // Navigation Tabs & Header Links
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.getElementById("brand-home-btn")?.addEventListener("click", () => switchTab("home"));
    document.getElementById("header-schedule-pill")?.addEventListener("click", () => switchTab("mission"));
    document.getElementById("hud-goto-schedules-btn")?.addEventListener("click", () => switchTab("mission"));
    document.getElementById("open-cmd-palette-btn")?.addEventListener("click", openCommandPalette);
    document.getElementById("header-urge-btn")?.addEventListener("click", launchUrgeBreaker);

    // Mini Zen Dock
    document.getElementById("mzd-toggle-btn")?.addEventListener("click", () => Studio.toggleStartPause());
    document.getElementById("mzd-jump-btn")?.addEventListener("click", () => switchTab("home"));

    // Live Alarm Banner & Modal
    document.getElementById("alb-open-challenge-btn")?.addEventListener("click", () => Studio.openMissionAlarmModal());
    document.getElementById("alb-snooze-btn")?.addEventListener("click", () => Studio.snoozeAlarm5Mins());
    document.getElementById("alarm-verify-dismiss-btn")?.addEventListener("click", () => Studio.verifyAndDismissAlarm());

    // Now-Playing Quick Actions
    document.getElementById("np-quick-ontime-btn")?.addEventListener("click", () => {
      const ctx = findCurrentSlotContext(S.getEffectiveNow());
      const target = ctx?.activeSlot || ctx?.nextSlot || ctx?.sched?.slots[0];
      if (target) {
        S.logSlotExecution(target.id, 100, "ontime");
        showToast(`Logged On Time: ${target.title}`);
        refreshAllViews();
      }
    });
    document.getElementById("np-quick-late-btn")?.addEventListener("click", () => {
      const ctx = findCurrentSlotContext(S.getEffectiveNow());
      const target = ctx?.activeSlot || ctx?.nextSlot || ctx?.sched?.slots[0];
      if (target) openLateScoreModal(target.id);
    });
    document.getElementById("np-launch-focus-btn")?.addEventListener("click", () => {
      const ctx = findCurrentSlotContext(S.getEffectiveNow());
      const target = ctx?.activeSlot || ctx?.nextSlot || ctx?.sched?.slots[0];
      const sel = document.getElementById("studio-slot-selector");
      if (sel && target) sel.value = target.id;
      Studio.startTimer();
    });
    document.getElementById("np-unload-schedule-btn")?.addEventListener("click", () => {
      S.deactivateSchedule();
      showToast("Schedule unloaded (Zero-Default Clean Slate active).");
      refreshAllViews();
    });

    // D-Day Target Add
    document.getElementById("add-dday-btn")?.addEventListener("click", () => {
      const title = prompt("Milestone Title (e.g. GATE Exam / Google Interview):");
      if (!title) return;
      const date = prompt("Target Date (YYYY-MM-DD):", S.getOffsetDateISO(30));
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      S.getState().ddays.push({ id: `dd_${Date.now()}`, title: title.trim(), date });
      S.saveState();
      renderDdayCards();
    });

    // Zen Focus Studio Controls
    document.querySelectorAll("#focus-engine-tabs .pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#focus-engine-tabs .pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        Studio.setEngine(btn.dataset.engine);
      });
    });

    document.querySelectorAll("#countdown-presets .mini-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll("#countdown-presets .mini-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        Studio.setCountdownMinutes(Number(chip.dataset.mins));
      });
    });

    document.getElementById("studio-custom-mins")?.addEventListener("change", (e) => {
      Studio.setCountdownMinutes(Number(e.target.value));
    });

    document.querySelectorAll("#breathing-presets .mini-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll("#breathing-presets .mini-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        Studio.state.breathPattern = chip.dataset.breath;
      });
    });

    document.getElementById("studio-start-btn")?.addEventListener("click", () => Studio.toggleStartPause());
    document.getElementById("studio-lap-btn")?.addEventListener("click", () => Studio.recordExamSplit());
    document.getElementById("studio-reset-btn")?.addEventListener("click", () => Studio.resetTimer());
    document.getElementById("studio-finish-btn")?.addEventListener("click", () => Studio.completeAndLogCurrentSprint());
    document.getElementById("studio-distraction-btn")?.addEventListener("click", () => Studio.recordDistraction("Manual Distraction Logged"));
    document.getElementById("studio-urge-btn")?.addEventListener("click", launchUrgeBreaker);
    document.getElementById("studio-pow-btn")?.addEventListener("click", () => document.getElementById("pow-modal")?.classList.remove("hidden"));
    document.getElementById("studio-fullscreen-btn")?.addEventListener("click", () => Studio.toggleFullScreenStudio());
    document.getElementById("launch-pip-btn")?.addEventListener("click", () => Studio.launchPictureInPicture());

    // 3-Layer DSP Mixer
    document.getElementById("dsp-binaural-select")?.addEventListener("change", () => Studio.updateBinauralLayer());
    document.getElementById("dsp-binaural-vol")?.addEventListener("input", () => Studio.updateBinauralLayer());
    document.getElementById("dsp-noise-select")?.addEventListener("change", () => Studio.updateNoiseLayer());
    document.getElementById("dsp-noise-vol")?.addEventListener("input", () => Studio.updateNoiseLayer());
    document.getElementById("dsp-vault-play-btn")?.addEventListener("click", () => Studio.toggleVaultTrackPlayback());
    document.getElementById("dsp-vault-vol")?.addEventListener("input", (e) => {
      if (Studio.state.vaultAudioEl) Studio.state.vaultAudioEl.volume = Number(e.target.value) / 100;
    });
    document.getElementById("dsp-master-kill-btn")?.addEventListener("click", () => Studio.killAllDspAudio());

    // Distraction Park
    document.getElementById("park-thought-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = document.getElementById("park-thought-input");
      if (!inp || !inp.value.trim()) return;
      S.getState().parkedThoughts.unshift(inp.value.trim());
      S.saveState();
      inp.value = "";
      renderParkedThoughts();
    });
    document.getElementById("clear-parked-thoughts-btn")?.addEventListener("click", () => {
      S.getState().parkedThoughts = [];
      S.saveState();
      renderParkedThoughts();
    });

    // Schedules Hub & Custom N-Session Architect
    document.getElementById("open-custom-schedule-builder-btn")?.addEventListener("click", () => openCustomScheduleBuilder(17));
    document.getElementById("deactivate-schedule-btn")?.addEventListener("click", () => {
      S.deactivateSchedule();
      showToast("Active schedule unloaded.");
      refreshAllViews();
    });
    document.getElementById("open-weekly-review-btn")?.addEventListener("click", openWeeklyReviewModal);

    document.getElementById("cs-add-row-btn")?.addEventListener("click", () => {
      const container = document.getElementById("cs-session-rows-list");
      const n = container.querySelectorAll(".cs-builder-row").length + 1;
      container.insertAdjacentHTML(
        "beforeend",
        buildCustomBuilderRowHTML({ start: "09:00", end: "10:00", title: `Session ${n}`, cat: "Core Academics", weight: 1 })
      );
      updateCustomBuilderMathPreview();
    });
    document.getElementById("cs-seed-17-btn")?.addEventListener("click", () => openCustomScheduleBuilder(17));
    document.getElementById("cs-seed-22-btn")?.addEventListener("click", () => openCustomScheduleBuilder(22));
    document.getElementById("cs-seed-30-btn")?.addEventListener("click", () => openCustomScheduleBuilder(30));
    document.getElementById("cs-session-rows-list")?.addEventListener("click", (e) => {
      if (e.target.classList.contains("cs-del-row-btn")) {
        e.target.closest(".cs-builder-row")?.remove();
        updateCustomBuilderMathPreview();
      }
    });
    document.getElementById("cs-submit-schedule-btn")?.addEventListener("click", saveAndActivateCustomBuilder);

    document.getElementById("sched-insp-activate-btn")?.addEventListener("click", () => {
      if (App.inspectedScheduleId) {
        S.activateSchedule(App.inspectedScheduleId);
        document.getElementById("schedule-inspector-modal")?.classList.add("hidden");
        refreshAllViews();
      }
    });

    // Domino Shift, Phone Cap, Tags, Debrief & PoW
    document.querySelectorAll("[data-domino]").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.setDominoOffset(Number(btn.dataset.domino));
        refreshAllViews();
      });
    });
    document.getElementById("daily-phone-mins-input")?.addEventListener("change", (e) => {
      S.setDailyPhoneMins(Number(e.target.value));
      refreshAllViews();
    });
    document.querySelectorAll("#daily-context-tags .ctx-tag").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.toggleDailyTag(btn.dataset.tag);
        refreshAllViews();
      });
    });
    document.getElementById("daily-note-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      S.setDailyNote(document.getElementById("daily-note-input")?.value || "");
      showToast("Operator debrief note saved.");
    });

    document.getElementById("filter-pending-slots-btn")?.addEventListener("click", (e) => {
      App.filterPendingOnly = !App.filterPendingOnly;
      e.target.textContent = App.filterPendingOnly ? "Show All Sessions" : "Show Pending Only";
      renderSchedulesView();
    });
    document.getElementById("open-mode-editor-btn")?.addEventListener("click", () => openSlotEditorModal(null));
    document.getElementById("quick-add-slot-btn")?.addEventListener("click", () => openSlotEditorModal(null));
    document.getElementById("mission-log-pow-btn")?.addEventListener("click", () => document.getElementById("pow-modal")?.classList.remove("hidden"));
    document.getElementById("unscheduled-log-pow-btn")?.addEventListener("click", () => document.getElementById("pow-modal")?.classList.remove("hidden"));

    document.getElementById("export-active-schedule-btn")?.addEventListener("click", () => {
      const sched = S.getActiveSchedule();
      if (!sched) return;
      downloadTextFile(`${sched.id}.json`, JSON.stringify(sched, null, 2), "application/json");
    });

    document.getElementById("import-schedule-json-input")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!Array.isArray(parsed.slots)) throw new Error("Missing slots array");
        const saved = S.saveCustomSchedule(parsed);
        S.activateSchedule(saved.id);
        showToast(`Imported & activated "${saved.name}" (${saved.slots.length} sessions).`);
        refreshAllViews();
      } catch (err) {
        showToast("Invalid Schedule JSON file.");
      }
    });

    // Slot Editor Form
    document.getElementById("slot-editor-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const sched = S.getActiveSchedule();
      if (!sched) return;
      S.addOrUpdateSlotInSchedule(sched.id, {
        id: document.getElementById("edit-slot-id").value || undefined,
        start: document.getElementById("slot-start-input").value,
        end: document.getElementById("slot-end-input").value,
        title: document.getElementById("slot-title-input").value.trim(),
        cat: document.getElementById("slot-cat-select").value,
        weight: Number(document.getElementById("slot-weight-input").value) || 1,
        minViable: document.getElementById("slot-minviable-input").value.trim()
      });
      document.getElementById("mode-editor-modal")?.classList.add("hidden");
      refreshAllViews();
    });

    // Late Score Modal
    document.querySelectorAll("[data-late-pct]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (App.lateTargetSlotId) {
          S.logSlotExecution(App.lateTargetSlotId, Number(btn.dataset.latePct));
          document.getElementById("late-score-modal")?.classList.add("hidden");
          refreshAllViews();
        }
      });
    });
    document.getElementById("late-custom-slider")?.addEventListener("input", (e) => {
      document.getElementById("late-custom-pct-lbl").textContent = `${e.target.value}%`;
    });
    document.getElementById("apply-custom-late-btn")?.addEventListener("click", () => {
      if (App.lateTargetSlotId) {
        const pct = Number(document.getElementById("late-custom-slider").value);
        S.logSlotExecution(App.lateTargetSlotId, pct);
        document.getElementById("late-score-modal")?.classList.add("hidden");
        refreshAllViews();
      }
    });

    // Urge Victory & PoW Submit
    document.getElementById("claim-urge-victory-btn")?.addEventListener("click", () => {
      S.logUrgeDefeated();
      document.getElementById("urge-breaker-modal")?.classList.add("hidden");
      showToast("Urge Defeated (+25 XP)!");
      refreshAllViews();
    });

    document.getElementById("pow-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = document.getElementById("pow-title-input").value;
      const link = document.getElementById("pow-link-input").value;
      const autoCard = document.getElementById("pow-auto-sm2-chk").checked;
      S.logProofOfWork(title, link, autoCard);
      document.getElementById("pow-title-input").value = "";
      document.getElementById("pow-link-input").value = "";
      document.getElementById("pow-modal")?.classList.add("hidden");
      showToast("Proof-of-Work Artifact Committed (+30 XP)!");
      refreshAllViews();
    });

    // Telemetry Heatmap Metric Switcher
    document.getElementById("heatmap-metric-select")?.addEventListener("change", (e) => {
      Pro.renderHeatmapSvg(e.target.value);
    });

    // Explore Subtabs, SM-2 Form, YouTube Theatre & Live Feeds
    document.querySelectorAll("#explore-subtabs .pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#explore-subtabs .pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const targetPane = btn.dataset.exview;
        document.querySelectorAll(".explore-pane").forEach((p) => {
          p.classList.toggle("hidden", p.id !== `explore-pane-${targetPane}`);
          p.classList.toggle("active", p.id === `explore-pane-${targetPane}`);
        });
        if (targetPane === "live") {
          Pro.fetchLiveResources(
            document.getElementById("live-resource-query")?.value || "algorithms",
            document.getElementById("live-api-source-select")?.value || "both"
          );
        }
      });
    });

    document.getElementById("toggle-add-card-btn")?.addEventListener("click", () => {
      document.getElementById("sm2-add-form")?.classList.toggle("hidden");
    });

    document.getElementById("sm2-add-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      S.addSm2Card(
        document.getElementById("sm2-subject-input").value,
        document.getElementById("sm2-front-input").value,
        document.getElementById("sm2-back-input").value,
        document.getElementById("sm2-is-code-select").value === "code"
      );
      e.target.reset();
      e.target.classList.add("hidden");
      Pro.renderSm2Arena();
      showToast("Flashcard added to SM-2 recall queue.");
    });

    document.getElementById("yt-theatre-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      Pro.loadYouTubeTheatre(document.getElementById("yt-url-input").value);
    });

    document.querySelectorAll("[data-yt-preset]").forEach((btn) => {
      btn.addEventListener("click", () => Pro.loadYouTubeTheatre(btn.dataset.ytPreset));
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
      navigator.clipboard?.writeText(notesArea?.value || "");
      showToast("Study Theatre notes copied to clipboard.");
    });

    document.querySelectorAll("#cartridge-category-pills .pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#cartridge-category-pills .pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderCartridgesGrid(btn.dataset.ccat);
      });
    });

    document.getElementById("live-resource-search-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      Pro.fetchLiveResources(
        document.getElementById("live-resource-query").value,
        document.getElementById("live-api-source-select").value
      );
    });

    // Vault: Alarms, IndexedDB Audio, PNG Studio, Themes & Backups
    const motifSel = document.getElementById("alarm-motif-select");
    if (motifSel) {
      motifSel.innerHTML = global.COMEBACK_DATA.ALARM_MOTIFS.map(
        (m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`
      ).join("");
      motifSel.value = S.getState().settings.alarmMotif || "beethoven_5";
      motifSel.addEventListener("change", () => S.updateSettings({ alarmMotif: motifSel.value }));
    }

    const boostSlider = document.getElementById("alarm-boost-slider");
    if (boostSlider) {
      boostSlider.value = String(S.getState().settings.alarmBoost || 180);
      document.getElementById("alarm-boost-label").textContent = `${boostSlider.value}%`;
      boostSlider.addEventListener("input", () => {
        document.getElementById("alarm-boost-label").textContent = `${boostSlider.value}%`;
        S.updateSettings({ alarmBoost: Number(boostSlider.value) });
      });
    }

    document.getElementById("preview-alarm-btn")?.addEventListener("click", () => {
      Studio.playMotifOnce(document.getElementById("alarm-motif-select")?.value);
    });
    document.getElementById("stop-alarm-btn")?.addEventListener("click", () => Studio.stopAlarmRinging());
    document.getElementById("export-ics-btn")?.addEventListener("click", () => Pro.exportScheduleICS());

    document.getElementById("alarm-daemon-enabled-chk")?.addEventListener("change", (e) => S.updateSettings({ alarmDaemonEnabled: e.target.checked }));
    document.getElementById("alarm-transition-bell-chk")?.addEventListener("change", (e) => S.updateSettings({ alarmTransitionBell: e.target.checked }));
    document.getElementById("alarm-mission-dismiss-chk")?.addEventListener("change", (e) => S.updateSettings({ alarmMissionDismiss: e.target.checked }));

    document.getElementById("upload-audio-vault-input")?.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        await S.saveAudioTrackToVault(f);
      }
      refreshAudioVaultUI();
      showToast(`Saved ${files.length} audio track(s) to offline IndexedDB vault.`);
    });

    document.querySelectorAll("#png-template-selector .pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#png-template-selector .pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        Pro.renderPngCard(btn.dataset.tpl);
      });
    });
    document.getElementById("png-privacy-shield-chk")?.addEventListener("change", () => Pro.renderPngCard());
    document.getElementById("download-png-card-btn")?.addEventListener("click", () => Pro.downloadPngCard());
    document.getElementById("share-png-card-btn")?.addEventListener("click", () => Pro.sharePngCard());

    document.querySelectorAll(".theme-swatch").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.updateSettings({ theme: btn.dataset.themeId });
        applyVisualSettings();
      });
    });

    document.getElementById("save-system-settings-btn")?.addEventListener("click", () => {
      S.updateSettings({
        operatorName: document.getElementById("set-operator-name").value.trim() || "Operator",
        timezone: document.getElementById("set-timezone-select").value,
        rolloverHour: Number(document.getElementById("set-rollover-hour").value),
        phoneCapMins: Math.max(15, Number(document.getElementById("set-phone-cap").value) || 180),
        glowIntensity: Number(document.getElementById("set-glow-intensity").value) || 100,
        surfaceContrast: Number(document.getElementById("set-surface-contrast").value) || 100
      });
      applyVisualSettings();
      refreshAllViews();
      showToast("System calibration saved.");
    });

    document.getElementById("btn-export-json")?.addEventListener("click", () => {
      downloadTextFile(`ComebackOS_Backup_${S.getLogicalDayKey()}.json`, S.exportBackupJSON(), "application/json");
    });
    document.getElementById("input-import-json")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        S.importBackupJSON(await f.text());
        applyVisualSettings();
        refreshAllViews();
        showToast("Vault backup restored successfully.");
      } catch (_) {
        showToast("Invalid JSON backup file.");
      }
    });
    document.getElementById("btn-export-csv")?.addEventListener("click", () => {
      downloadTextFile(`ComebackOS_Telemetry_${S.getLogicalDayKey()}.csv`, S.exportTelemetryCSV(), "text/csv");
    });
    document.getElementById("btn-export-md")?.addEventListener("click", () => {
      downloadTextFile(`ComebackOS_Dossier_${S.getLogicalDayKey()}.md`, S.exportMarkdownDossier(), "text/markdown");
    });
    document.getElementById("btn-load-demo")?.addEventListener("click", () => {
      S.seedDemoData();
      refreshAllViews();
      showToast("Loaded 30-day demo telemetry.");
    });
    document.getElementById("btn-clear-demo")?.addEventListener("click", () => {
      S.clearDemoData();
      refreshAllViews();
      showToast("Cleared demo entries.");
    });
    document.getElementById("btn-factory-reset")?.addEventListener("click", () => {
      if (confirm("Reset all Comeback OS v5.0 local data and custom schedules?")) {
        S.factoryReset();
        applyVisualSettings();
        refreshAllViews();
        showToast("Factory reset complete.");
      }
    });

    // Onboarding & Generic Modal Closers
    document.getElementById("reopen-onboarding-btn")?.addEventListener("click", () => {
      document.getElementById("onboarding-modal")?.classList.remove("hidden");
    });
    document.getElementById("onboarding-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      S.updateSettings({
        operatorName: document.getElementById("ob-name-input").value.trim() || "Operator",
        phoneCapMins: Number(document.getElementById("ob-phone-cap-input").value) || 180,
        onboardingCompleted: true
      });
      document.getElementById("onboarding-modal")?.classList.add("hidden");
      refreshAllViews();
    });
    document.getElementById("ob-skip-btn")?.addEventListener("click", () => {
      S.updateSettings({ onboardingCompleted: true });
      document.getElementById("onboarding-modal")?.classList.add("hidden");
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.closeModal)?.classList.add("hidden");
      });
    });

    // Global Keyboard Shortcuts (Cmd+K & SM-2 Arena)
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCommandPalette();
        return;
      }
      Pro.handleSm2Keydown(e);
    });
    document.getElementById("cmd-palette-input")?.addEventListener("input", (e) => {
      renderCommandResults(e.target.value);
    });

    // Radial Spotlight Card Pointer Tracking
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest?.(".spotlight-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  }

  function downloadTextFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function populateSettingsFields() {
    const s = global.ComebackStorage.getState().settings;
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = String(v);
    };
    setVal("set-operator-name", s.operatorName || "Operator");
    setVal("set-timezone-select", s.timezone || "auto");
    setVal("set-rollover-hour", s.rolloverHour ?? 3);
    setVal("set-phone-cap", s.phoneCapMins || 180);
    setVal("set-glow-intensity", s.glowIntensity || 100);
    setVal("set-surface-contrast", s.surfaceContrast || 100);
  }

  function refreshAllViews() {
    renderHeroAndReactor();
    renderSchedulesView();
    if (App.activeTab === "telemetry") renderTelemetryView();
    if (App.activeTab === "explore") global.ComebackPro?.renderSm2Arena();
    if (App.activeTab === "vault") global.ComebackPro?.renderPngCard();
  }

  function boot() {
    applyVisualSettings();
    populateSettingsFields();
    bindAllEvents();
    global.ComebackStudio?.syncChronoUI();
    refreshAllViews();
    refreshAudioVaultUI();
    startClockDaemon();

    const st = global.ComebackStorage.getState();
    if (!st.settings.onboardingCompleted) {
      document.getElementById("onboarding-modal")?.classList.remove("hidden");
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  global.ComebackApp = {
    showToast,
    switchTab,
    updateMiniZenDock,
    refreshAllViews
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
