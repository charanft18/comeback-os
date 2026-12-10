/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — pro.js
   5 Interactive SVG Telemetry Charts (365d Heatmap + Date Inspector, 5-Axis
   Radar Polygon, 30d Momentum Sparkline, Category Execution Bars & Tag Impact
   Correlations), Upgraded SM-2 Spaced Repetition Arena, Distraction-Free
   YouTube Study Theatre, Live Open Library & Dev.to Aggregator, and 4 High-Res
   1080x1350 Luxury Canvas PNG Receipt & Share Templates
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
     1. 365-DAY MULTI-MODE CONSISTENCY HEATMAP SVG
     ======================================================================== */
  function renderHeatmapSvg(metric) {
    const svg = document.getElementById("telemetry-heatmap-svg");
    if (!svg) return;
    const S = global.ComebackStorage;
    const todayKey = S.getLogicalDateKey();
    const cellSize = 11;
    const gap = 3;
    const step = cellSize + gap;

    // Build 365 days ending today
    const days = [];
    for (let i = 364; i >= 0; i--) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const dk = d.toISOString().slice(0, 10);
      const t = S.computeDayTelemetry(dk);
      days.push({ dk, dow: d.getUTCDay(), t });
    }

    const firstDow = days[0].dow;
    let rects = "";

    days.forEach((item, idx) => {
      const offsetIdx = idx + firstDow;
      const col = Math.floor(offsetIdx / 7);
      const row = offsetIdx % 7;
      const x = col * step + 2;
      const y = row * step + 6;

      let intensity = 0;
      const { t } = item;
      if (metric === "focus") {
        intensity = t.focusMins >= 180 ? 4 : t.focusMins >= 120 ? 3 : t.focusMins >= 60 ? 2 : t.focusMins > 0 ? 1 : 0;
      } else if (metric === "phone") {
        if (t.completedCount > 0 || t.phoneMins > 0) {
          intensity = t.phoneMins <= t.phoneCap * 0.5 ? 4 : t.phoneMins <= t.phoneCap ? 3 : t.phoneMins <= t.phoneCap * 1.25 ? 2 : 1;
        }
      } else if (metric === "urges") {
        intensity = t.urgesResisted >= 4 ? 4 : t.urgesResisted >= 3 ? 3 : t.urgesResisted >= 2 ? 2 : t.urgesResisted >= 1 ? 1 : 0;
      } else {
        intensity = t.scorePct >= 90 ? 4 : t.scorePct >= 75 ? 3 : t.scorePct >= 45 ? 2 : t.scorePct > 0 ? 1 : 0;
      }

      const fills = [
        "rgba(255,255,255,0.06)",
        "rgba(0,245,212,0.22)",
        "rgba(0,245,212,0.46)",
        "rgba(0,245,212,0.74)",
        "#00f5d4"
      ];

      rects += `<rect class="hm-rect" data-date="${item.dk}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.5" fill="${fills[intensity]}"><title>${item.dk}: Score ${t.scorePct}% · Focus ${t.focusMins}m · Phone ${t.phoneMins}m</title></rect>`;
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
    const t = S.computeDayTelemetry(dateKey);
    const day = st.days[dateKey] || {};

    body.innerHTML = `
      <div class="telemetry-kpis">
        <div class="kpi-box"><span class="kpi-num mono-num">${t.scorePct}%</span><span class="kpi-lbl">Score</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${t.completedCount}/${t.totalSlots}</span><span class="kpi-lbl">Slots</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${t.focusMins}m</span><span class="kpi-lbl">Focus</span></div>
        <div class="kpi-box"><span class="kpi-num mono-num">${t.phoneMins}m</span><span class="kpi-lbl">Phone</span></div>
      </div>
      <div class="phone-cap-card">
        <span class="eyebrow-tag">DATE: ${escapeHtml(dateKey)} · ${escapeHtml(t.thermalState)}</span>
        <p class="slot-title-txt">Debrief Note</p>
        <p class="block-sub">${escapeHtml(day.note || "No debrief note recorded for this date.")}</p>
        <p class="block-sub mt-10">Tags: ${escapeHtml((day.tags || []).join(" ") || "None")}</p>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  /* ========================================================================
     2. 5-AXIS PERFORMANCE RADAR POLYGON SVG
     ======================================================================== */
  function computeRadarAxes() {
    const S = global.ComebackStorage;
    const st = S.getState();
    const c = S.computeConsistencyMetrics();
    const todayKey = S.getLogicalDateKey();

    let totalSlots = 0;
    let onTimeSlots = 0;
    let totalFocus14d = 0;

    for (let i = 0; i < 14; i++) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const dk = d.toISOString().slice(0, 10);
      const t = S.computeDayTelemetry(dk);
      totalSlots += t.completedCount;
      onTimeSlots += t.onTimeCount;
      totalFocus14d += t.focusMins;
    }

    const consistency = Math.min(100, c.integrity30d);
    const punctuality = totalSlots > 0 ? Math.min(100, Math.round((onTimeSlots / totalSlots) * 100)) : 20;
    const deepFocus = Math.min(100, Math.round((totalFocus14d / (14 * 120)) * 100));
    const recovery = Math.min(100, 35 + (st.stats.salvageWins || 0) * 12 + c.cryoShields * 10);
    const recall = Math.min(100, 25 + (st.stats.sm2Reviews || 0) * 2);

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
    const maxR = 84;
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
      spokesHtml += `<line x1="${cx}" y1="${cy}" x2="${ox}" y2="${oy}" stroke="rgba(255,255,255,0.12)" stroke-width="1" />`;

      const [lx, ly] = pt(i, maxR + 22);
      labelsHtml += `<text x="${lx}" y="${ly}" fill="#98a2b8" font-size="10" font-weight="700" text-anchor="middle" dominant-baseline="middle">${ax.label} (${ax.val}%)</text>`;

      dataPts.push(pt(i, (ax.val / 100) * maxR).join(","));
    });

    svg.innerHTML = `
      ${webHtml}
      ${spokesHtml}
      <polygon points="${dataPts.join(" ")}" fill="rgba(0,245,212,0.22)" stroke="#00f5d4" stroke-width="2.2" />
      ${labelsHtml}
    `;
  }

  /* ========================================================================
     3. 30-DAY MOMENTUM AREA SPARKLINE SVG
     ======================================================================== */
  function renderSparklineSvg() {
    const svg = document.getElementById("telemetry-sparkline-svg");
    if (!svg) return;
    const S = global.ComebackStorage;
    const todayKey = S.getLogicalDateKey();
    const w = 360;
    const h = 165;
    const padX = 14;
    const padY = 18;

    const scores = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(todayKey + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      scores.push(S.computeDayTelemetry(d.toISOString().slice(0, 10)).scorePct);
    }

    const stepX = (w - padX * 2) / (scores.length - 1);
    const coords = scores.map((sc, idx) => {
      const x = padX + idx * stepX;
      const y = h - padY - (sc / 100) * (h - padY * 2);
      return [x, y];
    });

    const linePath = coords.map((c, idx) => `${idx === 0 ? "M" : "L"}${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(" ");
    const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${h - padY} L${coords[0][0].toFixed(1)},${h - padY} Z`;

    svg.innerHTML = `
      <defs>
        <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#00f5d4" stop-opacity="0.38" />
          <stop offset="100%" stop-color="#00f5d4" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <line x1="${padX}" y1="${h - padY - 0.75 * (h - padY * 2)}" x2="${w - padX}" y2="${h - padY - 0.75 * (h - padY * 2)}" stroke="rgba(255,255,255,0.14)" stroke-dasharray="4 4" />
      <path d="${areaPath}" fill="url(#sparkGrad)" />
      <path d="${linePath}" fill="none" stroke="#00f5d4" stroke-width="2.4" stroke-linecap="round" />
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
    const todayKey = S.getLogicalDateKey();

    if (catContainer) {
      const domainTotals = {};
      const domainEarned = {};
      for (let i = 0; i < 14; i++) {
        const d = new Date(todayKey + "T12:00:00Z");
        d.setUTCDate(d.getUTCDate() - i);
        const dk = d.toISOString().slice(0, 10);
        const day = st.days[dk];
        if (!day) continue;
        const mode = st.modes[day.modeId] || st.modes[st.activeModeId];
        (mode?.slots || []).forEach((s) => {
          const log = day.slotLogs?.[s.id];
          if (log && log.status === "exempt") return;
          domainTotals[s.category] = (domainTotals[s.category] || 0) + 1;
          if (log && log.credit > 0) {
            domainEarned[s.category] = (domainEarned[s.category] || 0) + log.credit;
          }
        });
      }

      const cats = Object.keys(domainTotals);
      if (cats.length === 0) {
        catContainer.innerHTML = `<p class="block-sub">Log schedule slots to unlock domain breakdown.</p>`;
      } else {
        catContainer.innerHTML = cats.map((cat) => {
          const pct = Math.round(((domainEarned[cat] || 0) / domainTotals[cat]) * 100);
          return `
            <div class="cat-bar-row">
              <div class="cat-bar-top"><span>${escapeHtml(cat)}</span><strong class="mono-num">${pct}%</strong></div>
              <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
            </div>
          `;
        }).join("");
      }
    }

    if (tagContainer) {
      const loggedKeys = Object.keys(st.days).filter((k) => S.computeDayTelemetry(k).completedCount > 0);
      if (loggedKeys.length === 0) {
        tagContainer.innerHTML = `<p class="block-sub">Tag your days in Mission tab to reveal score deltas.</p>`;
      } else {
        const baseline = loggedKeys.reduce((acc, k) => acc + S.computeDayTelemetry(k).scorePct, 0) / loggedKeys.length;
        const allTags = ["#EarlyWake", "#DeepFlow", "#Gym/Yoga", "#HostelNoise", "#LateScroll", "#ExamWeek"];
        tagContainer.innerHTML = allTags.map((tag) => {
          const matching = loggedKeys.filter((k) => (st.days[k].tags || []).includes(tag));
          if (matching.length === 0) {
            return `<div class="cat-bar-top"><span>${tag}</span><span class="block-sub">No data</span></div>`;
          }
          const avg = matching.reduce((acc, k) => acc + S.computeDayTelemetry(k).scorePct, 0) / matching.length;
          const delta = Math.round(avg - baseline);
          const sign = delta >= 0 ? "+" : "";
          const color = delta >= 0 ? "#10b981" : "#f43f5e";
          return `<div class="cat-bar-top"><span>${tag} (${matching.length}d)</span><strong class="mono-num" style="color:${color}">${sign}${delta}%</strong></div>`;
        }).join("");
      }
    }
  }

  /* ========================================================================
     5. SM-2 SPACED REPETITION ARENA
     ======================================================================== */
  function renderSm2Arena() {
    const stage = document.getElementById("sm2-arena-stage");
    const statsLbl = document.getElementById("sm2-queue-stats");
    const filterRow = document.getElementById("sm2-subject-filters");
    if (!stage) return;

    const S = global.ComebackStorage;
    const st = S.getState();
    const todayKey = S.getLogicalDateKey();
    const cards = st.flashcards || [];

    if (filterRow) {
      const subjects = ["all", ...new Set(cards.map((c) => c.subject))];
      filterRow.innerHTML = subjects.map((sub) =>
        `<button type="button" class="pill-btn ${activeSm2Subject === sub ? "active" : ""}" data-sm2-sub="${escapeHtml(sub)}">${sub === "all" ? "All Decks" : escapeHtml(sub)}</button>`
      ).join("");
      filterRow.querySelectorAll("[data-sm2-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeSm2Subject = btn.dataset.sm2Sub;
          sm2Flipped = false;
          renderSm2Arena();
        });
      });
    }

    const filtered = activeSm2Subject === "all" ? cards : cards.filter((c) => c.subject === activeSm2Subject);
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
        cards.forEach((c) => { c.dueDate = todayKey; });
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
        <div class="block-head">
          <span class="eyebrow-tag">${escapeHtml(card.subject)} · INTERVAL ${card.interval || 1}D</span>
          <button type="button" class="btn btn-ghost btn-xs" id="sm2-delete-card-btn">Delete</button>
        </div>
        <div>
          ${frontHtml}
          ${sm2Flipped ? `<hr class="hairline-sep" style="margin:12px 0" />${backHtml}` : ""}
        </div>
        ${!sm2Flipped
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
      st.flashcards = st.flashcards.filter((c) => c.id !== card.id);
      S.saveState();
      sm2Flipped = false;
      renderSm2Arena();
    });

    stage.querySelectorAll("[data-sm2-q]").forEach((btn) => {
      btn.addEventListener("click", () => rateSm2Card(card.id, Number(btn.dataset.sm2Q)));
    });
  }

  function rateSm2Card(cardId, quality) {
    const S = global.ComebackStorage;
    const st = S.getState();
    const card = st.flashcards.find((c) => c.id === cardId);
    if (!card) return;

    // SM-2 Algorithm
    if (quality === 1) {
      card.repetition = 0;
      card.interval = 1;
    } else {
      if (card.repetition === 0) card.interval = 1;
      else if (card.repetition === 1) card.interval = 4;
      else card.interval = Math.round(card.interval * (card.easeFactor || 2.5));
      if (quality === 4) card.interval = Math.round(card.interval * 1.35);
      card.repetition += 1;
    }

    const qMap = { 1: 1, 2: 3, 3: 4, 4: 5 };
    const q = qMap[quality] || 4;
    card.easeFactor = Math.max(1.3, (card.easeFactor || 2.5) + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

    const nextDate = new Date(S.getLogicalDateKey() + "T12:00:00Z");
    nextDate.setUTCDate(nextDate.getUTCDate() + card.interval);
    card.dueDate = nextDate.toISOString().slice(0, 10);

    st.stats.sm2Reviews = Number(st.stats.sm2Reviews || 0) + 1;
    S.addXp(8);
    S.saveState();

    sm2Flipped = false;
    renderSm2Arena();
    if (global.ComebackApp) {
      global.ComebackApp.showToast(`Card scheduled in ${card.interval}d (+8 XP).`);
    }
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
        if (listId) return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}&rel=0`;
      }
      if (str.includes("youtu.be/")) {
        const id = str.split("youtu.be/")[1].split(/[?&]/)[0];
        return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
      }
      if (str.includes("v=")) {
        const u = new URL(str.startsWith("http") ? str : "https://" + str);
        const vid = u.searchParams.get("v");
        if (vid) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}?rel=0`;
      }
    } catch (_) {}
    if (/^[a-zA-Z0-9_-]{11}$/.test(str)) {
      return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(str)}?rel=0`;
    }
    return null;
  }

  function loadYouTubeTheatre(rawInput) {
    const embedUrl = parseYouTubeTarget(rawInput);
    const frame = document.getElementById("youtube-theatre-frame");
    if (!embedUrl || !frame) {
      if (global.ComebackApp) global.ComebackApp.showToast("Paste a valid YouTube video/playlist link or 11-char ID.");
      return;
    }
    frame.src = embedUrl;
    if (global.ComebackApp) global.ComebackApp.showToast("Loaded in Distraction-Free Study Theatre.");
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
                  desc: doc.first_sentence ? String(doc.first_sentence[0]) : "Free digital lending & reference record via Open Library.",
                  url: `https://openlibrary.org${doc.key}`
                });
              });
            })
            .catch(() => {})
        );
      }

      if (sourceMode === "both" || sourceMode === "devto") {
        const tag = encodeURIComponent((query || "programming").split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, "") || "programming");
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
        if (status) status.textContent = "Offline mode — showing built-in Knowledge Cartridges.";
        renderResourceTiles(grid, global.ComebackData.KNOWLEDGE_CARTRIDGES.map((k) => ({
          id: k.id,
          tag: k.source,
          title: k.title,
          meta: k.cat.toUpperCase(),
          desc: k.desc,
          url: k.url || "#"
        })));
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

    container.innerHTML = items.map((item) => {
      const isSaved = savedIds.has(item.id);
      return `
        <article class="res-tile">
          <div class="block-head" style="margin-bottom:2px">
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
    }).join("");

    container.querySelectorAll("[data-bm-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = items.find((x) => x.id === btn.dataset.bmId);
        if (!found) return;
        const idx = st.bookmarks.findIndex((b) => b.id === found.id);
        if (idx >= 0) st.bookmarks.splice(idx, 1);
        else st.bookmarks.unshift(found);
        S.saveState();
        renderResourceTiles(container, items);
        if (global.ComebackApp) global.ComebackApp.showToast(idx >= 0 ? "Removed from Saved Vault." : "Bookmarked offline!");
      });
    });
  }

  /* ========================================================================
     8. LUXURY HTML5 CANVAS PNG SHARE STUDIO (1080x1350 HIGH-RES)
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
    const todayKey = S.getLogicalDateKey();
    const t = S.computeDayTelemetry(todayKey);
    const c = S.computeConsistencyMetrics();
    const r = S.getRankInfo();
    const hideNotes = Boolean(st.settings.hideNotesOnPng);

    // Background Gradient
    ctx.clearRect(0, 0, W, H);
    if (activePngTemplate !== "sticker") {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#050608");
      grad.addColorStop(0.55, "#0d121d");
      grad.addColorStop(1, "#06080f");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = "rgba(8, 11, 18, 0.92)";
      ctx.fillRect(40, 40, W - 80, H - 80);
    }

    // Outer Luxury Titanium Frame
    ctx.strokeStyle = "#00f5d4";
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Header
    ctx.fillStyle = "#00f5d4";
    ctx.font = "bold 28px monospace";
    ctx.fillText("COMEBACK OS v5.0 // GLOBAL TITANIUM", 96, 125);

    ctx.fillStyle = "#98a2b8";
    ctx.font = "24px monospace";
    ctx.fillText(`OPERATOR: ${String(st.settings.operatorName || "OPERATOR").toUpperCase()}  ·  ${todayKey}`, 96, 170);

    if (activePngTemplate === "receipt" || activePngTemplate === "sticker") {
      // Big Score Hero
      ctx.fillStyle = "#f5f7fc";
      ctx.font = "bold 168px monospace";
      ctx.fillText(`${t.scorePct}%`, 96, 370);

      ctx.fillStyle = "#00f5d4";
      ctx.font = "bold 32px monospace";
      ctx.fillText(`EXECUTION SCORE  ·  ${t.thermalState}`, 96, 425);

      // Telemetry Grid Rows
      const metrics = [
        ["ACTIVE STREAK", `${c.currentStreak} DAYS (BEST ${c.bestStreak}D)`],
        ["30D SYSTEM INTEGRITY", `${c.integrity30d}%`],
        ["SLOTS EXECUTED", `${t.completedCount} / ${t.totalSlots} (${t.earnedPts} PTS)`],
        ["DEEP FOCUS LOGGED", `${t.focusMins} MINUTES`],
        ["FOCUS / DISTRACTION", `${t.phoneMins > 0 ? (t.focusMins / t.phoneMins).toFixed(1) : t.focusMins}x FDR`],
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
        ctx.font = "24px monospace";
        ctx.fillText(k, 96, y);

        ctx.fillStyle = "#f5f7fc";
        ctx.font = "bold 28px monospace";
        ctx.fillText(v, 500, y);
        y += 88;
      });

      const dayRec = st.days[todayKey];
      const footerLine = (!hideNotes && dayRec?.note)
        ? `DEBRIEF: ${dayRec.note.slice(0, 56)}`
        : "VERIFIED OFFLINE TELEMETRY · ZERO EXCUSES";
      ctx.fillStyle = "#00f5d4";
      ctx.font = "22px monospace";
      ctx.fillText(footerLine, 96, H - 110);
    } else if (activePngTemplate === "heatmap") {
      ctx.fillStyle = "#f5f7fc";
      ctx.font = "bold 52px sans-serif";
      ctx.fillText("365-DAY CONSISTENCY MATRIX", 96, 265);

      const cols = 53;
      const rows = 7;
      const sz = 14;
      const gap = 3;
      for (let i = 364; i >= 0; i--) {
        const idx = 364 - i;
        const d = new Date(todayKey + "T12:00:00Z");
        d.setUTCDate(d.getUTCDate() - i);
        const sc = S.computeDayTelemetry(d.toISOString().slice(0, 10)).scorePct;
        const col = Math.floor(idx / rows);
        const row = idx % rows;
        ctx.fillStyle = sc >= 90 ? "#00f5d4" : sc >= 75 ? "rgba(0,245,212,0.72)" : sc >= 45 ? "rgba(0,245,212,0.42)" : sc > 0 ? "rgba(0,245,212,0.2)" : "rgba(255,255,255,0.08)";
        ctx.fillRect(96 + col * (sz + gap), 340 + row * (sz + gap), sz, sz);
      }

      ctx.fillStyle = "#f5f7fc";
      ctx.font = "bold 42px monospace";
      ctx.fillText(`STREAK: ${c.currentStreak}D   |   INTEGRITY: ${c.integrity30d}%   |   SHIELDS: ${c.cryoShields}/4`, 96, 560);
    } else if (activePngTemplate === "radar") {
      ctx.fillStyle = "#f5f7fc";
      ctx.font = "bold 52px sans-serif";
      ctx.fillText(`RANK: ${r.current.name.toUpperCase()} (LVL ${r.current.level})`, 96, 265);

      const axes = computeRadarAxes();
      const rcx = W / 2;
      const rcy = 680;
      const maxR = 290;

      [0.33, 0.66, 1].forEach((sc) => {
        ctx.beginPath();
        axes.forEach((_, i) => {
          const ang = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
          const px = rcx + maxR * sc * Math.cos(ang);
          const py = rcy + maxR * sc * Math.sin(ang);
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
    link.download = `comeback-os-${activePngTemplate}-${global.ComebackStorage.getLogicalDateKey()}.png`;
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
        await navigator.share({ title: "Comeback OS v5.0 Telemetry", files: [file] });
      } else {
        downloadPngCard();
      }
    }, "image/png");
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
      rateSm2Card(currentSm2CardId, Number(e.key));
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
    renderRadarSvg,
    renderSparklineSvg,
    renderCategoryAndTagTelemetry,
    renderSm2Arena,
    loadYouTubeTheatre,
    fetchLiveResources,
    renderPngCard,
    downloadPngCard,
    sharePngCard,
    handleSm2Keydown,
    renderAllPro
  };
})(window);
