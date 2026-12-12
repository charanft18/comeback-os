/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — studio.js
   Zen Focus Studio 3.0, 5 Chronometer Engines, 3-Layer Procedural Web Audio
   DSP Synthesizer (Binaural Beats + Acoustic Noise/Synth + IndexedDB Vault),
   Live Session Alarm Daemon with Mission-Based Arithmetic Dismissal Gate,
   Full-Screen Landscape Cockpit & Picture-in-Picture Floating Canvas Timer
   ========================================================================== */

(function (global) {
  "use strict";

  const Studio = {
    engine: "countdown", // 'countdown' | 'pomodoro' | 'flowtime' | 'exam' | 'breathing'
    running: false,
    targetSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    elapsedSeconds: 0,
    pomodoroPhase: "focus", // 'focus' | 'break'
    breathPattern: "box", // 'box' | '478'
    breathTick: 0,
    breathCycle: 1,
    purity: 100,
    distractions: 0,
    examSplits: [],
    timerInterval: null,
    pipInterval: null,

    // Web Audio DSP Graph
    audioCtx: null,
    binauralNodes: null,
    noiseNodes: null,
    vaultAudioEl: null,
    vaultObjectUrl: null,

    // Live Session Alarm Daemon
    alarmInterval: null,
    alarmRinging: false,
    alarmExpectedAnswer: null,
    alarmTargetSlot: null,
    triggeredSlotKeys: new Set(),
    snoozedUntilMs: 0
  };

  function getAudioContext() {
    if (!Studio.audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) Studio.audioCtx = new Ctx();
    }
    if (Studio.audioCtx && Studio.audioCtx.state === "suspended") {
      Studio.audioCtx.resume().catch(() => {});
    }
    return Studio.audioCtx;
  }

  /* ========================================================================
     1. 5 FOCUS CHRONOMETER ENGINES & BOX BREATHING MANDALA
     ======================================================================== */
  function setEngine(newEngine) {
    pauseTimer();
    Studio.engine = newEngine;
    Studio.elapsedSeconds = 0;
    Studio.distractions = 0;
    Studio.purity = 100;
    Studio.examSplits = [];

    const presetsRow = document.getElementById("countdown-presets");
    const breathPresets = document.getElementById("breathing-presets");
    const dialWrap = document.getElementById("chrono-dial-wrap");
    const mandalaWrap = document.getElementById("breathing-mandala-wrap");
    const lapBtn = document.getElementById("studio-lap-btn");
    const splitsList = document.getElementById("exam-splits-list");

    presetsRow.classList.toggle("hidden", newEngine === "flowtime" || newEngine === "breathing");
    breathPresets.classList.toggle("hidden", newEngine !== "breathing");
    dialWrap.classList.toggle("hidden", newEngine === "breathing");
    mandalaWrap.classList.toggle("hidden", newEngine !== "breathing");
    lapBtn.classList.toggle("hidden", newEngine !== "exam");
    splitsList.classList.toggle("hidden", newEngine !== "exam" || Studio.examSplits.length === 0);

    if (newEngine === "countdown") {
      const customMins = Number(document.getElementById("studio-custom-mins")?.value) || 25;
      Studio.targetSeconds = Math.max(60, customMins * 60);
      Studio.remainingSeconds = Studio.targetSeconds;
    } else if (newEngine === "pomodoro") {
      Studio.pomodoroPhase = "focus";
      Studio.targetSeconds = 25 * 60;
      Studio.remainingSeconds = Studio.targetSeconds;
    } else if (newEngine === "exam") {
      Studio.targetSeconds = 180 * 60;
      Studio.remainingSeconds = Studio.targetSeconds;
    } else if (newEngine === "flowtime") {
      Studio.targetSeconds = 0;
      Studio.remainingSeconds = 0;
    } else if (newEngine === "breathing") {
      Studio.breathTick = 0;
      Studio.breathCycle = 1;
    }

    syncChronoUI();
  }

  function setCountdownMinutes(mins) {
    pauseTimer();
    const clamped = Math.max(1, Math.min(360, Number(mins) || 25));
    const input = document.getElementById("studio-custom-mins");
    if (input) input.value = String(clamped);
    Studio.targetSeconds = clamped * 60;
    Studio.remainingSeconds = Studio.targetSeconds;
    Studio.elapsedSeconds = 0;
    syncChronoUI();
  }

  function toggleStartPause() {
    if (Studio.running) {
      pauseTimer();
    } else {
      startTimer();
    }
  }

  function startTimer() {
    if (Studio.running) return;
    getAudioContext();
    Studio.running = true;
    const startBtn = document.getElementById("studio-start-btn");
    if (startBtn) startBtn.textContent = "Pause Sprint";

    Studio.timerInterval = setInterval(() => {
      if (Studio.engine === "breathing") {
        tickBreathing();
        return;
      }

      if (Studio.engine === "flowtime") {
        Studio.elapsedSeconds += 1;
        syncChronoUI();
        return;
      }

      if (Studio.remainingSeconds > 0) {
        Studio.remainingSeconds -= 1;
        Studio.elapsedSeconds += 1;
        syncChronoUI();
      } else {
        handleTimerComplete();
      }
    }, 1000);

    syncChronoUI();
  }

  function pauseTimer() {
    Studio.running = false;
    if (Studio.timerInterval) {
      clearInterval(Studio.timerInterval);
      Studio.timerInterval = null;
    }
    const startBtn = document.getElementById("studio-start-btn");
    if (startBtn) startBtn.textContent = "Resume Focus";
    syncChronoUI();
  }

  function resetTimer() {
    pauseTimer();
    Studio.elapsedSeconds = 0;
    Studio.distractions = 0;
    Studio.purity = 100;
    Studio.examSplits = [];
    Studio.breathTick = 0;
    Studio.breathCycle = 1;
    if (Studio.engine === "flowtime") {
      Studio.remainingSeconds = 0;
    } else {
      Studio.remainingSeconds = Studio.targetSeconds;
    }
    const startBtn = document.getElementById("studio-start-btn");
    if (startBtn) startBtn.textContent = "Engage Focus";
    renderExamSplits();
    syncChronoUI();
  }

  function handleTimerComplete() {
    pauseTimer();
    playChime([523.25, 659.25, 783.99, 1046.5]);

    if (Studio.engine === "pomodoro" && Studio.pomodoroPhase === "focus") {
      const boundSlot = document.getElementById("studio-slot-selector")?.value || "";
      global.ComebackStorage.logFocusSession(25, Studio.purity, boundSlot);
      Studio.pomodoroPhase = "break";
      Studio.targetSeconds = 5 * 60;
      Studio.remainingSeconds = Studio.targetSeconds;
      Studio.elapsedSeconds = 0;
      global.ComebackApp?.showToast("Pomodoro 25m logged! 5-minute recovery break loaded.");
      global.ComebackApp?.refreshAllViews();
      syncChronoUI();
      return;
    }

    completeAndLogCurrentSprint();
  }

  function completeAndLogCurrentSprint() {
    const mins = Math.max(1, Math.round(Studio.elapsedSeconds / 60));
    const boundSlot = document.getElementById("studio-slot-selector")?.value || "";
    const res = global.ComebackStorage.logFocusSession(mins, Studio.purity, boundSlot);
    global.ComebackApp?.showToast(`Focus Sprint Logged: ${res.mins}m · +${res.xpEarned} XP (${Studio.purity}% Purity)`);
    resetTimer();
    global.ComebackApp?.refreshAllViews();
  }

  function recordDistraction(reason) {
    if (!Studio.running) return;
    Studio.distractions += 1;
    Studio.purity = Math.max(20, Studio.purity - 8);
    syncChronoUI();
    if (reason) {
      global.ComebackApp?.showToast(`${reason}: Purity adjusted to ${Studio.purity}%`);
    }
  }

  function recordExamSplit() {
    if (Studio.engine !== "exam") return;
    const secNum = Studio.examSplits.length + 1;
    Studio.examSplits.push({
      label: `Section ${secNum}`,
      elapsed: formatSecondsMMSS(Studio.elapsedSeconds)
    });
    renderExamSplits();
  }

  function renderExamSplits() {
    const list = document.getElementById("exam-splits-list");
    if (!list) return;
    list.classList.toggle("hidden", Studio.examSplits.length === 0);
    list.innerHTML = Studio.examSplits
      .map((sp) => `<li class="parked-item"><span>${sp.label}</span><strong class="mono-num">${sp.elapsed}</strong></li>`)
      .join("");
  }

  function tickBreathing() {
    const ring = document.getElementById("mandala-ring");
    const phaseLbl = document.getElementById("mandala-phase-lbl");
    const secLbl = document.getElementById("mandala-sec-lbl");
    const cycleLbl = document.getElementById("mandala-cycle-lbl");

    const seq =
      Studio.breathPattern === "478"
        ? [
            { name: "INHALE", cls: "inhale", len: 4 },
            { name: "HOLD", cls: "hold", len: 7 },
            { name: "EXHALE", cls: "exhale", len: 8 }
          ]
        : [
            { name: "INHALE", cls: "inhale", len: 4 },
            { name: "HOLD", cls: "hold", len: 4 },
            { name: "EXHALE", cls: "exhale", len: 4 },
            { name: "HOLD", cls: "hold", len: 4 }
          ];

    const totalCycleLen = seq.reduce((a, b) => a + b.len, 0);
    const pos = Studio.breathTick % totalCycleLen;
    Studio.breathCycle = Math.floor(Studio.breathTick / totalCycleLen) + 1;

    let acc = 0;
    let activePhase = seq[0];
    let secInPhase = 1;
    for (const p of seq) {
      if (pos < acc + p.len) {
        activePhase = p;
        secInPhase = p.len - (pos - acc);
        break;
      }
      acc += p.len;
    }

    if (ring) {
      ring.classList.remove("inhale", "hold", "exhale");
      ring.classList.add(activePhase.cls);
    }
    if (phaseLbl) phaseLbl.textContent = activePhase.name;
    if (secLbl) secLbl.textContent = `${secInPhase}s`;
    if (cycleLbl) {
      cycleLbl.textContent = `Cycle ${Studio.breathCycle} · ${
        Studio.breathPattern === "478" ? "4-7-8 Nervous System Reset" : "4-4-4-4 Box Protocol"
      }`;
    }

    Studio.breathTick += 1;
    Studio.elapsedSeconds += 1;
  }

  function formatSecondsMMSS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function syncChronoUI() {
    const displaySeconds =
      Studio.engine === "flowtime" ? Studio.elapsedSeconds : Studio.remainingSeconds;
    const formatted = formatSecondsMMSS(displaySeconds);

    const timeEl = document.getElementById("chrono-time-display");
    const phaseEl = document.getElementById("chrono-phase-badge");
    const subEl = document.getElementById("chrono-sub-info");
    const ringEl = document.getElementById("chrono-progress-ring");
    const purityEl = document.getElementById("studio-purity-badge");
    const distEl = document.getElementById("studio-distraction-count");
    const urgeEl = document.getElementById("studio-urge-count");
    const mzdTime = document.getElementById("mzd-time-lbl");

    if (timeEl) timeEl.textContent = formatted;
    if (mzdTime) mzdTime.textContent = formatted;

    if (phaseEl) {
      if (Studio.running) {
        phaseEl.textContent =
          Studio.engine === "pomodoro"
            ? Studio.pomodoroPhase === "focus"
              ? "POMODORO FOCUS"
              : "RECOVERY BREAK"
            : "ACTIVE SPRINT";
      } else {
        phaseEl.textContent = Studio.elapsedSeconds > 0 ? "PAUSED" : "READY";
      }
    }

    const estMins =
      Studio.engine === "flowtime"
        ? Math.max(1, Math.round(Studio.elapsedSeconds / 60))
        : Math.max(1, Math.round(Studio.targetSeconds / 60));
    const estXp = Math.round(estMins * (Studio.purity / 100));
    if (subEl) {
      subEl.textContent = `${Studio.engine.toUpperCase()} · +${estXp} XP`;
    }

    if (ringEl) {
      const circumference = 666.02;
      let ratio = 1;
      if (Studio.engine === "flowtime") {
        ratio = (Studio.elapsedSeconds % 3600) / 3600;
      } else if (Studio.targetSeconds > 0) {
        ratio = Studio.remainingSeconds / Studio.targetSeconds;
      }
      ringEl.style.strokeDashoffset = String(circumference * (1 - Math.max(0, Math.min(1, ratio))));
    }

    if (purityEl) purityEl.textContent = `PURITY ${Studio.purity}%`;
    if (distEl) distEl.textContent = String(Studio.distractions);
    if (urgeEl) {
      const day = global.ComebackStorage.getDayRecord();
      urgeEl.textContent = String(day.urgesDefeated || 0);
    }

    global.ComebackApp?.updateMiniZenDock();
  }

  /* ========================================================================
     2. 3-LAYER PROCEDURAL WEB AUDIO DSP ENGINE
     ======================================================================== */
  function updateBinauralLayer() {
    const mode = document.getElementById("dsp-binaural-select")?.value || "none";
    const vol = (Number(document.getElementById("dsp-binaural-vol")?.value) || 40) / 100;

    if (Studio.binauralNodes) {
      try {
        Studio.binauralNodes.leftOsc.stop();
        Studio.binauralNodes.rightOsc.stop();
        Studio.binauralNodes.gain.disconnect();
      } catch (_) {}
      Studio.binauralNodes = null;
    }

    if (mode === "none") return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const beatMap = { gamma: 40, beta: 14, alpha: 10, theta: 6 };
    const beatHz = beatMap[mode] || 10;
    const baseFreq = 200;

    const merger = ctx.createChannelMerger(2);
    const gain = ctx.createGain();
    gain.gain.value = vol * 0.16;

    const leftOsc = ctx.createOscillator();
    const rightOsc = ctx.createOscillator();
    leftOsc.type = "sine";
    rightOsc.type = "sine";
    leftOsc.frequency.value = baseFreq;
    rightOsc.frequency.value = baseFreq + beatHz;

    leftOsc.connect(merger, 0, 0);
    rightOsc.connect(merger, 0, 1);
    merger.connect(gain);
    gain.connect(ctx.destination);

    leftOsc.start();
    rightOsc.start();
    Studio.binauralNodes = { leftOsc, rightOsc, gain };
  }

  function updateNoiseLayer() {
    const mode = document.getElementById("dsp-noise-select")?.value || "none";
    const vol = (Number(document.getElementById("dsp-noise-vol")?.value) || 45) / 100;

    if (Studio.noiseNodes) {
      try {
        Studio.noiseNodes.forEach((n) => {
          if (n.stop) n.stop();
          if (n.disconnect) n.disconnect();
        });
      } catch (_) {}
      Studio.noiseNodes = null;
    }

    if (mode === "none") return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const masterGain = ctx.createGain();
    masterGain.gain.value = vol * 0.24;
    masterGain.connect(ctx.destination);

    if (mode === "drone" || mode === "pad") {
      const freqs = mode === "drone" ? [55, 110] : [110, 164.81, 220];
      const nodes = [masterGain];
      freqs.forEach((f) => {
        const osc = ctx.createOscillator();
        osc.type = mode === "drone" ? "sawtooth" : "triangle";
        osc.frequency.value = f;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = mode === "drone" ? 190 : 520;
        osc.connect(filter);
        filter.connect(masterGain);
        osc.start();
        nodes.push(osc, filter);
      });
      Studio.noiseNodes = nodes;
      return;
    }

    // Procedural Noise Buffer (Brown, Pink, White, Mechanical)
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (mode === "brown") {
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      } else if (mode === "pink") {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      } else if (mode === "mech") {
        const pulse = i % Math.floor(ctx.sampleRate / 6) < 180 ? white * 0.65 : 0;
        data[i] = pulse;
      } else {
        data[i] = white * 0.45;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = mode === "brown" ? 420 : mode === "pink" ? 1600 : 4800;

    src.connect(filter);
    filter.connect(masterGain);
    src.start();
    Studio.noiseNodes = [src, filter, masterGain];
  }

  async function toggleVaultTrackPlayback(specificTrackId) {
    const sel = document.getElementById("dsp-vault-track-select");
    const playBtn = document.getElementById("dsp-vault-play-btn");
    const trackId = specificTrackId || sel?.value;
    if (!trackId) {
      global.ComebackApp?.showToast("Upload an audio track in the Vault tab first.");
      return;
    }

    if (Studio.vaultAudioEl && !Studio.vaultAudioEl.paused && !specificTrackId) {
      Studio.vaultAudioEl.pause();
      if (playBtn) playBtn.textContent = "Play";
      return;
    }

    const tracks = await global.ComebackStorage.listAudioVaultTracks();
    const trk = tracks.find((t) => t.id === trackId);
    if (!trk) return;

    if (sel) sel.value = trk.id;
    if (Studio.vaultAudioEl) {
      Studio.vaultAudioEl.pause();
    }
    if (Studio.vaultObjectUrl) {
      URL.revokeObjectURL(Studio.vaultObjectUrl);
    }

    const blob = new Blob([trk.data], { type: trk.type || "audio/mpeg" });
    Studio.vaultObjectUrl = URL.createObjectURL(blob);
    Studio.vaultAudioEl = new Audio(Studio.vaultObjectUrl);
    Studio.vaultAudioEl.loop = true;
    Studio.vaultAudioEl.volume = (Number(document.getElementById("dsp-vault-vol")?.value) || 65) / 100;
    await Studio.vaultAudioEl.play();
    if (playBtn) playBtn.textContent = "Pause";
  }

  function killAllDspAudio() {
    const bSel = document.getElementById("dsp-binaural-select");
    const nSel = document.getElementById("dsp-noise-select");
    const playBtn = document.getElementById("dsp-vault-play-btn");
    if (bSel) bSel.value = "none";
    if (nSel) nSel.value = "none";
    updateBinauralLayer();
    updateNoiseLayer();
    if (Studio.vaultAudioEl) {
      Studio.vaultAudioEl.pause();
      if (playBtn) playBtn.textContent = "Play";
    }
  }

  function playChime(freqs) {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now + idx * 0.14);
      g.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.45);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.48);
    });
  }

  /* ========================================================================
     3. LIVE SESSION ALARM DAEMON & MISSION-BASED ARITHMETIC DISMISSAL
     ======================================================================== */
  function playMotifOnce(motifId) {
    const ctx = getAudioContext();
    if (!ctx) return;
    const motifs = global.COMEBACK_DATA.ALARM_MOTIFS;
    const motif = motifs.find((m) => m.id === motifId) || motifs[0];
    const stepSec = 60 / (motif.tempo * 2);
    const boost = (Number(global.ComebackStorage.getState().settings.alarmBoost) || 180) / 100;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.ratio.value = 12;
    compressor.connect(ctx.destination);

    const now = ctx.currentTime;
    motif.notes.forEach((freq, i) => {
      if (!freq || freq <= 0) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = freq;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1900;

      const t0 = now + i * stepSec;
      const t1 = t0 + stepSec * 0.85;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.min(0.45, 0.2 * boost), t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(compressor);
      osc.start(t0);
      osc.stop(t1 + 0.02);
    });
  }

  function startAlarmRinging(slotObj) {
    if (Studio.alarmRinging) return;
    Studio.alarmRinging = true;
    Studio.alarmTargetSlot = slotObj || { start: "NOW", title: "Scheduled Session Ignition" };

    const settings = global.ComebackStorage.getState().settings;
    playMotifOnce(settings.alarmMotif);
    Studio.alarmInterval = setInterval(() => {
      playMotifOnce(settings.alarmMotif);
    }, 3400);

    // Build Arithmetic Mission Gate
    const a = 12 + Math.floor(Math.random() * 16);
    const b = 7 + Math.floor(Math.random() * 12);
    const c = 15 + Math.floor(Math.random() * 35);
    Studio.alarmExpectedAnswer = a * b + c;

    const banner = document.getElementById("alarm-live-banner");
    const bannerTitle = document.getElementById("alb-session-title");
    if (bannerTitle) {
      bannerTitle.textContent = `${Studio.alarmTargetSlot.start} · ${Studio.alarmTargetSlot.title}`;
    }
    if (banner) banner.classList.remove("hidden");

    if (settings.alarmMissionDismiss) {
      openMissionAlarmModal();
    }
  }

  function openMissionAlarmModal() {
    const modal = document.getElementById("mission-alarm-modal");
    const heading = document.getElementById("alarm-modal-heading");
    const qEl = document.getElementById("alarm-math-question");
    const ansInput = document.getElementById("alarm-math-answer");

    if (heading && Studio.alarmTargetSlot) {
      heading.textContent = `${Studio.alarmTargetSlot.start} · ${Studio.alarmTargetSlot.title}`;
    }
    if (qEl && Studio.alarmExpectedAnswer !== null) {
      // Reconstruct readable equation from stored target
      qEl.textContent = `Solve Mission Gate to Silence Alarm (Target = ${Studio.alarmExpectedAnswer})`;
    }
    if (ansInput) {
      ansInput.value = "";
      setTimeout(() => ansInput.focus(), 60);
    }
    if (modal) modal.classList.remove("hidden");
  }

  function verifyAndDismissAlarm() {
    const ansInput = document.getElementById("alarm-math-answer");
    const val = Number(ansInput?.value);
    if (Studio.alarmExpectedAnswer !== null && val !== Studio.alarmExpectedAnswer) {
      global.ComebackApp?.showToast("Incorrect solution — solve carefully to unlock alarm silence.");
      return false;
    }
    stopAlarmRinging();
    document.getElementById("mission-alarm-modal")?.classList.add("hidden");
    global.ComebackApp?.showToast("Mission Gate Cleared · Alarm Silenced. Execute your session!");
    return true;
  }

  function stopAlarmRinging() {
    Studio.alarmRinging = false;
    Studio.alarmExpectedAnswer = null;
    if (Studio.alarmInterval) {
      clearInterval(Studio.alarmInterval);
      Studio.alarmInterval = null;
    }
    document.getElementById("alarm-live-banner")?.classList.add("hidden");
    document.getElementById("mission-alarm-modal")?.classList.add("hidden");
  }

  function snoozeAlarm5Mins() {
    stopAlarmRinging();
    Studio.snoozedUntilMs = Date.now() + 5 * 60 * 1000;
    global.ComebackApp?.showToast("Alarm snoozed for 5 minutes.");
  }

  function evaluateLiveScheduleAlarms(nowDate) {
    const state = global.ComebackStorage.getState();
    if (!state.settings.alarmDaemonEnabled) return;
    if (!state.activeScheduleId) return; // Zero-default: never rings when no schedule is loaded
    if (Date.now() < Studio.snoozedUntilMs) return;

    const sched = global.ComebackStorage.getActiveSchedule();
    if (!sched || !Array.isArray(sched.slots)) return;

    const dayKey = global.ComebackStorage.getLogicalDayKey(nowDate);
    const day = global.ComebackStorage.getDayRecord(dayKey);
    const offset = Number(day.dominoOffsetMins) || 0;
    const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
    const nowSecs = nowDate.getSeconds();

    if (nowSecs > 3) return; // Fire only at top of minute

    sched.slots.forEach((slot) => {
      const [sh, sm] = slot.start.split(":").map(Number);
      const startTotal = sh * 60 + sm + offset;
      const fireKey = `${dayKey}_${slot.id}_${startTotal}`;

      if (nowMins === startTotal && !Studio.triggeredSlotKeys.has(fireKey)) {
        Studio.triggeredSlotKeys.add(fireKey);
        startAlarmRinging(slot);
      } else if (
        state.settings.alarmTransitionBell &&
        nowMins === startTotal - 5 &&
        !Studio.triggeredSlotKeys.has(`${fireKey}_pre`)
      ) {
        Studio.triggeredSlotKeys.add(`${fireKey}_pre`);
        playChime([440, 554.37, 659.25]);
        global.ComebackApp?.showToast(`5-Min Transition Warning: ${slot.title} starts at ${slot.start}`);
      }
    });
  }

  /* ========================================================================
     4. FULL-SCREEN LANDSCAPE COCKPIT & PICTURE-IN-PICTURE FLOAT
     ======================================================================== */
  function toggleFullScreenStudio() {
    const el = document.getElementById("zen-focus-studio");
    if (!el) return;
    if (!document.fullscreenElement && !el.classList.contains("is-fullscreen-fallback")) {
      if (el.requestFullscreen) {
        el.requestFullscreen().catch(() => el.classList.add("is-fullscreen-fallback"));
      } else {
        el.classList.add("is-fullscreen-fallback");
      }
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      el.classList.remove("is-fullscreen-fallback");
    }
  }

  async function launchPictureInPicture() {
    const canvas = document.getElementById("pip-render-canvas");
    const video = document.getElementById("pip-stream-video");
    if (!canvas || !video || !canvas.captureStream) {
      global.ComebackApp?.showToast("Picture-in-Picture Canvas is not supported on this browser.");
      return;
    }

    const ctx = canvas.getContext("2d");
    const drawFrame = () => {
      ctx.fillStyle = "#050608";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#00f5d4";
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

      ctx.fillStyle = "#00f5d4";
      ctx.font = "bold 16px monospace";
      ctx.fillText("COMEBACK OS · ZEN STUDIO", 24, 38);

      const sec = Studio.engine === "flowtime" ? Studio.elapsedSeconds : Studio.remainingSeconds;
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 64px monospace";
      ctx.fillText(formatSecondsMMSS(sec), 24, 118);

      ctx.fillStyle = "#a3aec2";
      ctx.font = "16px sans-serif";
      ctx.fillText(`Purity: ${Studio.purity}% · ${Studio.running ? "RUNNING" : "PAUSED"}`, 24, 168);
    };

    drawFrame();
    if (Studio.pipInterval) clearInterval(Studio.pipInterval);
    Studio.pipInterval = setInterval(drawFrame, 500);

    try {
      const stream = canvas.captureStream(5);
      video.srcObject = stream;
      await video.play();
      if (video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      }
    } catch (err) {
      global.ComebackApp?.showToast("Tap Start Focus first, then launch PiP Float.");
    }
  }

  // Visibility Tab-Switch Guard
  document.addEventListener("visibilitychange", () => {
    const guardChk = document.getElementById("studio-tab-guard-chk");
    if (document.hidden && Studio.running && guardChk && guardChk.checked) {
      recordDistraction("Tab Switch Detected");
    }
  });

  // Override openMissionAlarmModal equation display cleanly
  const _origStartAlarm = startAlarmRinging;
  startAlarmRinging = function (slotObj) {
    if (Studio.alarmRinging) return;
    Studio.alarmRinging = true;
    Studio.alarmTargetSlot = slotObj || { start: "NOW", title: "Scheduled Session Ignition" };

    const settings = global.ComebackStorage.getState().settings;
    playMotifOnce(settings.alarmMotif);
    Studio.alarmInterval = setInterval(() => {
      playMotifOnce(settings.alarmMotif);
    }, 3400);

    const a = 12 + Math.floor(Math.random() * 14);
    const b = 6 + Math.floor(Math.random() * 9);
    const c = 11 + Math.floor(Math.random() * 29);
    Studio.alarmExpectedAnswer = a * b + c;

    const banner = document.getElementById("alarm-live-banner");
    const bannerTitle = document.getElementById("alb-session-title");
    if (bannerTitle) {
      bannerTitle.textContent = `${Studio.alarmTargetSlot.start} · ${Studio.alarmTargetSlot.title}`;
    }
    if (banner) banner.classList.remove("hidden");

    const qEl = document.getElementById("alarm-math-question");
    if (qEl) qEl.textContent = `${a} × ${b} + ${c} = ?`;

    if (settings.alarmMissionDismiss) {
      const modal = document.getElementById("mission-alarm-modal");
      const heading = document.getElementById("alarm-modal-heading");
      const ansInput = document.getElementById("alarm-math-answer");
      if (heading) heading.textContent = `${Studio.alarmTargetSlot.start} · ${Studio.alarmTargetSlot.title}`;
      if (ansInput) {
        ansInput.value = "";
        setTimeout(() => ansInput.focus(), 60);
      }
      if (modal) modal.classList.remove("hidden");
    }
  };

  global.ComebackStudio = {
    state: Studio,
    setEngine,
    setCountdownMinutes,
    toggleStartPause,
    startTimer,
    pauseTimer,
    resetTimer,
    completeAndLogCurrentSprint,
    recordDistraction,
    recordExamSplit,
    syncChronoUI,
    updateBinauralLayer,
    updateNoiseLayer,
    toggleVaultTrackPlayback,
    killAllDspAudio,
    playMotifOnce,
    startAlarmRinging,
    openMissionAlarmModal,
    verifyAndDismissAlarm,
    stopAlarmRinging,
    snoozeAlarm5Mins,
    evaluateLiveScheduleAlarms,
    toggleFullScreenStudio,
    launchPictureInPicture
  };
})(window);
