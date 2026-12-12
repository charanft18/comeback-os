/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — pro.js
   Complete Telemetry, Knowledge & High-Res Canvas Export Engine:
   1. 365-Day Multi-Metric SVG Consistency Heatmap + Interactive Date Inspector
   2. 5-Axis Multi-Dimensional Operator Radar SVG (14-Day Vector)
   3. 30-Day Execution Momentum Area Sparkline SVG (75% Streak Benchmark)
   4. Category Execution Bars & Behavioral Tag Score Impact Deltas
   5. SM-2 Spaced Repetition Active Recall Arena (Keyboard Space / 1-4 Ready)
   6. Distraction-Free YouTube Study Theatre (Nocookie Embed + Playlist Parser)
   7. Live Open Library E-Books & Dev.to Engineering Feed + Offline Vault
   8. High-Res 1080x1350 Luxury PNG Telemetry Studio (Receipt, Heatmap, Radar,
      Transparent Sticker) + Privacy Shield + Native Web Share + .ICS Export
   ========================================================================== */

(function (global) {
  "use strict";

  let activeSm2Subject = "all";
  let sm2Flipped = false;
  let currentSm2CardId = null;
  let activePngTemplate = "receipt";
  let liveFeedCache = [];

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ========================================================================
     1. 365-DAY MULTI-METRIC CONSISTENCY HEATMAP SVG + DATE INSPECTOR
     ======================================================================== */
  function renderHeatmapSvg(metric) {
    const svg = document.getElementById("telemetry-heatmap-svg");
    if (!svg) return;

    const S = global.ComebackStorage;
    const st = S.getState();
    const todayKey = S.getLogicalDayKey();
    const phoneCap = Math.max(15, Number(st.settings.phoneCapMins) || 180);
    const selectedMetric =
      metric || document.getElementById("heatmap-metric-select")?.value || "score";

    const cellSize = 11;
    const gap = 3;
    const step = cellSize + gap;

    const days = [];
    for (let i = 364; i >= 0; i--) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const dk = d.toISOString().slice(0, 10);
      const day = st.days[dk] || null;
      const sc = S.computeDayScore(dk);
      days.push({ dk, dow: d.getUTCDay(), day, sc });
    }

    const firstDow = days[0].dow;
    let rects = "";

    days.forEach((item, idx) => {
      const offsetIdx = idx + firstDow;
      const col = Math.floor(offsetIdx / 7);
      const row = offsetIdx % 7;
      const x = col * step + 4;
      const y = row * step + 8;

      let intensity = 0;
      const { day, sc } = item;
      const focusMins = day ? Number(day.focusMins) || 0 : 0;
      const phoneMins = day ? Number(day.phoneMins) || 0 : 0;
      const urges = day ? Number(day.urgesDefeated) || 0 : 0;

      if (selectedMetric === "focus") {
        intensity =
          focusMins >= 180 ? 4 : focusMins >= 120 ? 3 : focusMins >= 60 ? 2 : focusMins > 0 ? 1 : 0;
      } else if (selectedMetric === "phone") {
        if (day && (sc.completedCount > 0 || focusMins > 0 || phoneMins > 0)) {
          intensity =
            phoneMins <= phoneCap * 0.5
              ? 4
              : phoneMins <= phoneCap
              ? 3
              : phoneMins <= phoneCap * 1.25
              ? 2
              : 1;
        }
      } else if (selectedMetric === "urges") {
        intensity = urges >= 4 ? 4 : urges >= 3 ? 3 : urges >= 2 ? 2 : urges >= 1 ? 1 : 0;
      } else {
        intensity =
          sc.pct >= 90 ? 4 : sc.pct >= 75 ? 3 : sc.pct >= 45 ? 2 : sc.pct > 0 ? 1 : 0;
      }

      const fills = [
        "rgba(255,255,255,0.06)",
        "rgba(0,245,212,0.22)",
        "rgba(0,245,212,0.46)",
        "rgba(0,245,212,0.74)",
        "#00f5d4"
      ];

      rects += `<rect class="hm-rect" data-date="${item.dk}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.5" fill="${fills[intensity]}"><title>${item.dk}: Score ${sc.pct}% (${sc.finalPts} pts) · Focus ${focusMins}m · Phone ${phoneMins}m</title></rect>`;
    });

    svg.innerHTML = rects;

    svg.querySelectorAll(".hm-rect").forEach((el) => {
      el.addEventListener("click", () => openDateInspector(el.dataset.date));
    });
  }

  function openDateInspector(dateKey) {
    const modal = document.getElementById("date-inspector-modal");
    const body = document.getElementById("date-inspector-body");
    if (!modal || !body) return;

    const S = global.ComebackStorage;
    const st = S.getState();
    const sc = S.computeDayScore(dateKey);
    const day = st.days[dateKey] || {};
    const phoneCap = Number(st.settings.phoneCapMins) || 180;
    const phoneMins = Number(day.phoneMins) || 0;
    const thermal =
      phoneMins > phoneCap ? "OVERHEAT PENALTY" : phoneMins > phoneCap * 0.75 ? "WARM" : "COOL";

    const slotsLabel = sc.hasSchedule
      ? `${sc.completedCount}/${sc.totalSessions} (${sc.finalPts} pts)`
      : "Unscheduled";

    body.innerHTML = `
      <div class="telemetry-kpis">
        <div class="kpi-box"><span class="kpi-num mono-num">${sc.pct}%</span><span class="kpi-lbl">Score</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${slotsLabel}</span><span class="kpi-lbl">Routine</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${day.focusMins || 0}m</span><span class="kpi-lbl">Focus</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${phoneMins}m</span><span class="kpi-lbl">Phone</span></div>
      </div>
      <div class="phone-cap-card mt-12">
        <span class="eyebrow-tag">DATE: ${escapeHtml(dateKey)} · ${escapeHtml(sc.scheduleName)} · ${thermal}</span>
        <p class="slot-title-txt mt-10">Operator Debrief Note</p>
        <p class="block-sub">${escapeHtml(day.note || "No debrief note recorded for this date.")}</p>
        <p class="block-sub mt-10">Tags: ${escapeHtml((day.tags || []).join(" ") || "None")} · Proof-of-Work: ${(day.pow || []).length}</p>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  /* ========================================================================
     2. 5-AXIS MULTI-DIMENSIONAL OPERATOR RADAR POLYGON SVG
     ======================================================================== */
  function computeRadarAxes() {
    const S = global.ComebackStorage;
    const st = S.getState();
    const streaks = S.recalculateStreaksAndShields();
    const todayKey = S.getLogicalDayKey();

    let totalScheduledSlots = 0;
    let onTimeSlots = 0;
    let totalFocus14d = 0;
    let powCount14d = 0;

    for (let i = 0; i < 14; i++) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const dk = d.toISOString().slice(0, 10);
      const day = st.days[dk];
      const sc = S.computeDayScore(dk);

      totalScheduledSlots += sc.completedCount;
      onTimeSlots += sc.slotBreakdown.filter((s) => s.status === "ontime").length;
      if (day) {
        totalFocus14d += Number(day.focusMins) || 0;
        powCount14d += Array.isArray(day.pow) ? day.pow.length : 0;
      }
    }

    const consistency = Math.min(100, Math.max(12, streaks.integrity30));
    const punctuality =
      totalScheduledSlots > 0
        ? Math.min(100, Math.round((onTimeSlots / totalScheduledSlots) * 100))
        : 20;
    const deepFocus = Math.min(100, Math.max(12, Math.round((totalFocus14d / (14 * 120)) * 100)));
    const recovery = Math.min(
      100,
      30 + (st.totalUrgesDefeated || 0) * 6 + (streaks.cryoShields || 0) * 12
    );
    const recall = Math.min(100, 20 + (st.totalSm2Reviews || 0) * 2 + powCount14d * 5);

    return [
      { label: "Consistency", val: consistency },
      { label: "Punctuality", val: punctuality },
      { label: "Deep Focus", val: deepFocus },
      { label: "Recovery", val: recovery },
      { label: "Recall", val: recall }
    ];
  }

  function renderRadarSvg() {
    const svg = document.getElementById("telemetry-radar-svg");
    if (!svg) return;

    const axes = computeRadarAxes();
    const cx = 140;
    const cy = 132;
    const maxR = 82;
    const n = axes.length;

    const pt = (idx, radius) => {
      const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
      return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
    };

    let webHtml = "";
    [0.25, 0.5, 0.75, 1].forEach((scale) => {
      const pts = axes.map((_, i) => pt(i, maxR * scale).join(",")).join(" ");
      webHtml += `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1" />`;
    });

    let spokesHtml = "";
    let labelsHtml = "";
    const dataPts = [];

    axes.forEach((ax, i) => {
      const [ox, oy] = pt(i, maxR);
      spokesHtml += `<line x1="${cx}" y1="${cy}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="rgba(255,255,255,0.12)" stroke-width="1" />`;

      const [lx, ly] = pt(i, maxR + 22);
      labelsHtml += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#98a2b8" font-size="9.5" font-weight="700" text-anchor="middle" dominant-baseline="middle">${ax.label} (${ax.val}%)</text>`;

      dataPts.push(pt(i, (ax.val / 100) * maxR).map((v) => v.toFixed(1)).join(","));
    });

    svg.innerHTML = `
      ${webHtml}
      ${spokesHtml}
      <polygon points="${dataPts.join(" ")}" fill="rgba(0,245,212,0.22)" stroke="#00f5d4" stroke-width="2.2" />
      ${labelsHtml}
    `;
  }

  /* ========================================================================
     3. 30-DAY EXECUTION MOMENTUM AREA SPARKLINE SVG
     ======================================================================== */
  function renderSparklineSvg() {
    const svg = document.getElementById("telemetry-sparkline-svg");
    if (!svg) return;

    const S = global.ComebackStorage;
    const todayKey = S.getLogicalDayKey();
    const w = 360;
    const h = 175;
    const padX = 16;
    const padY = 20;

    const scores = [];
    const dates = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const dk = d.toISOString().slice(0, 10);
      dates.push(dk);
      scores.push(S.computeDayScore(dk).pct);
    }

    const stepX = (w - padX * 2) / (scores.length - 1);
    const coords = scores.map((sc, idx) => {
      const x = padX + idx * stepX;
      const y = h - padY - (sc / 100) * (h - padY * 2);
      return [x, y, sc, dates[idx]];
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"}${c[0].toFixed(1)},${c[1].toFixed(1)}`)
      .join(" ");
    const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${h - padY} L${coords[0][0].toFixed(1)},${h - padY} Z`;
    const threshY = h - padY - 0.75 * (h - padY * 2);

    const dotsHtml = coords
      .filter((c) => c[2] > 0)
      .map(
        (c) =>
          `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="2.6" fill="${c[2] >= 75 ? "#00f5d4" : "#a3aec2"}"><title>${c[3]}: ${c[2]}%</title></circle>`
      )
      .join("");

    svg.innerHTML = `
      <defs>
        <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#00f5d4" stop-opacity="0.38" />
          <stop offset="100%" stop-color="#00f5d4" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <line x1="${padX}" y1="${threshY.toFixed(1)}" x2="${w - padX}" y2="${threshY.toFixed(1)}" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="4 4" />
      <text x="${w - padX}" y="${(threshY - 5).toFixed(1)}" fill="#fbbf24" font-size="8.5" font-family="monospace" text-anchor="end">75% STREAK THRESHOLD</text>
      <path d="${areaPath}" fill="url(#sparkGrad)" />
      <path d="${linePath}" fill="none" stroke="#00f5d4" stroke-width="2.4" stroke-linecap="round" />
      ${dotsHtml}
    `;
  }

  /* ========================================================================
     4. CATEGORY EXECUTION BARS & LIFESTYLE TAG CORRELATIONS
     ======================================================================== */
  function renderCategoryAndTagTelemetry() {
    const catContainer = document.getElementById("telemetry-category-bars");
    const tagContainer = document.getElementById("telemetry-tag-correlations");
    const S = global.ComebackStorage;
    const st = S.getState();
    const todayKey = S.getLogicalDayKey();

    if (catContainer) {
      const domainMax = {};
      const domainEarned = {};
      for (let i = 0; i < 14; i++) {
        const d = new Date(todayKey + "T12:00:00Z");
        d.setUTCDate(d.getUTCDate() - i);
        const dk = d.toISOString().slice(0, 10);
        if (!st.days[dk]) continue;
        const sc = S.computeDayScore(dk);
        sc.slotBreakdown.forEach((item) => {
          if (item.status === "exempt") return;
          const cat = item.slot.cat || "General";
          domainMax[cat] = (domainMax[cat] || 0) + item.maxPts;
          domainEarned[cat] = (domainEarned[cat] || 0) + item.earnedPts;
        });
      }

      const cats = Object.keys(domainMax);
      if (cats.length === 0) {
        catContainer.innerHTML = `<p class="block-sub">Activate a schedule and log sessions to unlock category breakdown.</p>`;
      } else {
        catContainer.innerHTML = cats
          .map((cat) => {
            const pct = domainMax[cat] > 0 ? Math.round((domainEarned[cat] / domainMax[cat]) * 100) : 0;
            return `
              <div class="cat-bar-row">
                <div class="cat-bar-top"><span>${escapeHtml(cat)}</span><strong class="mono-num">${pct}%</strong></div>
                <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join("");
      }
    }

    if (tagContainer) {
      const loggedKeys = Object.keys(st.days).filter((k) => {
        const sc = S.computeDayScore(k);
        return sc.completedCount > 0 || (st.days[k].focusMins || 0) > 0;
      });

      if (loggedKeys.length === 0) {
        tagContainer.innerHTML = `<p class="block-sub">Tag your days in Schedules tab to reveal score impact deltas.</p>`;
      } else {
        const baseline =
          loggedKeys.reduce((acc, k) => acc + S.computeDayScore(k).pct, 0) / loggedKeys.length;
        const allTags = [
          "#EarlyWake",
          "#DeepFlow",
          "#CampusLab",
          "#Gym/Yoga",
          "#HostelNoise",
          "#LateScroll",
          "#ExamWeek"
        ];
        tagContainer.innerHTML = allTags
          .map((tag) => {
            const matching = loggedKeys.filter((k) => (st.days[k].tags || []).includes(tag));
            if (matching.length === 0) {
              return `<div class="cat-bar-top"><span>${tag}</span><span class="block-sub">No data</span></div>`;
            }
            const avg =
              matching.reduce((acc, k) => acc + S.computeDayScore(k).pct, 0) / matching.length;
            const delta = Math.round(avg - baseline);
            const sign = delta >= 0 ? "+" : "";
            const color = delta >= 0 ? "#10b981" : "#f43f5e";
            return `<div class="cat-bar-top"><span>${tag} (${matching.length}d)</span><strong class="mono-num" style="color:${color}">${sign}${delta}%</strong></div>`;
          })
          .join("");
      }
    }
  }

  /* ========================================================================
     5. SM-2 SPACED REPETITION ACTIVE RECALL ARENA
     ======================================================================== */
  function renderSm2Arena() {
    const stage = document.getElementById("sm2-arena-stage");
    const statsLbl = document.getElementById("sm2-queue-stats");
    const filterRow = document.getElementById("sm2-subject-filters");
    if (!stage) return;

    const S = global.ComebackStorage;
    const st = S.getState();
    const todayKey = S.getLogicalDayKey();
    const cards = st.sm2Cards || [];

    if (filterRow) {
      const subjects = ["all", ...new Set(cards.map((c) => c.subject))];
      filterRow.innerHTML = subjects
        .map(
          (sub) =>
            `<button type="button" class="pill-btn ${activeSm2Subject === sub ? "active" : ""}" data-sm2-sub="${escapeHtml(sub)}">${sub === "all" ? "All Decks" : escapeHtml(sub)}</button>`
        )
        .join("");
      filterRow.querySelectorAll("[data-sm2-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeSm2Subject = btn.dataset.sm2Sub;
          sm2Flipped = false;
          renderSm2Arena();
        });
      });
    }

    const filtered =
      activeSm2Subject === "all" ? cards : cards.filter((c) => c.subject === activeSm2Subject);
    const dueCards = filtered.filter((c) => (c.dueDate || "2000-01-01") <= todayKey);

    if (statsLbl) {
      statsLbl.textContent = `${dueCards.length} due today · ${filtered.length} total cards · Space to flip, 1–4 to rate`;
    }

    if (dueCards.length === 0) {
      currentSm2CardId = null;
      stage.innerHTML = `
        <div class="sm2-flashcard">
          <div>
            <span class="eyebrow-tag">QUEUE CLEARED</span>
            <p class="slot-title-txt">All due SM-2 cards mastered for today.</p>
            <p class="block-sub">Add new problem patterns or formulas above to grow your retention graph.</p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="sm2-practice-all-btn">Review All Cards Anyway</button>
        </div>
      `;
      document.getElementById("sm2-practice-all-btn")?.addEventListener("click", () => {
        cards.forEach((c) => {
          c.dueDate = todayKey;
        });
        S.saveState();
        renderSm2Arena();
      });
      return;
    }

    const card = dueCards[0];
    currentSm2CardId = card.id;
    const frontHtml = card.isCode
      ? `<pre class="sm2-code-block">${escapeHtml(card.front)}</pre>`
      : `<p class="slot-title-txt">${escapeHtml(card.front)}</p>`;
    const backHtml = card.isCode
      ? `<pre class="sm2-code-block">${escapeHtml(card.back)}</pre>`
      : `<p class="block-sub" style="color:var(--text-1);white-space:pre-line">${escapeHtml(card.back)}</p>`;

    stage.innerHTML = `
      <div class="sm2-flashcard">
        <div class="panel-header-row" style="margin-bottom:4px">
          <span class="eyebrow-tag">${escapeHtml(card.subject)} · INTERVAL ${card.interval || 1}D · EASE ${(card.ease || 2.5).toFixed(2)}</span>
          <button type="button" class="btn btn-ghost btn-xs" id="sm2-delete-card-btn">Delete</button>
        </div>
        <div>
          ${frontHtml}
          ${sm2Flipped ? `<hr style="border:0;border-top:1px solid var(--border-hairline);margin:12px 0" />${backHtml}` : ""}
        </div>
        ${
          !sm2Flipped
            ? `<button type="button" class="btn btn-primary btn-block" id="sm2-flip-btn">Reveal Answer (Space)</button>`
            : `<div class="sm2-rating-grid">
                <button type="button" class="btn btn-danger btn-xs" data-sm2-q="1">1 · Again</button>
                <button type="button" class="btn btn-ghost btn-xs" data-sm2-q="2">2 · Hard</button>
                <button type="button" class="btn btn-primary btn-xs" data-sm2-q="3">3 · Good</button>
                <button type="button" class="btn btn-ghost btn-xs" data-sm2-q="4">4 · Easy</button>
              </div>`
        }
      </div>
    `;

    document.getElementById("sm2-flip-btn")?.addEventListener("click", () => {
      sm2Flipped = true;
      renderSm2Arena();
    });

    document.getElementById("sm2-delete-card-btn")?.addEventListener("click", () => {
      st.sm2Cards = st.sm2Cards.filter((c) => c.id !== card.id);
      S.saveState();
      sm2Flipped = false;
      renderSm2Arena();
    });

    stage.querySelectorAll("[data-sm2-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const updated = S.gradeSm2Card(card.id, Number(btn.dataset.sm2Q));
        sm2Flipped = false;
        renderSm2Arena();
        if (updated && global.ComebackApp) {
          global.ComebackApp.showToast(`Card scheduled in ${updated.interval}d (+10 XP).`);
          global.ComebackApp.refreshAllViews();
        }
      });
    });
  }

  /* ========================================================================
     6. DISTRACTION-FREE YOUTUBE STUDY THEATRE
     ======================================================================== */
  function parseYouTubeTarget(raw) {
    const str = String(raw || "").trim();
    if (!str) return null;
    try {
      if (str.includes("list=")) {
        const u = new URL(str.startsWith("http") ? str : "https://" + str);
        const listId = u.searchParams.get("list");
        if (listId) {
          return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}&rel=0`;
        }
      }
      if (str.includes("youtu.be/")) {
        const id = str.split("youtu.be/")[1].split(/[?&]/)[0];
        return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
      }
      if (str.includes("v=")) {
        const u = new URL(str.startsWith("http") ? str : "https://" + str);
        const vid = u.searchParams.get("v");
        if (vid) {
          return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}?rel=0`;
        }
      }
    } catch (_) {}
    if (/^[a-zA-Z0-9_-]{11}$/.test(str)) {
      return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(str)}?rel=0`;
    }
    if (/^PL[a-zA-Z0-9_-]{10,}$/.test(str)) {
      return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(str)}&rel=0`;
    }
    return null;
  }

  function loadYouTubeTheatre(rawInput) {
    const embedUrl = parseYouTubeTarget(rawInput);
    const frame = document.getElementById("youtube-theatre-frame");
    if (!embedUrl || !frame) {
      global.ComebackApp?.showToast("Paste a valid YouTube video/playlist link or 11-char ID.");
      return;
    }
    frame.src = embedUrl;
    global.ComebackApp?.showToast("Loaded in Distraction-Free Study Theatre.");
  }

  /* ========================================================================
     7. LIVE OPEN LIBRARY E-BOOKS & DEV.TO ENGINEERING FEED
     ======================================================================== */
  async function fetchLiveResources(query, sourceMode) {
    const grid = document.getElementById("live-resources-grid");
    const status = document.getElementById("live-feed-status");
    const S = global.ComebackStorage;
    const st = S.getState();

    if (!grid) return;

    if (sourceMode === "bookmarks") {
      const bms = st.bookmarks || [];
      if (status) status.textContent = `Showing ${bms.length} saved offline bookmarks.`;
      renderResourceTiles(grid, bms);
      return;
    }

    if (status) status.textContent = "Querying live Open Library & Dev.to APIs...";
    const q = encodeURIComponent(query || "algorithms systems");
    const results = [];

    try {
      const tasks = [];
      if (sourceMode === "both" || sourceMode === "books") {
        tasks.push(
          fetch(`https://openlibrary.org/search.json?q=${q}&limit=6`)
            .then((r) => r.json())
            .then((data) => {
              (data.docs || []).forEach((doc) => {
                results.push({
                  id: `ol_${doc.key}`,
                  tag: "OPEN LIBRARY E-BOOK",
                  title: doc.title || "Untitled Book",
                  meta: `${(doc.author_name || ["Unknown Author"])[0]} · ${doc.first_publish_year || ""}`,
                  desc: doc.first_sentence
                    ? String(doc.first_sentence[0])
                    : "Free digital lending & reference record via Open Library.",
                  url: `https://openlibrary.org${doc.key}`
                });
              });
            })
            .catch(() => {})
        );
      }

      if (sourceMode === "both" || sourceMode === "devto") {
        const tag = encodeURIComponent(
          (query || "programming")
            .split(/\s+/)[0]
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "") || "programming"
        );
        tasks.push(
          fetch(`https://dev.to/api/articles?tag=${tag}&per_page=6`)
            .then((r) => r.json())
            .then((arr) => {
              (Array.isArray(arr) ? arr : []).forEach((art) => {
                results.push({
                  id: `dev_${art.id}`,
                  tag: "DEV.TO ENGINEERING",
                  title: art.title,
                  meta: `${art.user?.name || "Engineer"} · ${art.reading_time_minutes || 4}m read`,
                  desc: art.description || "Technical engineering article.",
                  url: art.url
                });
              });
            })
            .catch(() => {})
        );
      }

      await Promise.all(tasks);
      if (results.length > 0) {
        liveFeedCache = results;
        if (status) status.textContent = `Loaded ${results.length} live resources.`;
        renderResourceTiles(grid, results);
      } else if (liveFeedCache.length > 0) {
        if (status) status.textContent = "Offline / cached results displayed.";
        renderResourceTiles(grid, liveFeedCache);
      } else {
        if (status) status.textContent = "Offline mode — showing built-in CS Cartridges.";
        renderResourceTiles(
          grid,
          global.COMEBACK_DATA.CS_CARTRIDGES.map((k) => ({
            id: k.id,
            tag: k.badge,
            title: k.title,
            meta: k.category.toUpperCase(),
            desc: k.summary,
            url: "#"
          }))
        );
      }
    } catch (_) {
      if (status) status.textContent = "Network unavailable — offline cache active.";
    }
  }

  function renderResourceTiles(container, items) {
    const S = global.ComebackStorage;
    const st = S.getState();
    const savedIds = new Set((st.bookmarks || []).map((b) => b.id));

    if (!items || items.length === 0) {
      container.innerHTML = `<p class="block-sub">No matching resources found.</p>`;
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const isSaved = savedIds.has(item.id);
        return `
          <article class="res-tile">
            <div class="panel-header-row" style="margin-bottom:2px">
              <span class="eyebrow-tag">${escapeHtml(item.tag)}</span>
              <button type="button" class="btn btn-ghost btn-xs" data-bm-id="${escapeHtml(item.id)}">${isSaved ? "Saved ✓" : "+ Save"}</button>
            </div>
            <h3 class="slot-title-txt">${escapeHtml(item.title)}</h3>
            <p class="slot-sub-meta">${escapeHtml(item.meta || "")}</p>
            <p class="block-sub">${escapeHtml(item.desc || "")}</p>
            <div class="btn-cluster">
              ${item.url && item.url !== "#" ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Open Resource</a>` : ""}
            </div>
          </article>
        `;
      })
      .join("");

    container.querySelectorAll("[data-bm-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = items.find((x) => x.id === btn.dataset.bmId);
        if (!found) return;
        const idx = st.bookmarks.findIndex((b) => b.id === found.id);
        if (idx >= 0) st.bookmarks.splice(idx, 1);
        else st.bookmarks.unshift(found);
        S.saveState();
        renderResourceTiles(container, items);
        global.ComebackApp?.showToast(
          idx >= 0 ? "Removed from Saved Vault." : "Bookmarked offline!"
        );
      });
    });
  }

  /* ========================================================================
     8. LUXURY HTML5 CANVAS PNG SHARE STUDIO (1080x1350 HIGH-RES) + .ICS
     ======================================================================== */
  function renderPngCard(templateId) {
    if (templateId) activePngTemplate = templateId;
    const canvas = document.getElementById("png-preview-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    const S = global.ComebackStorage;
    const st = S.getState();
    const todayKey = S.getLogicalDayKey();
    const day = S.getDayRecord(todayKey);
    const sc = S.computeDayScore(todayKey);
    const streaks = S.recalculateStreaksAndShields();
    const r = S.getRankInfo();
    const hideNotes = document.getElementById("png-privacy-shield-chk")?.checked ?? true;
    const phoneCap = Number(st.settings.phoneCapMins) || 180;
    const phoneMins = Number(day.phoneMins) || 0;
    const thermal =
      phoneMins > phoneCap ? "OVERHEAT PENALTY" : phoneMins > phoneCap * 0.75 ? "WARM" : "COOL";

    ctx.clearRect(0, 0, W, H);
    if (activePngTemplate !== "sticker") {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#050608");
      grad.addColorStop(0.55, "#0d121d");
      grad.addColorStop(1, "#06080f");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = "rgba(8, 11, 18, 0.94)";
      ctx.fillRect(40, 40, W - 80, H - 80);
    }

    // Luxury Titanium Frame
    ctx.strokeStyle = "#00f5d4";
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Header
    ctx.fillStyle = "#00f5d4";
    ctx.font = "bold 28px monospace";
    ctx.fillText("COMEBACK OS v5.0 // GLOBAL TITANIUM", 96, 125);

    ctx.fillStyle = "#98a2b8";
    ctx.font = "24px monospace";
    ctx.fillText(
      `OPERATOR: ${String(st.settings.operatorName || "OPERATOR").toUpperCase()}  ·  ${todayKey}`,
      96,
      170
    );

    if (activePngTemplate === "receipt" || activePngTemplate === "sticker") {
      ctx.fillStyle = "#f5f7fc";
      ctx.font = "bold 168px monospace";
      ctx.fillText(`${sc.pct}%`, 96, 370);

      ctx.fillStyle = "#00f5d4";
      ctx.font = "bold 30px monospace";
      ctx.fillText(`EXECUTION SCORE (${sc.finalPts}/1000 PTS)  ·  ${thermal}`, 96, 425);

      const slotsSummary = sc.hasSchedule
        ? `${sc.completedCount} / ${sc.totalSessions} SESSIONS (${sc.scheduleName.toUpperCase()})`
        : "UNSCHEDULED DEEP WORK MODE";

      const fdrVal =
        phoneMins > 0 ? ((day.focusMins || 0) / phoneMins).toFixed(1) : String(day.focusMins || 0);

      const metrics = [
        ["ACTIVE STREAK", `${streaks.currentStreak} DAYS (BEST ${streaks.bestStreak}D)`],
        ["30D SYSTEM INTEGRITY", `${streaks.integrity30}%`],
        ["ROUTINE EXECUTION", slotsSummary],
        ["DEEP FOCUS LOGGED", `${day.focusMins || 0} MINUTES`],
        ["FOCUS / DISTRACTION", `${fdrVal}x FDR (${phoneMins}/${phoneCap}M)`],
        ["CRYSTALLINE RANK", `LVL ${r.current.level} · ${r.current.name.toUpperCase()} (${r.xp} XP)`]
      ];

      let y = 520;
      metrics.forEach(([k, v]) => {
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(96, y - 38);
        ctx.lineTo(W - 96, y - 38);
        ctx.stroke();

        ctx.fillStyle = "#98a2b8";
        ctx.font = "23px monospace";
        ctx.fillText(k, 96, y);

        ctx.fillStyle = "#f5f7fc";
        ctx.font = "bold 25px monospace";
        ctx.fillText(v.slice(0, 32), 470, y);
        y += 88;
      });

      const footerLine =
        !hideNotes && day.note
          ? `DEBRIEF: ${day.note.slice(0, 56)}`
          : "VERIFIED OFFLINE TELEMETRY · ZERO EXCUSES";
      ctx.fillStyle = "#00f5d4";
      ctx.font = "22px monospace";
      ctx.fillText(footerLine, 96, H - 110);
    } else if (activePngTemplate === "heatmap") {
      ctx.fillStyle = "#f5f7fc";
      ctx.font = "bold 50px sans-serif";
      ctx.fillText("365-DAY CONSISTENCY MATRIX", 96, 265);

      const rows = 7;
      const sz = 14;
      const gap = 3;
      for (let i = 364; i >= 0; i--) {
        const idx = 364 - i;
        const d = new Date(todayKey + "T12:00:00Z");
        d.setUTCDate(d.getUTCDate() - i);
        const pct = S.computeDayScore(d.toISOString().slice(0, 10)).pct;
        const col = Math.floor(idx / rows);
        const row = idx % rows;
        ctx.fillStyle =
          pct >= 90
            ? "#00f5d4"
            : pct >= 75
            ? "rgba(0,245,212,0.72)"
            : pct >= 45
            ? "rgba(0,245,212,0.42)"
            : pct > 0
            ? "rgba(0,245,212,0.2)"
            : "rgba(255,255,255,0.08)";
        ctx.fillRect(96 + col * (sz + gap), 340 + row * (sz + gap), sz, sz);
      }

      ctx.fillStyle = "#f5f7fc";
      ctx.font = "bold 38px monospace";
      ctx.fillText(
        `STREAK: ${streaks.currentStreak}D  |  INTEGRITY: ${streaks.integrity30}%  |  SHIELDS: ${streaks.cryoShields}/4`,
        96,
        560
      );
    } else if (activePngTemplate === "radar") {
      ctx.fillStyle = "#f5f7fc";
      ctx.font = "bold 50px sans-serif";
      ctx.fillText(`RANK: ${r.current.name.toUpperCase()} (LVL ${r.current.level})`, 96, 265);

      const axes = computeRadarAxes();
      const rcx = W / 2;
      const rcy = 680;
      const maxR = 290;

      [0.33, 0.66, 1].forEach((scale) => {
        ctx.beginPath();
        axes.forEach((_, i) => {
          const ang = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
          const px = rcx + maxR * scale * Math.cos(ang);
          const py = rcy + maxR * scale * Math.sin(ang);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      ctx.beginPath();
      axes.forEach((ax, i) => {
        const ang = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
        const rad = (ax.val / 100) * maxR;
        const px = rcx + rad * Math.cos(ang);
        const py = rcy + rad * Math.sin(ang);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = "rgba(0,245,212,0.26)";
      ctx.fill();
      ctx.strokeStyle = "#00f5d4";
      ctx.lineWidth = 5;
      ctx.stroke();

      axes.forEach((ax, i) => {
        const ang = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
        const lx = rcx + (maxR + 65) * Math.cos(ang);
        const ly = rcy + (maxR + 45) * Math.sin(ang);
        ctx.fillStyle = "#f5f7fc";
        ctx.font = "bold 24px monospace";
        ctx.textAlign = "center";
        ctx.fillText(`${ax.label.toUpperCase()} ${ax.val}%`, lx, ly);
      });
      ctx.textAlign = "left";
    }
  }

  function downloadPngCard() {
    const canvas = document.getElementById("png-preview-canvas");
    if (!canvas) return;
    renderPngCard();
    const link = document.createElement("a");
    link.download = `comeback-os-${activePngTemplate}-${global.ComebackStorage.getLogicalDayKey()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function sharePngCard() {
    const canvas = document.getElementById("png-preview-canvas");
    if (!canvas) return;
    renderPngCard();
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "comeback-os-telemetry.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ title: "Comeback OS v5.0 Telemetry", files: [file] });
          return;
        } catch (_) {}
      }
      downloadPngCard();
    }, "image/png");
  }

  function exportScheduleICS() {
    const sched = global.ComebackStorage.getActiveSchedule();
    if (!sched) {
      global.ComebackApp?.showToast("Activate a schedule in the Schedules tab before exporting .ICS alarms.");
      return;
    }

    const today = global.ComebackStorage.getLogicalDayKey().replace(/-/g, "");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Comeback OS v5.0//Titanium Execution Engine//EN"
    ];

    sched.slots.forEach((slot) => {
      const sClean = slot.start.replace(":", "") + "00";
      const eClean = slot.end.replace(":", "") + "00";
      lines.push(
        "BEGIN:VEVENT",
        `UID:${slot.id}@comebackos.local`,
        `DTSTAMP:${today}T000000Z`,
        `DTSTART:${today}T${sClean}`,
        `DTEND:${today}T${eClean}`,
        `SUMMARY:[Comeback OS] ${slot.title}`,
        `DESCRIPTION:${slot.cat} | Min-Viable: ${slot.minViable || "Execute core block"}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT0M",
        "ACTION:DISPLAY",
        `DESCRIPTION:Session Ignition: ${slot.title}`,
        "END:VALARM",
        "END:VEVENT"
      );
    });

    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ComebackOS_${sched.id}_Alarms.ics`;
    a.click();
    URL.revokeObjectURL(url);
    global.ComebackApp?.showToast(`Exported ${sched.slots.length} native calendar alarms (.ICS).`);
  }

  function handleSm2Keydown(e) {
    if (!document.getElementById("view-explore")?.classList.contains("active")) return;
    if (!document.getElementById("explore-pane-sm2")?.classList.contains("active")) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (!currentSm2CardId) return;

    if (e.code === "Space" && !sm2Flipped) {
      e.preventDefault();
      sm2Flipped = true;
      renderSm2Arena();
    } else if (sm2Flipped && ["1", "2", "3", "4"].includes(e.key)) {
      e.preventDefault();
      const updated = global.ComebackStorage.gradeSm2Card(currentSm2CardId, Number(e.key));
      sm2Flipped = false;
      renderSm2Arena();
      if (updated && global.ComebackApp) {
        global.ComebackApp.showToast(`Card scheduled in ${updated.interval}d (+10 XP).`);
        global.ComebackApp.refreshAllViews();
      }
    }
  }

  function renderAllPro() {
    const metricSel = document.getElementById("heatmap-metric-select");
    renderHeatmapSvg(metricSel ? metricSel.value : "score");
    renderRadarSvg();
    renderSparklineSvg();
    renderCategoryAndTagTelemetry();
    renderSm2Arena();
    renderPngCard();
  }

  global.ComebackPro = {
    renderHeatmapSvg,
    openDateInspector,
    renderRadarSvg,
    renderSparklineSvg,
    renderCategoryAndTagTelemetry,
    renderSm2Arena,
    loadYouTubeTheatre,
    fetchLiveResources,
    renderPngCard,
    downloadPngCard,
    sharePngCard,
    exportScheduleICS,
    handleSm2Keydown,
    renderAllPro
  };
})(window);
