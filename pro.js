/* ==========================================================================
   COMEBACK OS v4.5 — PRO TELEMETRY, COMMAND PALETTE, SM-2 & PNG STUDIO (PRO.JS)
   ========================================================================== */

let lastShareTemplate = "receipt";

/* ==========================================================================
   1. PURE-SVG TELEMETRY ENGINE (HEATMAP, RADAR, SPARKLINE, CORRELATIONS)
   ========================================================================== */
function renderTelemetry() {
  const keys = Object.keys(state.history).sort();
  const records = keys.map(k => state.history[k]);

  // 1. Slip-Recovery Rate (SRR)
  let totalSlips = 0;
  let recoveries = 0;
  records.forEach(rec => {
    const mode = rec.mode === "college" ? "college" : "holiday";
    const list = SCHEDULES[mode];
    const entries = rec.entries || {};
    for (let i = 0; i < list.length - 1; i++) {
      const curSt = entries[list[i].id];
      if (curSt === "Skipped" || curSt === "Tried & failed") {
        totalSlips++;
        // Find next non-frozen slot
        for (let j = i + 1; j < list.length; j++) {
          if (list[j].frozenBreak) continue;
          const nextSt = entries[list[j].id];
          if (nextSt === "On time" || nextSt === "Productive") recoveries++;
          break;
        }
      }
    }
  });
  const srrEl = document.getElementById("srrVal");
  const srrSub = document.getElementById("srrSub");
  if (srrEl) srrEl.textContent = totalSlips > 0 ? `${Math.round((recoveries / totalSlips) * 100)}%` : "100%";
  if (srrSub) srrSub.textContent = totalSlips > 0 ? `${recoveries}/${totalSlips} immediate bounces` : "Zero slips logged yet";

  // 2. 7-Day Consistency Velocity & Rolling Grade
  const last7 = records.slice(-7);
  const prev7 = records.slice(-14, -7);
  const avg = arr => arr.length ? arr.reduce((a, b) => a + (b.pct || 0), 0) / arr.length : 0;
  const avgLast7 = avg(last7);
  const avgPrev7 = avg(prev7);
  const velEl = document.getElementById("velVal");
  const velSub = document.getElementById("velSub");
  if (velEl) {
    if (prev7.length >= 2) {
      const delta = Number((avgLast7 - avgPrev7).toFixed(1));
      velEl.textContent = `${delta >= 0 ? "+" : ""}${delta}%`;
      velEl.className = `tel-kpi-val tnum ${delta >= 0 ? "c-em" : "c-red"}`;
      if (velSub) velSub.textContent = `${avgLast7.toFixed(0)}% vs ${avgPrev7.toFixed(0)}% prior`;
    } else {
      velEl.textContent = last7.length ? `${avgLast7.toFixed(0)}%` : "--%";
      if (velSub) velSub.textContent = "7-day rolling avg";
    }
  }

  const gradeEl = document.getElementById("gradeVal");
  const gradeSub = document.getElementById("gradeSub");
  if (gradeEl) {
    if (!last7.length) {
      gradeEl.textContent = "--";
      if (gradeSub) gradeSub.textContent = "Log days to unlock";
    } else {
      const g = avgLast7 >= 90 ? "S" : avgLast7 >= 80 ? "A" : avgLast7 >= 75 ? "B" : "C";
      gradeEl.textContent = g;
      gradeEl.className = `tel-kpi-val tnum ${g === "S" || g === "A" ? "c-em" : g === "B" ? "c-amb" : "c-red"}`;
      if (gradeSub) gradeSub.textContent = `Avg ${avgLast7.toFixed(1)}% (last ${last7.length}d)`;
    }
  }

  // 3. Focus-to-Score Correlation
  const highFocus = records.filter(r => (r.focusMins || 0) >= 120);
  const zeroFocus = records.filter(r => (r.focusMins || 0) === 0);
  const fdEl = document.getElementById("focusDeltaVal");
  const fdSub = document.getElementById("focusDeltaSub");
  if (fdEl) {
    if (highFocus.length >= 1 && zeroFocus.length >= 1) {
      const diff = Number((avg(highFocus) - avg(zeroFocus)).toFixed(1));
      fdEl.textContent = `${diff >= 0 ? "+" : ""}${diff}%`;
      if (fdSub) fdSub.textContent = `≥2h (${avg(highFocus).toFixed(0)}%) vs 0h (${avg(zeroFocus).toFixed(0)}%)`;
    } else {
      const totalHrs = (computeStatsSummary().focusMins / 60).toFixed(1);
      fdEl.textContent = `${totalHrs}h`;
      if (fdSub) fdSub.textContent = "Total Focus Studio logged";
    }
  }

  // 4. Weekly Review Preview
  const rulePrev = document.getElementById("weeklyRulePreview");
  if (rulePrev) {
    rulePrev.textContent = state.weeklyRule
      ? `Active Weekly Rule: "${state.weeklyRule}"`
      : "Run a 5-minute audit of your past 7 days and lock 1 non-negotiable rule for next week.";
  }

  renderHeatmapSVG();
  renderCategoryAnalytics(records);
  renderSparklineSVG(records);
  renderTagCorrelations(records);
}

function renderHeatmapSVG() {
  const wrap = document.getElementById("heatmapWrap");
  if (!wrap) return;
  const cols = 53;
  const cell = 11;
  const gap = 3;
  const step = cell + gap;
  const w = cols * step + 10;
  const h = 7 * step + 10;

  let rects = "";
  for (let i = 364; i >= 0; i--) {
    const idx = 364 - i;
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    const dateKey = getOffsetISTDate(-i);
    const rec = state.history[dateKey];
    let fill = "rgba(255,255,255,0.06)";
    if (rec) {
      if (rec.pct >= 90) fill = "#10b981";
      else if (rec.pct >= 75) fill = "#059669";
      else if (rec.pct >= 50) fill = "#f59e0b";
      else fill = "#f43f5e";
    }
    const x = col * step + 4;
    const y = row * step + 4;
    rects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}" style="cursor:pointer" onclick="inspectDate('${dateKey}')"><title>${dateKey}: ${rec ? rec.pct + "%" : "N/A"}</title></rect>`;
  }

  wrap.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="365-Day Consistency Heatmap">${rects}</svg>`;
}

function renderCategoryAnalytics(records) {
  const cats = ["Academics / DSA", "Career Skills", "Health & Routine", "Break"];
  const sums = { "Academics / DSA": 0, "Career Skills": 0, "Health & Routine": 0, "Break": 0 };
  const counts = { "Academics / DSA": 0, "Career Skills": 0, "Health & Routine": 0, "Break": 0 };

  records.forEach(rec => {
    const mode = rec.mode === "college" ? "college" : "holiday";
    const list = SCHEDULES[mode];
    const entries = rec.entries || {};
    list.forEach(s => {
      if (!sums.hasOwnProperty(s.c)) return;
      counts[s.c]++;
      if (s.frozenBreak) { sums[s.c] += 100; return; }
      const st = entries[s.id];
      if (st === "Productive" || st === "On time") sums[s.c] += 100;
      else if (st === "Late") sums[s.c] += 65;
      else if (st === "Partial") sums[s.c] += 50;
      else if (st === "Tried & failed") sums[s.c] += 25;
    });
  });

  const overall = records.length
    ? Math.round(records.reduce((a, b) => a + (b.pct || 0), 0) / records.length)
    : 0;

  const pctMap = {};
  cats.forEach(c => {
    pctMap[c] = counts[c] ? Math.round(sums[c] / counts[c]) : 0;
  });

  // Category Progress Bars
  const barWrap = document.getElementById("catBreakdown");
  if (barWrap) {
    barWrap.innerHTML = cats.map(c => `
      <div class="cat-bar-row">
        <div class="cat-bar-head"><span>${c}</span><span class="tnum">${pctMap[c]}%</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${pctMap[c]}%"></div></div>
      </div>
    `).join("");
  }

  // 5-Axis Performance Radar SVG
  const radarWrap = document.getElementById("radarWrap");
  if (!radarWrap) return;
  const axes = [
    { lbl: "Overall", v: overall },
    { lbl: "DSA/Acad", v: pctMap["Academics / DSA"] },
    { lbl: "Career", v: pctMap["Career Skills"] },
    { lbl: "Health", v: pctMap["Health & Routine"] },
    { lbl: "Breaks", v: pctMap["Break"] }
  ];

  const cx = 130, cy = 122, rMax = 82;
  const pt = (i, r) => {
    const ang = (-Math.PI / 2) + (i * 2 * Math.PI / 5);
    return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
  };

  let gridSvg = "";
  [0.25, 0.5, 0.75, 1].forEach(lvl => {
    const pts = axes.map((_, i) => pt(i, rMax * lvl).join(",")).join(" ");
    gridSvg += `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>`;
  });

  let spokes = "";
  let labels = "";
  axes.forEach((a, i) => {
    const [x, y] = pt(i, rMax);
    const [lx, ly] = pt(i, rMax + 20);
    spokes += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>`;
    labels += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#939bb0" font-size="10.5" font-weight="600" text-anchor="middle" dominant-baseline="middle">${a.lbl}</text>`;
  });

  const dataPts = axes.map((a, i) => pt(i, rMax * (Math.max(5, a.v) / 100)).join(",")).join(" ");
  radarWrap.innerHTML = `
    <svg width="260" height="244" viewBox="0 0 260 244" role="img" aria-label="5-Axis Performance Radar">
      ${gridSvg}
      ${spokes}
      <polygon points="${dataPts}" fill="rgba(99,102,241,0.28)" stroke="#22d3ee" stroke-width="2"/>
      ${labels}
    </svg>
  `;
}

function renderSparklineSVG(records) {
  const wrap = document.getElementById("sparkWrap");
  if (!wrap) return;
  const last14 = records.slice(-14);
  if (!last14.length) {
    wrap.innerHTML = `<div class="muted" style="padding:36px 0;">Submit your first day to unlock the 14-day momentum curve.</div>`;
    return;
  }

  const w = 310, h = 160, pad = 22;
  const plotW = w - pad * 2;
  const plotH = h - pad * 2;
  const yFor = pct => pad + plotH - (Math.min(105, Math.max(0, pct)) / 105) * plotH;
  const targetY = yFor(75);

  const coords = last14.map((r, i) => {
    const x = last14.length === 1 ? w / 2 : pad + (i / (last14.length - 1)) * plotW;
    return { x, y: yFor(r.pct || 0), pct: r.pct || 0, date: r.date };
  });

  const poly = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const dots = coords.map(c =>
    `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.6" fill="${c.pct >= 75 ? "#10b981" : "#f43f5e"}" style="cursor:pointer" onclick="inspectDate('${c.date}')"><title>${c.date}: ${c.pct}%</title></circle>`
  ).join("");

  wrap.innerHTML = `
    <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="14-Day Momentum Sparkline">
      <line x1="${pad}" y1="${targetY.toFixed(1)}" x2="${w - pad}" y2="${targetY.toFixed(1)}" stroke="#f59e0b" stroke-dasharray="4 4" stroke-width="1.2"/>
      <text x="${w - pad}" y="${(targetY - 5).toFixed(1)}" fill="#f59e0b" font-size="9.5" text-anchor="end">75% Target</text>
      <polyline points="${poly}" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}
    </svg>
  `;
}

function renderTagCorrelations(records) {
  const wrap = document.getElementById("tagCorrelations");
  if (!wrap) return;
  if (records.length < 3) {
    wrap.innerHTML = `<div class="muted">Log at least 3 days with nightly Lifestyle Tags to reveal personal score correlations.</div>`;
    return;
  }

  const rows = LIFESTYLE_TAGS.map(tag => {
    const withTag = records.filter(r => Array.isArray(r.tags) && r.tags.includes(tag));
    const withoutTag = records.filter(r => !Array.isArray(r.tags) || !r.tags.includes(tag));
    if (!withTag.length) {
      return `<div class="tag-corr-row"><span>${escapeHtml(tag)}</span><span class="muted tnum">Not tagged yet</span></div>`;
    }
    const avgW = withTag.reduce((a, b) => a + (b.pct || 0), 0) / withTag.length;
    const avgWo = withoutTag.length ? withoutTag.reduce((a, b) => a + (b.pct || 0), 0) / withoutTag.length : avgW;
    const delta = Number((avgW - avgWo).toFixed(1));
    const cls = delta > 0 ? "c-em" : delta < 0 ? "c-red" : "muted";
    return `
      <div class="tag-corr-row">
        <span>${escapeHtml(tag)} <span class="muted tnum">(${withTag.length}d)</span></span>
        <span class="tnum ${cls}">${delta >= 0 ? "+" : ""}${delta}% impact</span>
      </div>
    `;
  }).join("");

  wrap.innerHTML = rows;
}

/* ==========================================================================
   2. SUNDAY WEEKLY REVIEW RITUAL MODAL
   ========================================================================== */
function openWeeklyReview() {
  const keys = Object.keys(state.history).sort().slice(-7);
  const recs = keys.map(k => state.history[k]);
  const good = recs.filter(r => (r.pct || 0) >= 75).length;
  const avgPct = recs.length ? Math.round(recs.reduce((a, b) => a + (b.pct || 0), 0) / recs.length) : 0;
  const focusHrs = (recs.reduce((a, b) => a + (b.focusMins || 0), 0) / 60).toFixed(1);

  const wrap = document.getElementById("reviewStatsWrap");
  if (wrap) {
    wrap.innerHTML = `
      <div class="rev-stat"><strong class="c-em">${good}/${recs.length || 0}</strong><span class="muted">Good Days</span></div>
      <div class="rev-stat"><strong class="c-sky">${avgPct}%</strong><span class="muted">7-Day Avg</span></div>
      <div class="rev-stat"><strong class="c-vio">${focusHrs}h</strong><span class="muted">Deep Focus</span></div>
    `;
  }
  const inp = document.getElementById("weeklyRuleInput");
  if (inp) inp.value = state.weeklyRule || "";
  openModal("reviewModal");
}

function saveWeeklyRule() {
  const inp = document.getElementById("weeklyRuleInput");
  state.weeklyRule = (inp ? inp.value : "").trim();
  saveState();
  closeModal("reviewModal");
  renderTelemetry();
  showToast("Weekly rule locked in");
}

/* ==========================================================================
   3. OFFLINE SM-2 SPACED REPETITION REVISION QUEUE
   ========================================================================== */
function updateSm2Badge() {
  const today = getISTParts().date;
  const q = state.sm2Queue || [];
  const due = q.filter(c => c.dueDate <= today).length;
  const badge = document.getElementById("sm2DueBadge");
  const dueEl = document.getElementById("sm2DueCount");
  const totEl = document.getElementById("sm2TotalCount");
  if (badge) badge.textContent = due;
  if (dueEl) dueEl.textContent = due;
  if (totEl) totEl.textContent = q.length;
}

function addSm2CardDirect(title, cat = "DSA") {
  const clean = String(title || "").trim();
  if (!clean) return;
  state.sm2Queue.unshift({
    id: "sm2_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
    title: clean,
    cat,
    reps: 0,
    interval: 0,
    ef: 2.5,
    dueDate: getISTParts().date
  });
  saveState();
  updateSm2Badge();
}

function addSm2Card() {
  const tEl = document.getElementById("sm2TitleInput");
  const cEl = document.getElementById("sm2CatInput");
  const title = (tEl ? tEl.value : "").trim();
  const cat = cEl ? cEl.value : "DSA";
  if (!title) { showToast("Enter a DSA problem or Core CS topic"); return; }
  addSm2CardDirect(title, cat);
  if (tEl) tEl.value = "";
  renderSm2Queue();
  showToast("Added to SM-2 Revision Queue");
}

function reviewSm2Card(id, quality) {
  const card = state.sm2Queue.find(c => c.id === id);
  if (!card) return;
  const q = Number(quality);

  if (q < 3) {
    card.reps = 0;
    card.interval = 1;
  } else {
    if (card.reps === 0) card.interval = 1;
    else if (card.reps === 1) card.interval = 6;
    else card.interval = Math.round(card.interval * card.ef);
    card.reps += 1;
  }
  card.ef = Number(Math.max(1.3, card.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2));
  card.dueDate = getOffsetISTDate(card.interval);

  saveState();
  if (typeof playTap === "function") playTap();
  renderSm2Queue();
  showToast(`Scheduled next recall in ${card.interval} day(s)`);
}

function deleteSm2Card(id) {
  state.sm2Queue = state.sm2Queue.filter(c => c.id !== id);
  saveState();
  renderSm2Queue();
}

function renderSm2Queue() {
  updateSm2Badge();
  const today = getISTParts().date;
  const dueWrap = document.getElementById("sm2DueList");
  const allWrap = document.getElementById("sm2AllList");
  const q = state.sm2Queue || [];
  const dueCards = q.filter(c => c.dueDate <= today);
  const laterCards = q.filter(c => c.dueDate > today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  if (dueWrap) {
    if (!dueCards.length) {
      dueWrap.innerHTML = `<div class="muted">All caught up for today. Add solved DSA problems or Core CS concepts above.</div>`;
    } else {
      dueWrap.innerHTML = dueCards.map(c => `
        <div class="sm2-card">
          <div>
            <strong>${escapeHtml(c.title)}</strong>
            <div class="muted tnum">${escapeHtml(c.cat)} • Reps: ${c.reps} • EF: ${c.ef}</div>
          </div>
          <div class="btn-row">
            <button class="btn btn-xs btn-danger-soft" onclick="reviewSm2Card('${c.id}', 1)">Forgot (1d)</button>
            <button class="btn btn-xs btn-amb" onclick="reviewSm2Card('${c.id}', 3)">Hard</button>
            <button class="btn btn-xs btn-primary" onclick="reviewSm2Card('${c.id}', 4)">Good</button>
            <button class="btn btn-xs btn-accent" onclick="reviewSm2Card('${c.id}', 5)">Easy</button>
          </div>
        </div>
      `).join("");
    }
  }

  if (allWrap) {
    if (!laterCards.length) {
      allWrap.innerHTML = `<div class="muted">No upcoming scheduled reviews yet.</div>`;
    } else {
      allWrap.innerHTML = laterCards.map(c => `
        <div class="sm2-card">
          <div>
            <strong>${escapeHtml(c.title)}</strong>
            <div class="muted tnum">${escapeHtml(c.cat)} • Next Recall: <b>${c.dueDate}</b> (${c.interval}d interval)</div>
          </div>
          <button class="btn btn-xs btn-danger-soft" onclick="deleteSm2Card('${c.id}')">Remove</button>
        </div>
      `).join("");
    }
  }
}

/* ==========================================================================
   4. COLLECTIBLE 3D-STYLED FOCUS GEMS & MASTERY RANKS
   ========================================================================== */
function renderFocusGems() {
  const wrap = document.getElementById("gemShowcase");
  const rankEl = document.getElementById("currentRankPill");
  if (!wrap) return;
  const stats = computeStatsSummary();
  let unlockedCount = 0;

  wrap.innerHTML = FOCUS_GEMS.map(g => {
    const unlocked = g.check(stats);
    if (unlocked) unlockedCount++;
    return `
      <div class="gem-card ${unlocked ? "" : "locked"}">
        <svg width="46" height="46" viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <linearGradient id="grad_${g.id}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${g.c1}"/>
              <stop offset="100%" stop-color="${g.c2}"/>
            </linearGradient>
          </defs>
          <polygon points="32,4 56,22 46,58 18,58 8,22" fill="url(#grad_${g.id})" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
          <polygon points="32,4 44,24 32,58 20,24" fill="rgba(255,255,255,0.18)"/>
        </svg>
        <div class="gem-title">${g.title}</div>
        <div class="gem-req tnum">${unlocked ? "✓ Unlocked" : g.req}</div>
      </div>
    `;
  }).join("");

  const ranks = ["Initiate", "Apprentice", "Builder", "Executor", "Architect", "Apex Engineer", "Grandmaster"];
  if (rankEl) rankEl.textContent = ranks[Math.min(ranks.length - 1, unlockedCount)];
}

/* ==========================================================================
   5. GLOBAL COMMAND PALETTE (⌘K)
   ========================================================================== */
function getCommandCatalog() {
  return [
    { name: "Start 25m Focus Timer", cat: "Focus", run: () => { openFocusStudio(); setFocusMode("timer"); setFocusMinutes(25); } },
    { name: "Start 45m DSA Deep Work", cat: "Focus", run: () => { openFocusStudio(); setFocusMode("timer"); setFocusMinutes(45); } },
    { name: "Start Pomodoro (25/5)", cat: "Focus", run: () => { openFocusStudio(); setFocusMode("pomodoro"); } },
    { name: "Open 10-Second Urge Breaker", cat: "Discipline", run: () => openUrgeBreaker() },
    { name: "Switch to Holiday Mode", cat: "Mission", run: () => openMode("holiday") },
    { name: "Switch to College Mode", cat: "Mission", run: () => openMode("college") },
    { name: "Jump to Active IST Slot (NOW)", cat: "Mission", run: () => { switchTab("mission"); setTimeout(jumpToNowSlot, 80); } },
        { name: "Submit Today's Execution", cat: "Mission", run: () => openSubmitModal(false) },
    { name: "Open SM-2 Spaced Repetition Queue", cat: "Explore", run: () => { switchTab("explore"); switchExploreSub("sm2"); } },
    { name: "Open Sunday Weekly Review", cat: "Telemetry", run: () => { switchTab("telemetry"); openWeeklyReview(); } },
    { name: "Theme: Aurora Midnight", cat: "Theme", run: () => setTheme("aurora") },
    { name: "Theme: Cyber Teal", cat: "Theme", run: () => setTheme("cyber") },
    { name: "Theme: Crimson Focus", cat: "Theme", run: () => setTheme("crimson") },
    { name: "Theme: Obsidian OLED", cat: "Theme", run: () => setTheme("oled") },
    { name: "Export .ics Native Android Alarms", cat: "Vault", run: () => exportScheduleICS() },
    { name: "Download JSON Backup", cat: "Vault", run: () => downloadJsonBackup() }
  ];
}

function openCommandPalette() {
  openModal("cmdModal");
  const inp = document.getElementById("cmdInput");
  if (inp) { inp.value = ""; setTimeout(() => inp.focus(), 40); }
  renderCommandList();
}

function closeCommandPalette() {
  closeModal("cmdModal");
}

function renderCommandList() {
  const q = (document.getElementById("cmdInput")?.value || "").trim().toLowerCase();
  const list = document.getElementById("cmdList");
  if (!list) return;
  const cmds = getCommandCatalog().filter(c => !q || `${c.name} ${c.cat}`.toLowerCase().includes(q));
  list.innerHTML = cmds.map((c, idx) => `
    <button class="cmd-item" onclick="executeCommand(${idx})">
      <span>${escapeHtml(c.name)}</span>
      <span class="cmd-cat">${c.cat}</span>
    </button>
  `).join("") || `<div class="muted" style="padding:12px;">No matching command.</div>`;
  window._filteredCmds = cmds;
}

function executeCommand(idx) {
  const cmd = window._filteredCmds && window._filteredCmds[idx];
  closeCommandPalette();
  if (cmd && typeof cmd.run === "function") cmd.run();
}

/* ==========================================================================
   6. 3-TEMPLATE PRIVACY-SAFE SHAREABLE PNG STUDIO (<CANVAS>)
   ========================================================================== */
function generateShareCard(template = "receipt") {
  lastShareTemplate = template;
  const canvas = document.getElementById("shareCanvas");
  const dlBtn = document.getElementById("btnDownloadPng");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const stats = computeStatsSummary();
  const totals = getModeTotals(state.activeMode);
  const today = getISTParts().date;

  // Obsidian Background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#07080a");
  grad.addColorStop(1, "#0f1422");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Specular Border Frame
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header
  ctx.fillStyle = "#22d3ee";
  ctx.font = "700 26px monospace";
  ctx.fillText("COMEBACK OS v4.5", 76, 115);
  ctx.fillStyle = "#939bb0";
  ctx.font = "600 22px sans-serif";
  ctx.fillText(`B.Tech CSE Discipline Telemetry • ${today}`, 76, 154);

  if (template === "receipt") {
    ctx.fillStyle = "#f3f5f8";
    ctx.font = "800 96px monospace";
    ctx.fillText(`${totals.pct}%`, 76, 310);
    ctx.fillStyle = totals.pct >= 75 ? "#10b981" : "#f59e0b";
    ctx.font = "700 30px sans-serif";
    ctx.fillText(totals.pct >= 75 ? "TARGET CLEARED (≥75%)" : "IN PROGRESS", 76, 360);

    const rows = [
      ["ACTIVE MODE", state.activeMode === "college" ? "COLLEGE" : "HOLIDAY"],
      ["DAILY SCORE", `${totals.score} / ${totals.max} PTS`],
      ["CURRENT STREAK", `${stats.cur} DAYS`],
      ["BEST STREAK", `${stats.best} DAYS`],
      ["GOOD DAYS TOTAL", `${stats.good} DAYS`],
      ["FOCUS STUDIO", `${(stats.focusMins / 60).toFixed(1)} HRS`],
      ["URGES RESISTED", `${state.urgesResisted || 0} TODAY`]
    ];
    let y = 460;
    rows.forEach(([k, v]) => {
      ctx.fillStyle = "#939bb0";
      ctx.font = "600 24px monospace";
      ctx.fillText(k, 76, y);
      ctx.fillStyle = "#f3f5f8";
      ctx.textAlign = "right";
      ctx.fillText(v, W - 76, y);
      ctx.textAlign = "left";
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath(); ctx.moveTo(76, y + 20); ctx.lineTo(W - 76, y + 20); ctx.stroke();
      y += 74;
    });
  } else if (template === "heatmap") {
    ctx.fillStyle = "#f3f5f8";
    ctx.font = "800 56px sans-serif";
    ctx.fillText("365-Day Consistency", 76, 260);
    ctx.fillStyle = "#10b981";
    ctx.font = "700 32px monospace";
    ctx.fillText(`${stats.good} Good Days • ${stats.best} Best Streak`, 76, 315);

    const startX = 76, startY = 390, sz = 11, gap = 3;
    for (let i = 364; i >= 0; i--) {
      const idx = 364 - i;
      const c = Math.floor(idx / 7);
      const r = idx % 7;
      const dk = getOffsetISTDate(-i);
      const rec = state.history[dk];
      ctx.fillStyle = !rec ? "rgba(255,255,255,0.08)" : rec.pct >= 75 ? "#10b981" : "#f43f5e";
      ctx.fillRect(startX + c * (sz + gap), startY + r * (sz + gap), sz, sz);
    }
  } else {
    ctx.fillStyle = "#a78bfa";
    ctx.font = "700 28px monospace";
    ctx.fillText("MASTERY RANK CARD", 76, 250);
    ctx.fillStyle = "#f3f5f8";
    ctx.font = "800 72px sans-serif";
    ctx.fillText(document.getElementById("currentRankPill")?.textContent || "Initiate", 76, 345);
    ctx.fillStyle = "#22d3ee";
    ctx.font = "700 38px monospace";
    ctx.fillText(`Streak: ${stats.cur}d  |  Good: ${stats.good}d`, 76, 430);
    if (state.weeklyRule) {
      ctx.fillStyle = "#939bb0";
      ctx.font = "600 26px sans-serif";
      ctx.fillText(`Weekly Rule: ${state.weeklyRule.slice(0, 48)}`, 76, 520);
    }
  }

  // Footer
  ctx.fillStyle = "#646c82";
  ctx.font = "600 20px monospace";
  ctx.fillText("PRIVACY-SAFE TELEMETRY • NO PERSONAL NOTES INCLUDED", 76, H - 76);

  canvas.classList.remove("hidden");
  if (dlBtn) dlBtn.classList.remove("hidden");
  showToast("Shareable PNG generated");
}

function downloadShareCard() {
  const canvas = document.getElementById("shareCanvas");
  if (!canvas) return;
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `comeback_os_${lastShareTemplate}_${getISTParts().date}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast("PNG downloaded");
}
