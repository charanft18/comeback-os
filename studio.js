/* ==========================================================================
   COMEBACK OS v4.5 — ZEN FOCUS STUDIO, WEB AUDIO MASTERING & ALARMS (STUDIO.JS)
   ========================================================================== */

let audioCtx = null;
let masterCompressor = null;
let focusGainNode = null;
let alarmGainNode = null;

// Active Focus Audio State
let activeAudioTab = "binaural";
let activeAudioId = null;
let activeAudioNodes = [];
let activeSynthInterval = null;
let activeUserAudioEl = null;
let activeUserAudioUrl = null;
let cachedUserTracks = [];

// Active Alarm State
let activeAlarmInterval = null;
let activeAlarmAudioEl = null;
let activeAlarmAudioUrl = null;
let activeAlarmOscs = [];

// Focus Timer State
let focusMode = "timer"; // timer | pomodoro | stopwatch
let focusRunning = false;
let focusInterval = null;
let focusTotalSecs = 25 * 60;
let focusRemainingSecs = 25 * 60;
let focusElapsedSecs = 0;
let focusSessionAccumSecs = 0;
let focusPomoPhase = "work"; // work | break
let focusLaps = [];
let focusDistractions = 0;
let focusActiveSlotId = null;
let focusFullscreen = false;
let focusLandscape = false;

// Box Breathing State
let breathActive = false;
let breathInterval = null;
let breathStep = 0;

// PiP State
let pipCanvas = null;
let pipVideo = null;

/* ==========================================================================
   WEB AUDIO MASTERING BUS (250% DYNAMICSCOMPRESSORNODE)
   ========================================================================== */
function ensureAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();

    masterCompressor = audioCtx.createDynamicsCompressor();
    masterCompressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
    masterCompressor.knee.setValueAtTime(18, audioCtx.currentTime);
    masterCompressor.ratio.setValueAtTime(10, audioCtx.currentTime);
    masterCompressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
    masterCompressor.release.setValueAtTime(0.22, audioCtx.currentTime);

    focusGainNode = audioCtx.createGain();
    focusGainNode.gain.setValueAtTime((state.focusVol || 85) / 100, audioCtx.currentTime);

    alarmGainNode = audioCtx.createGain();
    alarmGainNode.gain.setValueAtTime((state.alarmVol || 100) / 100, audioCtx.currentTime);

    focusGainNode.connect(masterCompressor);
    alarmGainNode.connect(masterCompressor);
    masterCompressor.connect(audioCtx.destination);
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/* ==========================================================================
   TACTILE SFX & MILESTONE CHIMES
   ========================================================================== */
function playTap() {
  if (!state.sfx) return;
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.045);
    g.gain.setValueAtTime(0.06, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(g);
    g.connect(masterCompressor);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
  } catch (e) {}
}

function playMilestoneChime() {
  if (!state.sfx) return;
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    try {
      const t = ctx.currentTime + idx * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(masterCompressor);
      osc.start(t);
      osc.stop(t + 0.38);
    } catch (e) {}
  });
}

/* ==========================================================================
   ANDROID CHROME MEDIASESSION SILENT AUDIO BRIDGE
   ========================================================================== */
let silentWavUrl = null;
function getSilentWavUrl() {
  if (silentWavUrl) return silentWavUrl;
  // Minimal 0.5s silent PCM WAV header
  const bytes = new Uint8Array([
    82,73,70,70,36,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,
    68,172,0,0,136,88,1,0,2,0,16,0,100,97,116,97,0,0,0,0
  ]);
  silentWavUrl = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
  return silentWavUrl;
}

function syncMediaSessionBridge(title, isPlaying) {
  const bridge = document.getElementById("mediaBridgeAudio");
  if (bridge) {
    if (isPlaying) {
      if (!bridge.src) bridge.src = getSilentWavUrl();
      bridge.play().catch(() => {});
    } else {
      bridge.pause();
    }
  }
  window.ComebackBridge.setMediaSession(
    title || "Zen Focus Studio",
    "Comeback OS v4.5",
    isPlaying,
    {
      play: () => { if (!focusRunning) toggleFocusRun(); },
      pause: () => { if (focusRunning) toggleFocusRun(); },
      stop: () => { stopAllFocusAudio(); }
    }
  );
}

/* ==========================================================================
   ZEN FOCUS STUDIO (TIMER, POMODORO, STOPWATCH, PURITY, BREATHING, PIP, FS)
   ========================================================================== */
function formatMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function openFocusStudio(slotId = null) {
  if (typeof playTap === "function") playTap();
  focusActiveSlotId = slotId || focusActiveSlotId;
  const badge = document.getElementById("focusSlotBadge");
  const title = document.getElementById("focusSlotTitle");

  if (focusActiveSlotId) {
    const slot = SCHEDULES[state.activeMode].find(s => s.id === focusActiveSlotId);
    if (slot) {
      if (badge) badge.textContent = `${slot.t} IST • ${slot.c}`;
      if (title) title.textContent = slot.n;
    }
  } else {
    if (badge) badge.textContent = "Deep Work Session";
    if (title) title.textContent = "Zen Focus Studio";
  }

  renderAudioTracks();
  updateFocusDisplay();
  openModal("focusModal");
}

function closeFocusStudio() {
  if (focusFullscreen) toggleFocusFullscreen();
  closeModal("focusModal");
  updateMiniFocusPill();
}

function setFocusMode(mode) {
  focusMode = mode;
  stopFocusTick();
  focusLaps = [];
  if (mode === "timer") {
    focusTotalSecs = 25 * 60;
    focusRemainingSecs = focusTotalSecs;
  } else if (mode === "pomodoro") {
    focusPomoPhase = "work";
    focusTotalSecs = 25 * 60;
    focusRemainingSecs = focusTotalSecs;
  } else {
    focusElapsedSecs = 0;
  }

  document.querySelectorAll("[data-fmode]").forEach(b => {
    b.classList.toggle("active", b.dataset.fmode === mode);
  });
  document.getElementById("focusPresets")?.classList.toggle("hidden", mode !== "timer");
  document.getElementById("btnFocusLap")?.classList.toggle("hidden", mode !== "stopwatch");
  document.getElementById("lapsList")?.classList.toggle("hidden", mode !== "stopwatch");
  renderLaps();
  updateFocusDisplay();
}

function setFocusMinutes(mins) {
  stopFocusTick();
  focusTotalSecs = mins * 60;
  focusRemainingSecs = focusTotalSecs;
  updateFocusDisplay();
  if (typeof playTap === "function") playTap();
}

function toggleFocusRun() {
  ensureAudioCtx();
  if (focusRunning) {
    stopFocusTick();
  } else {
    focusRunning = true;
    const btn = document.getElementById("btnFocusStart");
    if (btn) btn.textContent = "Pause";
    syncMediaSessionBridge(document.getElementById("focusSlotTitle")?.textContent, true);
    focusInterval = setInterval(tickFocus, 1000);
  }
  updateFocusDisplay();
  updateMiniFocusPill();
}

function stopFocusTick() {
  focusRunning = false;
  clearInterval(focusInterval);
  focusInterval = null;
  const btn = document.getElementById("btnFocusStart");
  if (btn) btn.textContent = "Start Focus";
  if (!activeAudioId) syncMediaSessionBridge("Zen Focus Studio", false);
}

function tickFocus() {
  focusSessionAccumSecs++;
  if (focusSessionAccumSecs >= 60) {
    focusSessionAccumSecs = 0;
    state.focusMinsToday = (state.focusMinsToday || 0) + 1;
    saveState();
  }

  if (focusMode === "stopwatch") {
    focusElapsedSecs++;
  } else {
    focusRemainingSecs--;
    if (focusRemainingSecs <= 0) {
      playMilestoneChime();
      window.ComebackBridge.haptic([120, 60, 120]);
      if (focusMode === "pomodoro") {
        focusPomoPhase = focusPomoPhase === "work" ? "break" : "work";
        focusTotalSecs = focusPomoPhase === "work" ? 25 * 60 : 5 * 60;
        focusRemainingSecs = focusTotalSecs;
        showToast(focusPomoPhase === "work" ? "Break over — Back to Deep Work!" : "Pomodoro complete! 5-min break.");
      } else {
        stopFocusTick();
        focusRemainingSecs = 0;
        showToast("Focus session complete!");
        if (focusActiveSlotId && typeof openPowModal === "function") {
          setTimeout(() => openPowModal(focusActiveSlotId), 600);
        }
      }
    }
  }
  updateFocusDisplay();
  updateMiniFocusPill();
  drawPiPFrame();
}

function resetFocusTimer() {
  stopFocusTick();
  focusDistractions = 0;
  focusLaps = [];
  if (focusMode === "stopwatch") {
    focusElapsedSecs = 0;
  } else if (focusMode === "pomodoro") {
    focusPomoPhase = "work";
    focusTotalSecs = 25 * 60;
    focusRemainingSecs = focusTotalSecs;
  } else {
    focusRemainingSecs = focusTotalSecs;
  }
  renderLaps();
  updatePurityUI();
  updateFocusDisplay();
  updateMiniFocusPill();
}

function recordStopwatchLap() {
  if (focusMode !== "stopwatch") return;
  focusLaps.unshift({ num: focusLaps.length + 1, time: formatMMSS(focusElapsedSecs) });
  renderLaps();
  playTap();
}

function renderLaps() {
  const wrap = document.getElementById("lapsList");
  if (!wrap) return;
  wrap.innerHTML = focusLaps.map(l =>
    `<div class="lap-item tnum"><span>Lap ${l.num}</span><b>${l.time}</b></div>`
  ).join("");
}

function updateFocusDisplay() {
  const disp = document.getElementById("focusDisplay");
  const phase = document.getElementById("focusPhaseLbl");
  const ring = document.getElementById("focusRingProg");
  const txt = focusMode === "stopwatch" ? formatMMSS(focusElapsedSecs) : formatMMSS(focusRemainingSecs);
  if (disp) disp.textContent = txt;

  if (phase) {
    if (!focusRunning) {
      phase.textContent = focusMode === "stopwatch" ? "Stopwatch Ready" : "Ready to Lock In";
    } else if (focusMode === "pomodoro") {
      phase.textContent = focusPomoPhase === "work" ? "Pomodoro • Deep Work" : "Pomodoro • 5m Break";
    } else if (focusMode === "stopwatch") {
      phase.textContent = "Elapsed Focus Time";
    } else {
      phase.textContent = "Deep Work Active";
    }
  }

  if (ring) {
    const circ = 552.92;
    let ratio = 1;
    if (focusMode !== "stopwatch" && focusTotalSecs > 0) {
      ratio = focusRemainingSecs / focusTotalSecs;
    } else if (focusMode === "stopwatch") {
      ratio = (focusElapsedSecs % 60) / 60;
    }
    ring.style.strokeDashoffset = (circ * (1 - Math.max(0, Math.min(1, ratio)))).toFixed(2);
  }
}

function updateMiniFocusPill() {
  const pill = document.getElementById("miniFocusPill");
  const timeEl = document.getElementById("miniFocusTime");
  const slotEl = document.getElementById("miniFocusSlot");
  if (!pill) return;
  const modalHidden = document.getElementById("focusModal")?.classList.contains("hidden");
  const show = modalHidden && (focusRunning || !!activeAudioId);
  pill.classList.toggle("hidden", !show);
  if (timeEl) timeEl.textContent = focusMode === "stopwatch" ? formatMMSS(focusElapsedSecs) : formatMMSS(focusRemainingSecs);
  if (slotEl) slotEl.textContent = document.getElementById("focusSlotTitle")?.textContent || "Focus";
}

function logFocusDistraction(manual = false) {
  focusDistractions++;
  updatePurityUI();
  if (manual) {
    playTap();
    showToast("Distraction logged — Refocus now");
  }
}

function updatePurityUI() {
  const purity = Math.max(0, 100 - focusDistractions * 10);
  const pEl = document.getElementById("focusPurityVal");
  const dEl = document.getElementById("focusDistractions");
  if (pEl) {
    pEl.textContent = purity + "%";
    pEl.className = purity >= 80 ? "c-em" : purity >= 50 ? "c-amb" : "c-red";
  }
  if (dEl) dEl.textContent = focusDistractions;
}

// Auto-detect tab switches while Focus Timer is actively running
document.addEventListener("visibilitychange", () => {
  if (document.hidden && focusRunning && focusMode !== "stopwatch") {
    logFocusDistraction(false);
  }
});

/* Box Breathing 16s Pacer */
function toggleBoxBreathing() {
  const box = document.getElementById("breathBox");
  const txt = document.getElementById("breathText");
  breathActive = !breathActive;
  if (box) box.classList.toggle("hidden", !breathActive);
  clearInterval(breathInterval);
  if (breathActive) {
    const phases = ["Inhale — 4s", "Hold — 4s", "Exhale — 4s", "Hold — 4s"];
    breathStep = 0;
    if (txt) txt.textContent = phases[0];
    breathInterval = setInterval(() => {
      breathStep = (breathStep + 1) % 4;
      if (txt) txt.textContent = phases[breathStep];
    }, 4000);
  }
}

/* Edge-to-Edge Fullscreen (9:16 Portrait & 16:9 Landscape Rotate) */
function toggleFocusFullscreen() {
  const shell = document.getElementById("focusShell");
  const rotBtn = document.getElementById("btnFocusRotate");
  if (!shell) return;
  focusFullscreen = !focusFullscreen;
  shell.classList.toggle("is-fullscreen", focusFullscreen);
  if (rotBtn) rotBtn.classList.toggle("hidden", !focusFullscreen);

  if (focusFullscreen) {
    try {
      if (shell.requestFullscreen) shell.requestFullscreen().catch(() => {});
    } catch (e) {}
  } else {
    focusLandscape = false;
    shell.classList.remove("force-landscape");
    window.ComebackBridge.unlockOrientation();
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (e) {}
  }
}

function toggleFocusLandscape() {
  const shell = document.getElementById("focusShell");
  if (!shell) return;
  focusLandscape = !focusLandscape;
  shell.classList.toggle("force-landscape", focusLandscape);
  if (focusLandscape) {
    window.ComebackBridge.lockOrientation("landscape");
  } else {
    window.ComebackBridge.lockOrientation("portrait");
  }
}

/* Picture-in-Picture Floating Canvas Timer */
function drawPiPFrame() {
  if (!pipCanvas) return;
  const ctx = pipCanvas.getContext("2d");
  ctx.fillStyle = "#07080a";
  ctx.fillRect(0, 0, pipCanvas.width, pipCanvas.height);
  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, pipCanvas.width - 12, pipCanvas.height - 12);

  ctx.fillStyle = "#939bb0";
  ctx.font = "600 16px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(document.getElementById("focusSlotTitle")?.textContent || "Comeback OS", pipCanvas.width / 2, 46);

  ctx.fillStyle = "#f3f5f8";
  ctx.font = "700 54px monospace";
  const txt = focusMode === "stopwatch" ? formatMMSS(focusElapsedSecs) : formatMMSS(focusRemainingSecs);
  ctx.fillText(txt, pipCanvas.width / 2, 118);
}

async function toggleFocusPiP() {
  try {
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
      return;
    }
    if (!document.pictureInPictureEnabled) {
      showToast("PiP unsupported — Mini Focus Pill active when minimized");
      return;
    }
    if (!pipCanvas) {
      pipCanvas = document.createElement("canvas");
      pipCanvas.width = 320;
      pipCanvas.height = 170;
    }
    drawPiPFrame();
    if (!pipVideo) {
      pipVideo = document.createElement("video");
      pipVideo.muted = true;
      pipVideo.playsInline = true;
      pipVideo.srcObject = pipCanvas.captureStream(2);
    }
    await pipVideo.play();
    await pipVideo.requestPictureInPicture();
  } catch (e) {
    showToast("PiP unavailable here — use Fullscreen or Mini Pill");
  }
}

/* ==========================================================================
   WEB AUDIO STUDIO (12 BINAURAL, 24 SYNTH, 5 NOISE, MY MUSIC)
   ========================================================================== */
function initAudioStudioUI() {
  const fVol = document.getElementById("focusVolRange");
  const fLbl = document.getElementById("focusVolVal");
  if (fVol) fVol.value = state.focusVol || 85;
  if (fLbl) fLbl.textContent = (state.focusVol || 85) + "%";

  const aVol = document.getElementById("alarmVolRange");
  const aLbl = document.getElementById("alarmVolVal");
  if (aVol) aVol.value = state.alarmVol || 100;
  if (aLbl) aLbl.textContent = (state.alarmVol || 100) + "%";

  refreshMyMusicUI();
  renderAudioTracks();
}

function setFocusVol(val) {
  const num = Number(val) || 85;
  state.focusVol = num;
  const lbl = document.getElementById("focusVolVal");
  if (lbl) lbl.textContent = num + "%";
  if (focusGainNode && audioCtx) {
    focusGainNode.gain.setTargetAtTime(num / 100, audioCtx.currentTime, 0.04);
  }
  if (activeUserAudioEl) {
    activeUserAudioEl.volume = Math.min(1, num / 100);
  }
  saveState();
}

function switchAudioTab(tab) {
  activeAudioTab = tab;
  document.querySelectorAll("[data-atab]").forEach(b => {
    b.classList.toggle("active", b.dataset.atab === tab);
  });
  renderAudioTracks();
}

function renderAudioTracks() {
  const grid = document.getElementById("audioTrackGrid");
  if (!grid) return;

  if (activeAudioTab === "binaural") {
    grid.innerHTML = BINAURAL.map(b => `
      <button class="audio-track-btn ${activeAudioId === b.id ? "playing" : ""}" onclick="playBinaural('${b.id}')">
        <strong>${b.n}</strong><span>${b.d}</span>
      </button>
    `).join("");
  } else if (activeAudioTab === "music") {
    grid.innerHTML = MUSIC_TRACKS.map(m => `
      <button class="audio-track-btn ${activeAudioId === m.id ? "playing" : ""}" onclick="playSynthTrack('${m.id}')">
        <strong>${m.n}</strong><span>${m.cat} • ${m.bpm} BPM</span>
      </button>
    `).join("");
  } else if (activeAudioTab === "noise") {
    grid.innerHTML = NOISE_TRACKS.map(n => `
      <button class="audio-track-btn ${activeAudioId === n.id ? "playing" : ""}" onclick="playNoiseTrack('${n.id}')">
        <strong>${n.n}</strong><span>${n.d}</span>
      </button>
    `).join("");
  } else if (activeAudioTab === "mymusic") {
    if (!cachedUserTracks.length) {
      grid.innerHTML = `<div class="muted" style="grid-column:1/-1;">No uploaded tracks yet. Upload .mp3/.wav files in Vault → My Music.</div>`;
    } else {
      grid.innerHTML = cachedUserTracks.map(u => `
        <button class="audio-track-btn ${activeAudioId === u.id ? "playing" : ""}" onclick="playUserTrack('${u.id}')">
          <strong>${escapeHtml(u.name)}</strong><span>My Music Vault</span>
        </button>
      `).join("");
    }
  }
}

function stopAllFocusAudio() {
  activeAudioNodes.forEach(n => {
    try { if (n.stop) n.stop(); } catch (e) {}
    try { if (n.disconnect) n.disconnect(); } catch (e) {}
  });
  activeAudioNodes = [];
  clearInterval(activeSynthInterval);
  activeSynthInterval = null;
  if (activeUserAudioEl) {
    activeUserAudioEl.pause();
    activeUserAudioEl = null;
  }
  if (activeUserAudioUrl) {
    URL.revokeObjectURL(activeUserAudioUrl);
    activeUserAudioUrl = null;
  }
  activeAudioId = null;
  const lbl = document.getElementById("audioNowLbl");
  if (lbl) lbl.textContent = "Audio Idle";
  if (!focusRunning) syncMediaSessionBridge("Zen Focus Studio", false);
  renderAudioTracks();
    updateMiniFocusPill();
}

function playBinaural(id) {
  if (activeAudioId === id) { stopAllFocusAudio(); return; }
  stopAllFocusAudio();
  const track = BINAURAL.find(b => b.id === id);
  const ctx = ensureAudioCtx();
  if (!track || !ctx) return;

  const oscL = ctx.createOscillator();
  const oscR = ctx.createOscillator();
  const panL = ctx.createStereoPanner();
  const panR = ctx.createStereoPanner();
  const g = ctx.createGain();

  oscL.type = "sine";
  oscR.type = "sine";
  oscL.frequency.setValueAtTime(track.base, ctx.currentTime);
  oscR.frequency.setValueAtTime(track.base + track.f, ctx.currentTime);
  panL.pan.setValueAtTime(-1, ctx.currentTime);
  panR.pan.setValueAtTime(1, ctx.currentTime);
  g.gain.setValueAtTime(0.18, ctx.currentTime);

  oscL.connect(panL); panL.connect(g);
  oscR.connect(panR); panR.connect(g);
  g.connect(focusGainNode);
  oscL.start(); oscR.start();

  activeAudioNodes = [oscL, oscR, panL, panR, g];
  activeAudioId = id;
  document.getElementById("audioNowLbl").textContent = `Playing: ${track.n} (${track.d})`;
  syncMediaSessionBridge(track.n, true);
  renderAudioTracks();
}

function playSynthTrack(id) {
  if (activeAudioId === id) { stopAllFocusAudio(); return; }
  stopAllFocusAudio();
  const track = MUSIC_TRACKS.find(m => m.id === id);
  const ctx = ensureAudioCtx();
  if (!track || !ctx) return;

  let step = 0;
  const stepMs = Math.round((60000 / track.bpm) * 0.5);
  const playNote = () => {
    const freq = track.notes[step % track.notes.length];
    step++;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = track.wave || "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(track.lofi ? 950 : 1800, ctx.currentTime);
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + stepMs / 1000 * 1.4);
    osc.connect(filt); filt.connect(g); g.connect(focusGainNode);
    osc.start();
    osc.stop(ctx.currentTime + stepMs / 1000 * 1.5);
  };
  playNote();
  activeSynthInterval = setInterval(playNote, stepMs);
  activeAudioId = id;
  document.getElementById("audioNowLbl").textContent = `Playing: ${track.n} (${track.cat})`;
  syncMediaSessionBridge(track.n, true);
  renderAudioTracks();
}

function playNoiseTrack(id) {
  if (activeAudioId === id) { stopAllFocusAudio(); return; }
  stopAllFocusAudio();
  const track = NOISE_TRACKS.find(n => n.id === id);
  const ctx = ensureAudioCtx();
  if (!track || !ctx) return;

  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const out = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    if (track.type === "brown" || track.type === "wind") {
      out[i] = (last + 0.02 * white) / 1.02;
      last = out[i];
      out[i] *= 3.2;
    } else if (track.type === "pink" || track.type === "rain") {
      out[i] = (last + 0.08 * white) / 1.08;
      last = out[i];
      out[i] *= 1.8;
    } else {
      out[i] = white * 0.45;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.setValueAtTime(track.type === "rain" ? 1200 : track.type === "wind" ? 550 : 2800, ctx.currentTime);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.24, ctx.currentTime);

  src.connect(filt); filt.connect(g); g.connect(focusGainNode);
  src.start();
  activeAudioNodes = [src, filt, g];
  activeAudioId = id;
  document.getElementById("audioNowLbl").textContent = `Playing: ${track.n}`;
  syncMediaSessionBridge(track.n, true);
  renderAudioTracks();
}

async function playUserTrack(id) {
  if (activeAudioId === id) { stopAllFocusAudio(); return; }
  stopAllFocusAudio();
  const rec = await idbGetAudio(id);
  if (!rec || !rec.blob) { showToast("Audio file not found"); return; }

  activeUserAudioUrl = URL.createObjectURL(rec.blob);
  activeUserAudioEl = new Audio(activeUserAudioUrl);
  activeUserAudioEl.loop = true;
  activeUserAudioEl.volume = Math.min(1, (state.focusVol || 85) / 100);
  activeUserAudioEl.play().catch(() => {});

  activeAudioId = id;
  document.getElementById("audioNowLbl").textContent = `Playing: ${rec.name}`;
  syncMediaSessionBridge(rec.name, true);
  renderAudioTracks();
}

/* ==========================================================================
   MY MUSIC VAULT (INDEXEDDB UPLOAD & ALARM DROPDOWN SYNC)
   ========================================================================== */
async function handleMusicUpload(evt) {
  const files = Array.from(evt.target.files || []);
  if (!files.length) return;
  let added = 0;
  for (const f of files) {
    try {
      await idbSaveAudio(f);
      added++;
    } catch (err) {
      showToast(err.message || "Audio upload failed");
    }
  }
  evt.target.value = "";
  await refreshMyMusicUI();
  updateStorageQuotaUI();
  if (added) showToast(`Saved ${added} track(s) permanently to IndexedDB`);
}

async function refreshMyMusicUI() {
  cachedUserTracks = await idbGetAllAudio();
  const list = document.getElementById("myMusicList");
  if (list) {
    if (!cachedUserTracks.length) {
      list.innerHTML = `<div class="muted">No custom audio uploaded yet.</div>`;
    } else {
      list.innerHTML = cachedUserTracks.map(u => `
        <div class="music-item">
          <div><strong>${escapeHtml(u.name)}</strong> <span class="muted tnum">(${(u.size / (1024 * 1024)).toFixed(1)} MB)</span></div>
          <div class="btn-row">
            <button class="btn btn-xs" onclick="playUserTrack('${u.id}')">Play</button>
            <button class="btn btn-xs btn-danger-soft" onclick="deleteUserTrack('${u.id}')">Delete</button>
          </div>
        </div>
      `).join("");
    }
  }

  // Sync Alarm Ringtone Selector (20 Classical Motifs + My Music)
  const sel = document.getElementById("alarmSoundSel");
  if (sel) {
    const motifOpts = ALARM_MOTIFS.map(a =>
      `<option value="${a.id}" ${state.alarmSound === a.id ? "selected" : ""}>${escapeHtml(a.n)}</option>`
    ).join("");
    const userOpts = cachedUserTracks.map(u =>
      `<option value="${u.id}" ${state.alarmSound === u.id ? "selected" : ""}>★ My Music: ${escapeHtml(u.name)}</option>`
    ).join("");
    sel.innerHTML = `<optgroup label="20 Classical Alarm Motifs">${motifOpts}</optgroup>` +
      (userOpts ? `<optgroup label="My Music Vault">${userOpts}</optgroup>` : "");
  }
  if (activeAudioTab === "mymusic") renderAudioTracks();
}

async function deleteUserTrack(id) {
  if (activeAudioId === id) stopAllFocusAudio();
  await idbDeleteAudio(id);
  if (state.alarmSound === id) {
    state.alarmSound = "a01";
    saveState();
  }
  await refreshMyMusicUI();
  updateStorageQuotaUI();
  showToast("Track deleted");
}

/* ==========================================================================
   MASTER ALARM ENGINE (EXACT IST START/END + 250% BOOST + .ICS EXPORT)
   ========================================================================== */
function setAlarmSound(val) {
  state.alarmSound = val;
  saveState();
}

function setAlarmVol(val) {
  const num = Number(val) || 100;
  state.alarmVol = num;
  const lbl = document.getElementById("alarmVolVal");
  if (lbl) lbl.textContent = num + "%";
  if (alarmGainNode && audioCtx) {
    alarmGainNode.gain.setTargetAtTime(num / 100, audioCtx.currentTime, 0.04);
  }
  saveState();
}

async function playAlarmMotif(soundId) {
  stopAlarmSound();
  const ctx = ensureAudioCtx();
  if (!ctx) return;

  if (String(soundId).startsWith("u_")) {
    const rec = await idbGetAudio(soundId);
    if (rec && rec.blob) {
      activeAlarmAudioUrl = URL.createObjectURL(rec.blob);
      activeAlarmAudioEl = new Audio(activeAlarmAudioUrl);
      activeAlarmAudioEl.loop = true;
      activeAlarmAudioEl.volume = 1;
      activeAlarmAudioEl.play().catch(() => {});
      return;
    }
  }

  const motif = ALARM_MOTIFS.find(m => m.id === soundId) || ALARM_MOTIFS[0];
  let idx = 0;
  const playStep = () => {
    const freq = motif.notes[idx % motif.notes.length];
    idx++;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + motif.tempo / 1000 * 1.1);
    osc.connect(g);
    g.connect(alarmGainNode);
    osc.start();
    osc.stop(ctx.currentTime + motif.tempo / 1000 * 1.15);
    activeAlarmOscs.push(osc);
  };
  playStep();
  activeAlarmInterval = setInterval(playStep, motif.tempo);
}

function testAlarmSound() {
  playAlarmMotif(state.alarmSound || "a01");
  showToast("Playing alarm ringtone...");
}

function stopAlarmSound() {
  clearInterval(activeAlarmInterval);
  activeAlarmInterval = null;
  activeAlarmOscs.forEach(o => { try { o.stop(); } catch (e) {} });
  activeAlarmOscs = [];
  if (activeAlarmAudioEl) {
    activeAlarmAudioEl.pause();
    activeAlarmAudioEl = null;
  }
  if (activeAlarmAudioUrl) {
    URL.revokeObjectURL(activeAlarmAudioUrl);
    activeAlarmAudioUrl = null;
  }
}

function dismissActiveAlarm() {
  stopAlarmSound();
  closeModal("alarmRingModal");
}

function checkScheduledAlarms(ist) {
  if (!state.alarmsOn) return;
  const nowM = ist.h * 60 + ist.min;
  const mode = state.activeMode;
  const list = SCHEDULES[mode];

  for (const slot of list) {
    if (state.slotBells[mode][slot.id] === false) continue;

    // Exact Start Trigger
    const startKey = `${ist.date}_${mode}_${slot.id}_start`;
    if (nowM === slot.s && !state.firedAlarms[startKey]) {
      state.firedAlarms[startKey] = true;
      saveState();
      triggerSessionAlarm(slot, "Session Starting");
      return;
    }

    // Exact End Trigger (for non-single range slots)
    if (!slot.single) {
      const endKey = `${ist.date}_${mode}_${slot.id}_end`;
      if (nowM === slot.e && !state.firedAlarms[endKey]) {
        state.firedAlarms[endKey] = true;
        saveState();
        triggerSessionAlarm(slot, "Session Ending");
        return;
      }
    }
  }
}

function triggerSessionAlarm(slot, label) {
  const typeEl = document.getElementById("alarmRingType");
  const slotEl = document.getElementById("alarmRingSlot");
  const timeEl = document.getElementById("alarmRingTime");
  if (typeEl) typeEl.textContent = label;
  if (slotEl) slotEl.textContent = slot.n;
  if (timeEl) timeEl.textContent = `${slot.t} IST`;
  openModal("alarmRingModal");
  playAlarmMotif(state.alarmSound || "a01");
  window.ComebackBridge.haptic([200, 100, 200, 100, 200]);
}

function exportScheduleICS() {
  const mode = state.activeMode;
  const list = SCHEDULES[mode];
  const ist = getISTParts();
  const ymd = `${ist.y}${String(ist.m).padStart(2, "0")}${String(ist.day).padStart(2, "0")}`;

  const fmtIcsTime = (mins) => {
    const h = String(Math.floor(mins / 60)).padStart(2, "0");
    const m = String(mins % 60).padStart(2, "0");
    return `${ymd}T${h}${m}00`;
  };

  let lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Comeback OS v4.5//Hostel Discipline//EN",
    "CALSCALE:GREGORIAN"
  ];

  list.forEach(s => {
    const dtStart = fmtIcsTime(s.s);
    const dtEnd = fmtIcsTime(s.single ? s.s + 5 : s.e);
    lines.push(
      "BEGIN:VEVENT",
      `UID:comeback-${ymd}-${mode}-${s.id}@comeback.os`,
      `DTSTART;TZID=Asia/Kolkata:${dtStart}`,
      `DTEND;TZID=Asia/Kolkata:${dtEnd}`,
      `SUMMARY:Comeback OS — ${s.n}`,
      `DESCRIPTION:${s.c} (${s.t} IST)`,
      "BEGIN:VALARM",
      "TRIGGER:PT0M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${s.n} starting now`,
      "END:VALARM",
      "END:VEVENT"
    );
  });

  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `comeback_${mode}_alarms_${ist.date}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast("Exported .ics native Android calendar alarms");
}
