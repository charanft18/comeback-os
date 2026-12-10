/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — studio.js
   Zen Focus Studio 3.0, Procedural 3-Layer Web Audio DSP Mixer (Clean Node
   Teardown), 24 Classical/Cinematic Alarm Synthesizer with Anti-Clip
   Compressor + 250% Boost, 5 Timer Engines, True Canvas Picture-in-Picture,
   Wake Lock, Box/4-7-8 Breathing Pacer, 10s Urge Breaker & Distraction Park
   ========================================================================== */
(function (global) {
  "use strict";

  let audioCtx = null;
  let masterCompressor = null;
  let masterOutGain = null;

  // Layer 1: Binaural Brainwave Entrainment Nodes
  let binauralNodes = null;
  // Layer 2: Procedural Acoustic Noise Nodes
  let noiseNodes = null;
  // Layer 3: IndexedDB Vault Audio Element
  let vaultAudioEl = null;
  let vaultObjectUrl = null;
  // Alarm Sequencer Handle
  let alarmInterval = null;
  let activeAlarmOscs = [];

  // Timer State (Monotonic performance.now() drift-corrected)
  const timerState = {
    engine: "countdown", // countdown | pomodoro | flowtime | exam | breathing
    running: false,
    paused: false,
    targetSeconds: 25 * 60,
    elapsedSeconds: 0,
    lastTickPerf: 0,
    rafId: null,
    pomoPhase: "WORK", // WORK | SHORT_BREAK | LONG_BREAK
    pomoRound: 1,
    breathPattern: "box", // box (4-4-4-4) | 478 (4-7-8)
    breathCycle: 1,
    distractions: 0,
    purity: 100,
    splits: [],
    boundSlotId: ""
  };

  let wakeLockSentinel = null;
  let pipActive = false;
  let urgeTimerId = null;

  /* ========================================================================
     WEB AUDIO DSP CONTEXT & CLEAN GRAPH TEARDOWN
     ======================================================================== */
  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = global.AudioContext || global.webkitAudioContext;
      audioCtx = new AudioContextClass();
      masterCompressor = audioCtx.createDynamicsCompressor();
      masterCompressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
      masterCompressor.knee.setValueAtTime(18, audioCtx.currentTime);
      masterCompressor.ratio.setValueAtTime(8, audioCtx.currentTime);
      masterCompressor.attack.setValueAtTime(0.004, audioCtx.currentTime);
      masterCompressor.release.setValueAtTime(0.18, audioCtx.currentTime);

      masterOutGain = audioCtx.createGain();
      masterOutGain.gain.setValueAtTime(0.9, audioCtx.currentTime);

      masterCompressor.connect(masterOutGain);
      masterOutGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function safeTeardownBinaural() {
    if (!binauralNodes || !audioCtx) return;
    const { oscL, oscR, merger, gainNode } = binauralNodes;
    const now = audioCtx.currentTime;
    try {
      gainNode.gain.cancelScheduledValues(now);
      gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), now);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    } catch (_) {}

    setTimeout(() => {
      try { oscL.stop(); oscL.disconnect(); } catch (_) {}
      try { oscR.stop(); oscR.disconnect(); } catch (_) {}
      try { merger.disconnect(); } catch (_) {}
      try { gainNode.disconnect(); } catch (_) {}
    }, 95);
    binauralNodes = null;
  }

  function setBinauralLayer(mode, volPct) {
    safeTeardownBinaural();
    const vol = Math.max(0, Math.min(1, Number(volPct || 0) / 100));
    if (!mode || mode === "none" || vol <= 0.001) return;

    const ctx = ensureAudioContext();
    const beatMap = { gamma: 40, beta: 14, alpha: 10, theta: 6 };
    const beatHz = beatMap[mode] || 14;
    const carrier = 200;

    const oscL = ctx.createOscillator();
    const oscR = ctx.createOscillator();
    const merger = ctx.createChannelMerger(2);
    const gainNode = ctx.createGain();

    oscL.type = "sine";
    oscR.type = "sine";
    oscL.frequency.setValueAtTime(carrier, ctx.currentTime);
    oscR.frequency.setValueAtTime(carrier + beatHz, ctx.currentTime);

    gainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(vol * 0.28, ctx.currentTime + 0.15);

    oscL.connect(merger, 0, 0);
    oscR.connect(merger, 0, 1);
    merger.connect(gainNode);
    gainNode.connect(masterCompressor);

    oscL.start();
    oscR.start();
    binauralNodes = { oscL, oscR, merger, gainNode };
  }

  function updateBinauralVolume(volPct) {
    if (!binauralNodes || !audioCtx) return;
    const vol = Math.max(0.0001, (Number(volPct) / 100) * 0.28);
    binauralNodes.gainNode.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.04);
  }

  function safeTeardownNoise() {
    if (!noiseNodes || !audioCtx) return;
    const { sources, nodes, gainNode, intervalId } = noiseNodes;
    if (intervalId) clearInterval(intervalId);
    const now = audioCtx.currentTime;
    try {
      gainNode.gain.cancelScheduledValues(now);
      gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), now);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    } catch (_) {}

    setTimeout(() => {
      (sources || []).forEach((s) => { try { s.stop(); s.disconnect(); } catch (_) {} });
      (nodes || []).forEach((n) => { try { n.disconnect(); } catch (_) {} });
      try { gainNode.disconnect(); } catch (_) {}
    }, 95);
    noiseNodes = null;
  }

  function createNoiseBuffer(ctx, type) {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (type === "brown") {
      let lastOut = 0.0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      }
    } else {
      // Pink noise (Paul Kellet's refined filter)
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  function setAcousticNoiseLayer(mode, volPct) {
    safeTeardownNoise();
    const vol = Math.max(0, Math.min(1, Number(volPct || 0) / 100));
    if (!mode || mode === "none" || vol <= 0.001) return;

    const ctx = ensureAudioContext();
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(vol * 0.45, ctx.currentTime + 0.15);
    gainNode.connect(masterCompressor);

    const sources = [];
    const nodes = [];
    let intervalId = null;

    if (mode === "brown" || mode === "pink") {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, mode);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(mode === "brown" ? 420 : 1200, ctx.currentTime);

      src.connect(filter);
      filter.connect(gainNode);
      src.start();
      sources.push(src);
      nodes.push(filter);
    } else if (mode === "drone") {
      [55, 82.41, 110].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const subGain = ctx.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        subGain.gain.setValueAtTime(0.16 / (idx + 1), ctx.currentTime);
        osc.connect(subGain);
        subGain.connect(gainNode);
        osc.start();
        sources.push(osc);
        nodes.push(subGain);
      });
    } else if (mode === "mech") {
      // Subtle rhythmic tactile keystroke clicks
      intervalId = setInterval(() => {
        if (!audioCtx || audioCtx.state !== "running") return;
        const clickOsc = ctx.createOscillator();
        const clickEnv = ctx.createGain();
        clickOsc.type = "triangle";
        clickOsc.frequency.setValueAtTime(900 + Math.random() * 500, ctx.currentTime);
        clickEnv.gain.setValueAtTime(0.18, ctx.currentTime);
        clickEnv.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
        clickOsc.connect(clickEnv);
        clickEnv.connect(gainNode);
        clickOsc.start();
        clickOsc.stop(ctx.currentTime + 0.03);
      }, 240);
    }

    noiseNodes = { sources, nodes, gainNode, intervalId };
  }

  function updateNoiseVolume(volPct) {
    if (!noiseNodes || !audioCtx) return;
    const vol = Math.max(0.0001, (Number(volPct) / 100) * 0.45);
    noiseNodes.gainNode.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.04);
  }

  /* ========================================================================
     24 CLASSICAL & CINEMATIC ALARM SYNTHESIZER (250% BOOST + COMPRESSOR)
     ======================================================================== */
  function stopAlarm() {
    if (alarmInterval) {
      clearInterval(alarmInterval);
      alarmInterval = null;
    }
    activeAlarmOscs.forEach((o) => {
      try { o.stop(); o.disconnect(); } catch (_) {}
    });
    activeAlarmOscs = [];
  }

  function playMotifAlarm(motifId, boostPct, loopMode) {
    stopAlarm();
    const ctx = ensureAudioContext();
    const motifs = global.ComebackData.ALARM_MOTIFS;
    const motif = motifs.find((m) => m.id === motifId) || motifs[0];
    const boostMult = Math.max(1, Math.min(2.5, Number(boostPct || 180) / 100));

    let step = 0;
    const noteStepMs = motif.tempo || 180;

    const triggerStep = () => {
      if (!loopMode && step >= motif.notes.length * 2) {
        stopAlarm();
        return;
      }
      const freq = motif.notes[step % motif.notes.length];
      step += 1;
      if (!freq || freq <= 0) return;

      const now = ctx.currentTime;
      const dur = (noteStepMs / 1000) * 0.92;

      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = motif.wave || "triangle";
      osc.frequency.setValueAtTime(freq, now);

      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(freq * 2, now);

      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.18, now);

      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(0.32 * boostMult, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(env);
      harmonic.connect(harmGain);
      harmGain.connect(env);
      env.connect(masterCompressor);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + dur + 0.02);
      harmonic.stop(now + dur + 0.02);
      activeAlarmOscs.push(osc, harmonic);
      if (activeAlarmOscs.length > 24) {
        activeAlarmOscs = activeAlarmOscs.slice(-12);
      }
    };

    triggerStep();
    alarmInterval = setInterval(triggerStep, noteStepMs);
  }

  function playCompletionChime() {
    const ctx = ensureAudioContext();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.09;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(0.28, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(env);
      env.connect(masterCompressor);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  /* ========================================================================
     LAYER 3: INDEXEDDB VAULT AUDIO PLAYBACK
     ======================================================================== */
  async function toggleVaultTrackPlayback(trackId, volPct) {
    if (!vaultAudioEl) {
      vaultAudioEl = new Audio();
      vaultAudioEl.loop = true;
    }

    if (!vaultAudioEl.paused && vaultAudioEl.dataset.trackId === trackId) {
      vaultAudioEl.pause();
      return false;
    }

    if (!trackId) return false;

    if (vaultAudioEl.dataset.trackId !== trackId) {
      if (vaultObjectUrl) URL.revokeObjectURL(vaultObjectUrl);
      const { url } = await global.ComebackStorage.getAudioTrackBlobUrl(trackId);
      vaultObjectUrl = url;
      vaultAudioEl.src = url;
      vaultAudioEl.dataset.trackId = trackId;
    }

    vaultAudioEl.volume = Math.max(0, Math.min(1, Number(volPct || 60) / 100));
    await vaultAudioEl.play();
    return true;
  }

  function setVaultTrackVolume(volPct) {
    if (vaultAudioEl) {
      vaultAudioEl.volume = Math.max(0, Math.min(1, Number(volPct || 60) / 100));
    }
  }

  function killAllDsp() {
    safeTeardownBinaural();
    safeTeardownNoise();
    stopAlarm();
    if (vaultAudioEl && !vaultAudioEl.paused) {
      vaultAudioEl.pause();
    }
  }

  /* ========================================================================
     WAKE LOCK & FLOATING PICTURE-IN-PICTURE (CANVAS -> VIDEO STREAM)
     ======================================================================== */
  async function requestWakeLock() {
    try {
      if ("wakeLock" in navigator && !wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request("screen");
        wakeLockSentinel.addEventListener("release", () => { wakeLockSentinel = null; });
      }
    } catch (_) {}
  }

  function releaseWakeLock() {
    if (wakeLockSentinel) {
      wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
  }

  function renderPipFrame(timeStr, phaseStr, purityNum) {
    const canvas = document.getElementById("pip-render-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#050608";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#00f5d4";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.fillStyle = "#00f5d4";
    ctx.font = "bold 16px monospace";
    ctx.fillText(`COMEBACK OS · ${phaseStr} · PURITY ${purityNum}%`, 26, 44);

    ctx.fillStyle = "#f5f7fc";
    ctx.font = "bold 76px monospace";
    ctx.fillText(timeStr, 26, 138);

    const slotLabel = getBoundSlotLabel();
    ctx.fillStyle = "#98a2b8";
    ctx.font = "16px sans-serif";
    ctx.fillText(slotLabel.slice(0, 42), 26, 182);
  }

  async function togglePictureInPicture() {
    const canvas = document.getElementById("pip-render-canvas");
    const video = document.getElementById("pip-stream-video");
    if (!canvas || !video || !document.pictureInPictureEnabled) {
      throw new Error("Picture-in-Picture is not supported in this browser.");
    }

    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
      pipActive = false;
      return false;
    }

    renderPipFrame(formatClock(getDisplaySeconds()), timerState.pomoPhase, timerState.purity);
    if (!video.srcObject) {
      video.srcObject = canvas.captureStream(15);
    }
    await video.play();
    await video.requestPictureInPicture();
    pipActive = true;
    return true;
  }

  /* ========================================================================
     5 PRECISION FOCUS ENGINES (DRIFT-CORRECTED MONOTONIC CLOCK)
     ======================================================================== */
  function formatClock(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function getBoundSlotLabel() {
    if (!timerState.boundSlotId) return "Free Deep Work Block";
    const st = global.ComebackStorage.getState();
    const mode = st.modes[st.activeModeId];
    const slot = mode?.slots?.find((x) => x.id === timerState.boundSlotId);
    return slot ? `${slot.start} · ${slot.title}` : "Bound Focus Slot";
  }

  function getDisplaySeconds() {
    if (timerState.engine === "flowtime") {
      return timerState.elapsedSeconds;
    }
    return Math.max(0, timerState.targetSeconds - timerState.elapsedSeconds);
  }

  function setEngine(engineName, minsOverride) {
    pauseTimer();
    timerState.engine = engineName;
    timerState.elapsedSeconds = 0;
    timerState.pomoPhase = "WORK";
    timerState.pomoRound = 1;
    timerState.splits = [];
    timerState.distractions = 0;
    timerState.purity = 100;

    if (engineName === "pomodoro") {
      timerState.targetSeconds = 25 * 60;
    } else if (engineName === "flowtime") {
      timerState.targetSeconds = 0;
    } else if (engineName === "exam") {
      timerState.targetSeconds = (minsOverride || 90) * 60;
    } else if (engineName === "breathing") {
      timerState.targetSeconds = 4 * 60;
    } else {
      timerState.targetSeconds = (minsOverride || 25) * 60;
    }
    syncStudioUi();
  }

  function setDurationMinutes(mins) {
    const clean = Math.max(1, Math.min(240, Number(mins || 25)));
    pauseTimer();
    timerState.elapsedSeconds = 0;
    timerState.targetSeconds = clean * 60;
    syncStudioUi();
  }

  function startTimer() {
    if (timerState.running) return;
    timerState.running = true;
    timerState.paused = false;
    timerState.lastTickPerf = performance.now();
    requestWakeLock();

    const loop = (now) => {
      if (!timerState.running) return;
      const deltaSec = (now - timerState.lastTickPerf) / 1000;
      if (deltaSec >= 0.25) {
        timerState.elapsedSeconds += deltaSec;
        timerState.lastTickPerf = now;
        handleTimerTick();
      }
      timerState.rafId = requestAnimationFrame(loop);
    };
    timerState.rafId = requestAnimationFrame(loop);
    syncStudioUi();
  }

  function pauseTimer() {
    timerState.running = false;
    timerState.paused = timerState.elapsedSeconds > 0;
    if (timerState.rafId) {
      cancelAnimationFrame(timerState.rafId);
      timerState.rafId = null;
    }
    releaseWakeLock();
    syncStudioUi();
  }

  function resetTimer() {
    pauseTimer();
    timerState.paused = false;
    timerState.elapsedSeconds = 0;
    timerState.splits = [];
    timerState.distractions = 0;
    timerState.purity = 100;
    syncStudioUi();
  }

  function handleTimerTick() {
    if (timerState.engine === "breathing") {
      updateBreathingMandala();
    }

    if (timerState.engine !== "flowtime" && timerState.elapsedSeconds >= timerState.targetSeconds) {
      if (timerState.engine === "pomodoro") {
        handlePomodoroTransition();
      } else {
        completeAndLogSession();
        return;
      }
    }

    const timeStr = formatClock(getDisplaySeconds());
    if (pipActive) {
      renderPipFrame(timeStr, timerState.pomoPhase, timerState.purity);
    }
    syncClockDomOnly();
  }

  function handlePomodoroTransition() {
    playCompletionChime();
    if (timerState.pomoPhase === "WORK") {
      recordFocusMinutes(Math.round(timerState.targetSeconds / 60));
      // Duck audio slightly during break
      if (masterOutGain && audioCtx) {
        masterOutGain.gain.setTargetAtTime(0.35, audioCtx.currentTime, 0.2);
      }
      const isLong = timerState.pomoRound % 4 === 0;
      timerState.pomoPhase = isLong ? "LONG BREAK" : "SHORT BREAK";
      timerState.targetSeconds = (isLong ? 15 : 5) * 60;
      timerState.elapsedSeconds = 0;
      if (global.ComebackApp) {
        global.ComebackApp.showToast(`Pomodoro Round ${timerState.pomoRound} logged! Starting ${timerState.pomoPhase}.`);
      }
    } else {
      if (masterOutGain && audioCtx) {
        masterOutGain.gain.setTargetAtTime(0.9, audioCtx.currentTime, 0.2);
      }
      timerState.pomoRound += 1;
      timerState.pomoPhase = "WORK";
      timerState.targetSeconds = 25 * 60;
      timerState.elapsedSeconds = 0;
    }
    syncStudioUi();
  }

  function recordFocusMinutes(mins) {
    const cleanMins = Math.max(1, Math.round(mins));
    const S = global.ComebackStorage;
    const st = S.getState();
    const todayKey = S.getLogicalDateKey();
    const day = S.ensureDayRecord(todayKey);

    day.focusMins = Number(day.focusMins || 0) + cleanMins;
    st.stats.totalFocusMins = Number(st.stats.totalFocusMins || 0) + cleanMins;
    S.addXp(cleanMins);
    S.saveState();
  }

  function completeAndLogSession() {
    const focusedMins = Math.max(1, Math.round(timerState.elapsedSeconds / 60));
    pauseTimer();
    playCompletionChime();
    recordFocusMinutes(focusedMins);

    let extraMsg = "";
    if (timerState.engine === "flowtime") {
      const earnedBreak = Math.max(3, Math.round(focusedMins / 5));
      extraMsg = ` Earned Flowtime break: ${earnedBreak} mins.`;
    }

    timerState.elapsedSeconds = 0;
    timerState.paused = false;
    syncStudioUi();

    if (global.ComebackApp) {
      global.ComebackApp.showToast(`Logged ${focusedMins}m Deep Focus (+${focusedMins} XP, Purity ${timerState.purity}%).${extraMsg}`);
      global.ComebackApp.refreshAll();
    }
  }

  function recordLapSplit() {
    const stamp = formatClock(timerState.elapsedSeconds);
    timerState.splits.push(`Section #${timerState.splits.length + 1} @ ${stamp}`);
    const listEl = document.getElementById("exam-splits-list");
    if (listEl) {
      listEl.classList.remove("hidden");
      listEl.innerHTML = timerState.splits.map((s) => `<li class="parked-item"><span>${s}</span></li>`).join("");
    }
  }

  function logDistractionPenalty() {
    timerState.distractions += 1;
    timerState.purity = Math.max(20, timerState.purity - 8);
    syncStudioUi();
  }

  function updateBreathingMandala() {
    const ring = document.getElementById("mandala-ring");
    const phaseLbl = document.getElementById("mandala-phase-lbl");
    const secLbl = document.getElementById("mandala-sec-lbl");
    const cycleLbl = document.getElementById("mandala-cycle-lbl");
    if (!ring || !phaseLbl || !secLbl) return;

    const is478 = timerState.breathPattern === "478";
    const cycleLen = is478 ? 19 : 16;
    const t = timerState.elapsedSeconds % cycleLen;
    const cycleNum = Math.floor(timerState.elapsedSeconds / cycleLen) + 1;

    ring.classList.remove("inhale", "hold", "exhale");
    if (t < 4) {
      ring.classList.add("inhale");
      phaseLbl.textContent = "INHALE";
      secLbl.textContent = `${Math.ceil(4 - t)}s`;
    } else if (t < (is478 ? 11 : 8)) {
      ring.classList.add("hold");
      phaseLbl.textContent = "HOLD";
      secLbl.textContent = `${Math.ceil((is478 ? 11 : 8) - t)}s`;
    } else if (t < (is478 ? 19 : 12)) {
      ring.classList.add("exhale");
      phaseLbl.textContent = "EXHALE";
      secLbl.textContent = `${Math.ceil((is478 ? 19 : 12) - t)}s`;
    } else {
      phaseLbl.textContent = "STILLNESS";
      secLbl.textContent = `${Math.ceil(16 - t)}s`;
    }
    if (cycleLbl) {
      cycleLbl.textContent = `Cycle ${cycleNum} · ${is478 ? "4-7-8 Nervous Reset" : "4-4-4-4 Box Protocol"}`;
    }
  }

  /* ========================================================================
     10-SECOND URGE BREAKER PROTOCOL
     ======================================================================== */
  function launchUrgeBreaker() {
    const modal = document.getElementById("urge-breaker-modal");
    const numEl = document.getElementById("urge-timer-num");
    const statusEl = document.getElementById("urge-status-lbl");
    const claimBtn = document.getElementById("claim-urge-victory-btn");
    if (!modal || !numEl || !claimBtn) return;

    if (urgeTimerId) clearInterval(urgeTimerId);
    let remaining = 10;
    numEl.textContent = "10";
    statusEl.textContent = "Breathe out slowly. Do not touch the impulse.";
    claimBtn.disabled = true;
    claimBtn.textContent = "Hold 10s to Defeat Urge...";
    modal.classList.remove("hidden");

    urgeTimerId = setInterval(() => {
      remaining -= 1;
      numEl.textContent = String(Math.max(0, remaining));
      if (remaining <= 0) {
        clearInterval(urgeTimerId);
        urgeTimerId = null;
        statusEl.textContent = "Impulse wave broken. Claim your victory.";
        claimBtn.disabled = false;
        claimBtn.textContent = "Urge Defeated (+20 XP)";
        playCompletionChime();
      }
    }, 1000);
  }

  function claimUrgeVictory() {
    const S = global.ComebackStorage;
    const st = S.getState();
    const todayKey = S.getLogicalDateKey();
    const day = S.ensureDayRecord(todayKey);

    day.urgesResisted = Number(day.urgesResisted || 0) + 1;
    st.stats.urgesResisted = Number(st.stats.urgesResisted || 0) + 1;
    S.addXp(20);
    S.saveState();

    document.getElementById("urge-breaker-modal")?.classList.add("hidden");
    syncStudioUi();
    if (global.ComebackApp) {
      global.ComebackApp.showToast("Urge defeated! Neural discipline +20 XP.");
      global.ComebackApp.refreshAll();
    }
  }

  /* ========================================================================
     STUDIO DOM SYNCHRONIZATION
     ======================================================================== */
  function syncClockDomOnly() {
    const timeStr = formatClock(getDisplaySeconds());
    const clockEl = document.getElementById("chrono-time-display");
    const ringEl = document.getElementById("chrono-progress-ring");
    const dockTime = document.getElementById("mzd-time-lbl");

    if (clockEl) clockEl.textContent = timeStr;
    if (dockTime) dockTime.textContent = timeStr;

    if (ringEl) {
      const circumference = 666.02;
      if (timerState.engine === "flowtime" || timerState.targetSeconds <= 0) {
        ringEl.style.strokeDashoffset = "0";
      } else {
        const ratio = Math.min(1, timerState.elapsedSeconds / timerState.targetSeconds);
        ringEl.style.strokeDashoffset = String(circumference * ratio);
      }
    }
  }

  function syncStudioUi() {
    syncClockDomOnly();
    const startBtn = document.getElementById("studio-start-btn");
    const phaseBadge = document.getElementById("chrono-phase-badge");
    const subInfo = document.getElementById("chrono-sub-info");
    const purityBadge = document.getElementById("studio-purity-badge");
    const distCount = document.getElementById("studio-distraction-count");
    const urgeCount = document.getElementById("studio-urge-count");
    const lapBtn = document.getElementById("studio-lap-btn");
    const dialWrap = document.getElementById("chrono-dial-wrap");
    const mandalaWrap = document.getElementById("breathing-mandala-wrap");
    const dock = document.getElementById("mini-zen-dock");
    const dockToggle = document.getElementById("mzd-toggle-btn");
    const dockSlot = document.getElementById("mzd-slot-lbl");

    if (startBtn) {
      startBtn.textContent = timerState.running ? "Pause Focus" : (timerState.paused ? "Resume Focus" : "Engage Focus");
    }
    if (phaseBadge) {
      phaseBadge.textContent = timerState.running ? timerState.pomoPhase : (timerState.paused ? "PAUSED" : "READY");
    }
    if (subInfo) {
      const estMins = timerState.engine === "flowtime"
        ? Math.max(1, Math.round(timerState.elapsedSeconds / 60))
        : Math.round(timerState.targetSeconds / 60);
      subInfo.textContent = timerState.engine === "pomodoro"
        ? `ROUND ${timerState.pomoRound} · +${estMins} XP`
        : `${timerState.engine.toUpperCase()} · +${estMins} XP`;
    }
    if (purityBadge) purityBadge.textContent = `PURITY ${timerState.purity}%`;
    if (distCount) distCount.textContent = String(timerState.distractions);

    const st = global.ComebackStorage.getState();
    if (urgeCount) urgeCount.textContent = String(st.stats.urgesResisted || 0);

    if (lapBtn) {
      lapBtn.classList.toggle("hidden", timerState.engine !== "exam");
    }
    if (dialWrap && mandalaWrap) {
      const isBreath = timerState.engine === "breathing";
      dialWrap.classList.toggle("hidden", isBreath);
      mandalaWrap.classList.toggle("hidden", !isBreath);
    }

    if (dock) {
      const homeActive = document.getElementById("view-home")?.classList.contains("active");
      dock.classList.toggle("hidden", !timerState.running || homeActive);
      if (dockToggle) dockToggle.textContent = timerState.running ? "Pause" : "Resume";
      if (dockSlot) dockSlot.textContent = getBoundSlotLabel();
    }
  }

  /* Visibility Tab-Switch Guard */
  document.addEventListener("visibilitychange", () => {
    const guardChk = document.getElementById("studio-tab-guard-chk");
    if (document.hidden && timerState.running && guardChk && guardChk.checked && timerState.engine !== "breathing") {
      logDistractionPenalty();
    }
  });

  global.ComebackStudio = {
    getTimerState: () => timerState,
    setEngine,
    setDurationMinutes,
    startTimer,
    pauseTimer,
    resetTimer,
    completeAndLogSession,
    recordLapSplit,
    logDistractionPenalty,
    setBinauralLayer,
    updateBinauralVolume,
    setAcousticNoiseLayer,
    updateNoiseVolume,
    toggleVaultTrackPlayback,
    setVaultTrackVolume,
    killAllDsp,
    playMotifAlarm,
    stopAlarm,
    playCompletionChime,
    togglePictureInPicture,
    launchUrgeBreaker,
    claimUrgeVictory,
    syncStudioUi
  };
})(window);
