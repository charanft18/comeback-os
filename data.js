/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — data.js
   Universal Archetypes, 20-Slot & Recovery Modes, 24 Classical/Cinematic
   Web Audio Motifs, 16 Tiered Badges, 8 Crystalline Ranks & Knowledge Cartridges
   ========================================================================== */
(function (global) {
  "use strict";

  const RANKS = [
    { level: 1, name: "Initiate", minXp: 0 },
    { level: 2, name: "Calibrated", minXp: 300 },
    { level: 3, name: "Vanguard", minXp: 850 },
    { level: 4, name: "Relentless", minXp: 1800 },
    { level: 5, name: "Cybernetic", minXp: 3400 },
    { level: 6, name: "Overclocked", minXp: 5800 },
    { level: 7, name: "Sovereign", minXp: 9200 },
    { level: 8, name: "Comeback Legend", minXp: 14000 }
  ];

  const BADGES = [
    { id: "first_blood", name: "First Ignition", desc: "Complete your first scheduled slot on time", icon: "⚡" },
    { id: "streak_3", name: "3-Day Spark", desc: "Maintain a 3-day execution streak (≥75%)", icon: "🔥" },
    { id: "streak_7", name: "Iron Week", desc: "Complete 7 consecutive Good Days & mint a Cryo-Shield", icon: "🛡️" },
    { id: "streak_21", name: "Neural Rewire", desc: "21-day unbroken consistency chain", icon: "🧬" },
    { id: "streak_60", name: "Titanium Will", desc: "60 days of high-integrity execution", icon: "💎" },
    { id: "overclock_day", name: "Reactor Overclock", desc: "Score ≥95% in a single day", icon: "☢️" },
    { id: "phoenix_salvage", name: "Slip-Recovery Phoenix", desc: "Trigger & win 3 Calibration Recovery windows", icon: "🦅" },
    { id: "deep_100", name: "Centurion Focus", desc: "Accumulate 100 minutes in Zen Focus Studio", icon: "🎯" },
    { id: "deep_1000", name: "1,000-Min Monolith", desc: "Accumulate 1,000 minutes of pure deep work", icon: "🏛️" },
    { id: "urge_slayer_5", name: "Impulse Firewall", desc: "Defeat 5 urges with the 10-second Urge Breaker", icon: "🧱" },
    { id: "urge_slayer_25", name: "Dopamine Sovereign", desc: "Defeat 25 urges without relapsing", icon: "👑" },
    { id: "phone_monk", name: "Thermal Discipline", desc: "Stay under 50% of daily phone cap on a Good Day", icon: "📵" },
    { id: "sm2_scholar", name: "Memory Architect", desc: "Review 20 SM-2 spaced repetition cards", icon: "🧠" },
    { id: "pow_shipper", name: "Artifact Shipper", desc: "Log 5 Proof-of-Work deliverables", icon: "🚀" },
    { id: "shield_banker", name: "Cryo-Vault Maxed", desc: "Hold 3 or more banked Cryo-Shields simultaneously", icon: "❄️" },
    { id: "rank_sovereign", name: "Sovereign Tier", desc: "Reach Level 7 Sovereign rank (9,200+ XP)", icon: "🌌" }
  ];

  /* 24 Classical & Cinematic Web Audio Motif Definitions */
  const ALARM_MOTIFS = [
    { id: "bach_prelude", name: "01 · Bach — Cello Suite No.1 Prelude", wave: "triangle", tempo: 145, notes: [130.81, 196.0, 329.63, 293.66, 329.63, 196.0, 329.63, 196.0, 130.81, 220.0, 349.23, 329.63, 349.23, 220.0, 349.23, 220.0] },
    { id: "bach_toccata", name: "02 · Bach — Toccata in D Minor", wave: "sawtooth", tempo: 170, notes: [440.0, 392.0, 440.0, 0, 392.0, 349.23, 329.63, 293.66, 277.18, 293.66, 0, 146.83] },
    { id: "debussy_clair", name: "03 · Debussy — Clair de Lune Arpeggio", wave: "sine", tempo: 260, notes: [349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 349.23, 329.63, 392.0, 493.88, 587.33] },
    { id: "chopin_nocturne", name: "04 · Chopin — Nocturne Op.9 No.2", wave: "sine", tempo: 240, notes: [392.0, 659.25, 587.33, 659.25, 587.33, 523.25, 493.88, 523.25, 440.0, 392.0, 329.63, 392.0] },
    { id: "chopin_raindrop", name: "05 · Chopin — Raindrop Pulse", wave: "triangle", tempo: 210, notes: [415.3, 415.3, 415.3, 466.16, 415.3, 369.99, 415.3, 415.3, 523.25, 466.16, 415.3, 369.99] },
    { id: "rach_prelude", name: "06 · Rachmaninoff — C# Minor Bell", wave: "sawtooth", tempo: 280, notes: [220.0, 207.65, 138.59, 0, 138.59, 164.81, 207.65, 220.0, 207.65, 138.59] },
    { id: "rach_concerto2", name: "07 · Rachmaninoff — Piano Concerto No.2", wave: "triangle", tempo: 230, notes: [261.63, 311.13, 392.0, 466.16, 523.25, 466.16, 392.0, 349.23, 311.13, 293.66, 261.63] },
    { id: "tchaik_swan", name: "08 · Tchaikovsky — Swan Lake Theme", wave: "triangle", tempo: 235, notes: [329.63, 220.0, 246.94, 261.63, 293.66, 329.63, 261.63, 329.63, 261.63, 329.63, 220.0, 261.63, 220.0, 174.61, 261.63, 220.0] },
    { id: "tchaik_sugar", name: "09 · Tchaikovsky — Sugar Plum Celesta", wave: "sine", tempo: 155, notes: [659.25, 523.25, 659.25, 493.88, 523.25, 440.0, 392.0, 369.99, 392.0, 329.63, 392.0, 261.63] },
    { id: "einaudi_nuvole", name: "10 · Einaudi — Nuvole Bianche Flow", wave: "sine", tempo: 185, notes: [349.23, 415.3, 523.25, 622.25, 523.25, 415.3, 311.13, 392.0, 466.16, 622.25, 466.16, 392.0] },
    { id: "einaudi_experience", name: "11 · Einaudi — Experience Rising", wave: "triangle", tempo: 140, notes: [277.18, 329.63, 415.3, 493.88, 554.37, 493.88, 415.3, 329.63, 293.66, 369.99, 440.0, 554.37] },
    { id: "zimmer_time", name: "12 · Zimmer — Time Horizon Swell", wave: "triangle", tempo: 270, notes: [220.0, 329.63, 261.63, 329.63, 196.0, 293.66, 246.94, 293.66, 174.61, 261.63, 220.0, 261.63] },
    { id: "zimmer_interstellar", name: "13 · Zimmer — Organ Pulse", wave: "sawtooth", tempo: 220, notes: [440.0, 659.25, 440.0, 659.25, 493.88, 659.25, 493.88, 659.25, 523.25, 659.25, 523.25, 659.25] },
    { id: "satie_gymno", name: "14 · Satie — Gymnopédie No.1", wave: "sine", tempo: 310, notes: [369.99, 440.0, 392.0, 369.99, 277.18, 246.94, 277.18, 293.66, 220.0] },
    { id: "glass_meta", name: "15 · Philip Glass — Metamorphosis", wave: "triangle", tempo: 165, notes: [329.63, 493.88, 329.63, 493.88, 349.23, 493.88, 349.23, 493.88, 392.0, 493.88, 392.0, 493.88] },
    { id: "richter_november", name: "16 · Max Richter — November Surge", wave: "sawtooth", tempo: 150, notes: [293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 349.23, 329.63, 392.0, 493.88, 587.33, 659.25] },
    { id: "beethoven_moonlight", name: "17 · Beethoven — Moonlight Sonata", wave: "sine", tempo: 215, notes: [207.65, 277.18, 329.63, 207.65, 277.18, 329.63, 207.65, 277.18, 329.63, 220.0, 277.18, 329.63] },
    { id: "beethoven_ode", name: "18 · Beethoven — Ode to Victory", wave: "triangle", tempo: 190, notes: [329.63, 329.63, 349.23, 392.0, 392.0, 349.23, 329.63, 293.66, 261.63, 261.63, 293.66, 329.63] },
    { id: "vivaldi_winter", name: "19 · Vivaldi — Winter Allegro", wave: "sawtooth", tempo: 125, notes: [523.25, 523.25, 523.25, 523.25, 493.88, 493.88, 493.88, 493.88, 554.37, 554.37, 554.37, 554.37, 523.25, 493.88, 466.16, 440.0] },
    { id: "mozart_turkish", name: "20 · Mozart — Rondo Alla Turca", wave: "triangle", tempo: 135, notes: [493.88, 440.0, 415.3, 440.0, 523.25, 0, 587.33, 523.25, 493.88, 523.25, 659.25, 0] },
    { id: "pachelbel_canon", name: "21 · Pachelbel — Canon in D", wave: "sine", tempo: 225, notes: [587.33, 440.0, 493.88, 369.99, 392.0, 293.66, 392.0, 440.0] },
    { id: "grieg_morning", name: "22 · Grieg — Morning Mood", wave: "sine", tempo: 205, notes: [659.25, 554.37, 493.88, 440.0, 493.88, 554.37, 659.25, 554.37, 493.88, 440.0, 493.88, 554.37] },
    { id: "grieg_hall", name: "23 · Grieg — Mountain King Escalation", wave: "sawtooth", tempo: 145, notes: [246.94, 277.18, 293.66, 329.63, 369.99, 293.66, 369.99, 349.23, 277.18, 349.23, 329.63, 261.63, 329.63] },
    { id: "titanium_reactor", name: "24 · Titanium OS — Reactor Ignition", wave: "square", tempo: 130, notes: [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 0, 783.99, 1046.5] }
  ];

  /* Universal & High-Output 20-Slot Schedule Modes */
  const DEFAULT_MODES = {
    holiday_grind: {
      id: "holiday_grind",
      name: "Holiday Deep Grind (20 Slots)",
      builtIn: true,
      description: "Maximum output 20-slot execution protocol for holidays, self-study & shipping.",
      slots: [
        { id: "hg_01", start: "05:30", end: "06:00", title: "Wake, Cold Water & Zero-Phone Sunlight", category: "Routine/Fuel", points: 15, minViable: "Wake on alarm + 500ml water" },
        { id: "hg_02", start: "06:00", end: "06:45", title: "Physical Conditioning / Mobility / Run", category: "Health/Body", points: 20, minViable: "15m stretching or pushups" },
        { id: "hg_03", start: "06:45", end: "07:15", title: "Shower & High-Protein Morning Fuel", category: "Routine/Fuel", points: 10, minViable: "Clean fuel + hydration" },
        { id: "hg_04", start: "07:15", end: "08:45", title: "Deep Block I: Core DSA / Algorithms", category: "Study/DSA", points: 35, minViable: "Solve 1 easy/medium problem" },
        { id: "hg_05", start: "08:45", end: "09:00", title: "Neural Decompression & Eye Rest", category: "Recovery/Sleep", points: 10, minViable: "5m away from screens" },
        { id: "hg_06", start: "09:00", end: "10:30", title: "Deep Block II: Core Engineering / CS Subject", category: "Study/DSA", points: 35, minViable: "25m lecture + notes" },
        { id: "hg_07", start: "10:30", end: "11:00", title: "SM-2 Flashcard Recall & Error Log", category: "Study/DSA", points: 20, minViable: "Review 5 due cards" },
        { id: "hg_08", start: "11:00", end: "12:30", title: "Deep Block III: Project Build / Code Shipping", category: "Deep Work", points: 35, minViable: "1 clean git commit" },
        { id: "hg_09", start: "12:30", end: "13:30", title: "Lunch & Midday Walk", category: "Routine/Fuel", points: 10, minViable: "Balanced lunch" },
        { id: "hg_10", start: "13:30", end: "14:15", title: "NSDR / Power Nap / Nervous System Reset", category: "Recovery/Sleep", points: 15, minViable: "10m Box Breathing" },
        { id: "hg_11", start: "14:15", end: "15:45", title: "Deep Block IV: Problem Solving / Mock Drills", category: "Study/DSA", points: 30, minViable: "30m timed practice" },
        { id: "hg_12", start: "15:45", end: "16:15", title: "Hydration & Snack Reset", category: "Routine/Fuel", points: 10, minViable: "Water + protein snack" },
        { id: "hg_13", start: "16:15", end: "17:45", title: "Deep Block V: System Design / Portfolio Polish", category: "Deep Work", points: 30, minViable: "Read 1 architecture doc" },
        { id: "hg_14", start: "17:45", end: "18:45", title: "Evening Strength / Outdoor Sport", category: "Health/Body", points: 20, minViable: "20m brisk walk" },
        { id: "hg_15", start: "18:45", end: "19:30", title: "Dinner & Family / Social Disconnect", category: "Routine/Fuel", points: 10, minViable: "Screen-free meal" },
        { id: "hg_16", start: "19:30", end: "20:45", title: "Deep Block VI: Revision & Weak-Spot Patching", category: "Study/DSA", points: 25, minViable: "Review today's notes" },
        { id: "hg_17", start: "20:45", end: "21:15", title: "Technical Reading / Open Library E-Book", category: "Deep Work", points: 15, minViable: "Read 5 pages" },
        { id: "hg_18", start: "21:15", end: "21:45", title: "Comeback OS Telemetry Audit & Proof-of-Work", category: "Routine/Fuel", points: 20, minViable: "Log daily score & win" },
        { id: "hg_19", start: "21:45", end: "22:15", title: "Tomorrow Slot Prep & Phone Docked Outside Bed", category: "Recovery/Sleep", points: 15, minViable: "Charge phone away from bed" },
        { id: "hg_20", start: "22:15", end: "05:30", title: "Lights Out · 7h15m Sleep Recovery Window", category: "Recovery/Sleep", points: 20, minViable: "In bed by 22:30" }
      ]
    },
    campus_mode: {
      id: "campus_mode",
      name: "College / Campus Mode (20 Slots)",
      builtIn: true,
      description: "Engineered around classes, labs, commute gaps & high-leverage evening execution.",
      slots: [
        { id: "cm_01", start: "06:00", end: "06:30", title: "Wake, Hydrate & Morning Mobility", category: "Routine/Fuel", points: 15, minViable: "Wake + 500ml water" },
        { id: "cm_02", start: "06:30", end: "07:45", title: "Dawn Golden Hour: 1 DSA Problem Before Campus", category: "Study/DSA", points: 35, minViable: "15m problem analysis" },
        { id: "cm_03", start: "07:45", end: "08:30", title: "Breakfast, Pack Kit & Campus Transit", category: "Routine/Fuel", points: 10, minViable: "Ready on time" },
        { id: "cm_04", start: "08:30", end: "09:30", title: "Lecture Block 1 — Active Cornell Notes", category: "Study/DSA", points: 15, minViable: "Attend & capture key points" },
        { id: "cm_05", start: "09:30", end: "10:30", title: "Lecture Block 2 — Zero Doomscroll Policy", category: "Study/DSA", points: 15, minViable: "Stay present" },
        { id: "cm_06", start: "10:30", end: "11:00", title: "Break Micro-Sprint: 10 SM-2 Flashcards", category: "Study/DSA", points: 20, minViable: "5 SM-2 cards" },
        { id: "cm_07", start: "11:00", end: "12:30", title: "Lab / Practical Execution Session", category: "Deep Work", points: 25, minViable: "Complete lab task" },
        { id: "cm_08", start: "12:30", end: "13:30", title: "Campus Lunch & Sunlight Reset", category: "Routine/Fuel", points: 10, minViable: "Nutritious lunch" },
        { id: "cm_09", start: "13:30", end: "15:00", title: "Afternoon Seminar / Library Deep Work", category: "Deep Work", points: 25, minViable: "30m focused reading" },
        { id: "cm_10", start: "15:00", end: "16:30", title: "Free Period Stealth Coding / Assignment Clear", category: "Study/DSA", points: 30, minViable: "Clear 1 pending task" },
        { id: "cm_11", start: "16:30", end: "17:15", title: "Return Transit (Audio Lecture / Podcast)", category: "Routine/Fuel", points: 10, minViable: "Zero mindless reels" },
        { id: "cm_12", start: "17:15", end: "18:15", title: "Gym / Calisthenics / Campus Run", category: "Health/Body", points: 25, minViable: "20m workout" },
        { id: "cm_13", start: "18:15", end: "19:00", title: "Shower & Evening Fuel", category: "Routine/Fuel", points: 10, minViable: "Refresh & refuel" },
        { id: "cm_14", start: "19:00", end: "20:30", title: "Evening Deep Work I: Competitive Coding / DSA", category: "Study/DSA", points: 35, minViable: "Solve 1 problem" },
        { id: "cm_15", start: "20:30", end: "21:15", title: "Dinner & Recharge", category: "Routine/Fuel", points: 10, minViable: "Dinner" },
        { id: "cm_16", start: "21:15", end: "22:30", title: "Evening Deep Work II: Real-World Project Build", category: "Deep Work", points: 35, minViable: "20m code progress" },
        { id: "cm_17", start: "22:30", end: "23:00", title: "Next-Day Lecture Prep & SM-2 Sync", category: "Study/DSA", points: 15, minViable: "Review tomorrow's agenda" },
        { id: "cm_18", start: "23:00", end: "23:20", title: "Comeback OS Score Check & Proof-of-Work", category: "Routine/Fuel", points: 15, minViable: "Log daily score" },
        { id: "cm_19", start: "23:20", end: "23:45", title: "Wind Down & Phone Charging Station", category: "Recovery/Sleep", points: 15, minViable: "Screens off" },
        { id: "cm_20", start: "23:45", end: "06:00", title: "Lights Out · Deep Sleep Recovery", category: "Recovery/Sleep", points: 20, minViable: "Sleep before midnight" }
      ]
    },
    exam_sprint: {
      id: "exam_sprint",
      name: "Exam / OA Crunch Sprint",
      builtIn: true,
      description: "High-intensity mock exams, active recall & rapid weak-topic elimination.",
      slots: [
        { id: "ex_01", start: "06:00", end: "06:30", title: "Wake, Hydrate & Formula Recall Warmup", category: "Routine/Fuel", points: 15, minViable: "Review 1 formula sheet" },
        { id: "ex_02", start: "06:30", end: "08:30", title: "Sprint 1: High-Weightage Syllabus Mastery", category: "Study/DSA", points: 40, minViable: "45m focused study" },
        { id: "ex_03", start: "08:30", end: "09:15", title: "Breakfast & Active Walk", category: "Routine/Fuel", points: 10, minViable: "Fuel up" },
        { id: "ex_04", start: "09:15", end: "12:15", title: "Full-Length Timed Mock Exam / OA Simulation", category: "Deep Work", points: 50, minViable: "60m timed test" },
        { id: "ex_05", start: "12:15", end: "13:30", title: "Lunch & Cognitive Recovery", category: "Recovery/Sleep", points: 15, minViable: "Rest eyes & eat" },
        { id: "ex_06", start: "13:30", end: "15:30", title: "Mock Post-Mortem & Mistake Log Analysis", category: "Study/DSA", points: 40, minViable: "Analyze top 5 errors" },
        { id: "ex_07", start: "15:30", end: "16:30", title: "SM-2 Spaced Repetition Blitz", category: "Study/DSA", points: 25, minViable: "Clear due queue" },
        { id: "ex_08", start: "16:30", end: "17:30", title: "Workout & Oxygenation Reset", category: "Health/Body", points: 20, minViable: "20m movement" },
        { id: "ex_09", start: "17:30", end: "19:30", title: "Sprint 2: Past-Year Questions & Speed Drills", category: "Study/DSA", points: 35, minViable: "10 PYQs" },
        { id: "ex_10", start: "19:30", end: "20:30", title: "Dinner & Family Reset", category: "Routine/Fuel", points: 10, minViable: "Dinner" },
        { id: "ex_11", start: "20:30", end: "22:00", title: "Rapid Revision & Memory Consolidation", category: "Study/DSA", points: 30, minViable: "30m summary review" },
        { id: "ex_12", start: "22:00", end: "06:00", title: "Strict 8-Hour Memory Consolidation Sleep", category: "Recovery/Sleep", points: 25, minViable: "Lights out by 22:30" }
      ]
    },
    recovery_reset: {
      id: "recovery_reset",
      name: "Recovery / Minimum-Viable Reset",
      builtIn: true,
      description: "Anti-burnout & sick-day shield protocol. Half-load targets keep your streak alive.",
      slots: [
        { id: "rc_01", start: "07:30", end: "08:30", title: "Gentle Wake, Hydration & Sunlight", category: "Routine/Fuel", points: 20, minViable: "Drink 500ml water" },
        { id: "rc_02", start: "08:30", end: "09:15", title: "4-7-8 Nervous System Breathing & Mobility", category: "Health/Body", points: 25, minViable: "5m guided breathing" },
        { id: "rc_03", start: "10:00", end: "10:45", title: "Minimum-Viable Focus: 1 Small Problem / 10 Pages", category: "Study/DSA", points: 35, minViable: "15m low-friction review" },
        { id: "rc_04", start: "12:30", end: "14:00", title: "Clean Nutrition & Guilt-Free Rest", category: "Recovery/Sleep", points: 20, minViable: "Healthy meal" },
        { id: "rc_05", start: "16:00", end: "16:30", title: "SM-2 Maintenance (5 Cards Only)", category: "Study/DSA", points: 25, minViable: "Review 3 cards" },
        { id: "rc_06", start: "18:00", end: "18:45", title: "Slow Sunset Walk (No Audio / No Phone)", category: "Health/Body", points: 25, minViable: "15m outdoor walk" },
        { id: "rc_07", start: "21:00", end: "21:30", title: "Telemetry Check-In & Tomorrow Calibration", category: "Routine/Fuel", points: 25, minViable: "Log status" },
        { id: "rc_08", start: "21:30", end: "07:00", title: "Early Deep Sleep Restoration", category: "Recovery/Sleep", points: 25, minViable: "In bed by 22:00" }
      ]
    }
  };

  /* Knowledge Cartridges (Global CS, STEM & Offline Playbooks) */
  const KNOWLEDGE_CARTRIDGES = [
    { id: "k_striver", cat: "cs", title: "Striver's A2Z DSA Sheet & Graph Series", source: "takeUforward", url: "https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2/", desc: "450+ structured DSA problems from arrays to dynamic programming & graphs." },
    { id: "k_neetcode", cat: "cs", title: "NeetCode 150 & System Design Roadmap", source: "NeetCode", url: "https://neetcode.io/roadmap", desc: "Pattern-based LeetCode mastery with visual complexity breakdowns." },
    { id: "k_cs50", cat: "cs", title: "Harvard CS50x — Computer Science Foundations", source: "Harvard OCW", url: "https://cs50.harvard.edu/x/", desc: "C, memory, algorithms, Python, SQL & full-stack engineering fundamentals." },
    { id: "k_mit_ocw", cat: "cs", title: "MIT 6.006 — Introduction to Algorithms", source: "MIT OpenCourseWare", url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/", desc: "Rigorous asymptotic analysis, trees, hashing, shortest paths & DP." },
    { id: "k_sysdesign", cat: "cs", title: "System Design Primer (Distributed Architecture)", source: "GitHub Open Source", url: "https://github.com/donnemartin/system-design-primer", desc: "Load balancers, sharding, CAP theorem, caching & scale interviews." },
    { id: "k_gate", cat: "cs", title: "Gate Smashers & Abdul Bari Core CS", source: "OS / DBMS / CN", url: "https://www.youtube.com/@GateSmashers", desc: "Crystal-clear Operating Systems, DBMS, Computer Networks & Compiler Design." },
    { id: "k_3b1b", cat: "stem", title: "3Blue1Brown — Essence of Linear Algebra & Calculus", source: "Visual Math", url: "https://www.3blue1brown.com/", desc: "Geometric intuition behind eigenvalues, neural nets & multivariable calculus." },
    { id: "k_karpathy", cat: "stem", title: "Andrej Karpathy — Neural Networks: Zero to Hero", source: "AI / Deep Learning", url: "https://karpathy.ai/zero-to-hero.html", desc: "Build micrograd, makemore, and GPT transformers from scratch in Python." },
    { id: "k_openstax", cat: "stem", title: "OpenStax Peer-Reviewed STEM Textbooks", source: "Rice University", url: "https://openstax.org/subjects", desc: "100% free university physics, calculus, biology, chemistry & economics books." },
    { id: "pb_dopamine", cat: "playbooks", title: "Playbook: Dopamine Resensitization Protocol", source: "Offline Mental Model", offlineBody: "1. High-stimulus cheap dopamine (short-form feeds, constant notifications) downregulates D2 receptors, making hard coding/study feel physically painful.\n2. Rule: Zero recreational screen in the first 60 minutes after waking.\n3. When an urge hits, trigger the 10-Second Urge Breaker: stillness breaks the cue-craving loop before motor action fires.", desc: "How to restore baseline focus drive within 72 hours by eliminating cheap morning spikes." },
    { id: "pb_flowtime", cat: "playbooks", title: "Playbook: Flowtime Physics vs. Rigid Pomodoro", source: "Offline Mental Model", offlineBody: "1. Never interrupt peak cognitive flow just because a 25-minute bell rang.\n2. Use Flowtime Open mode: work until natural cognitive fatigue hits, then take Earned Break = Focused Minutes ÷ 5.\n3. Park every random thought in the Distraction Park inbox in <2 seconds so working memory stays 100% devoted to the problem.", desc: "Protect deep problem-solving flow states while earning proportional recovery breaks." },
    { id: "pb_fsrs", cat: "playbooks", title: "Playbook: Active Recall & SM-2 Spacing Curve", source: "Offline Mental Model", offlineBody: "1. Re-reading notes creates an illusion of competence; retrieval under friction builds myelin.\n2. Rate cards honestly: Again (1) resets interval to 1 day; Hard (2) tightens ease; Good (3) multiplies by Ease Factor (~2.5x); Easy (4) accelerates mastery.\n3. Convert every failed mock question or bug fix into an atomic SM-2 card immediately.", desc: "Mathematical memory retention system for algorithms, formulas, and medical/technical facts." }
  ];

  const OPPORTUNITIES_RADAR = [
    { id: "op_gsoc", region: "Global", title: "Google Summer of Code (GSoC)", org: "Google Open Source", url: "https://summerofcode.withgoogle.com/", desc: "Paid global open-source software engineering mentorship with 180+ organizations." },
    { id: "op_lfx", region: "Global", title: "LFX Mentorship (Linux Foundation / CNCF)", org: "Linux Foundation", url: "https://mentorship.lfx.linuxfoundation.org/", desc: "Quarterly paid cloud-native, Kubernetes, kernel & Rust engineering mentorships." },
    { id: "op_mlh", region: "Global", title: "Major League Hacking (MLH) & Devpost", org: "Global Hackathons", url: "https://devpost.com/hackathons", desc: "Weekend global & online hackathons to build shipped Proof-of-Work artifacts." },
    { id: "op_unstop", region: "India", title: "Unstop — Hiring Challenges & Hackathons", org: "India Tech & CRT", url: "https://unstop.com/competitions", desc: "Flipkart GRID, Tata Imagination, Adobe, Wells Fargo & campus hiring challenges." },
    { id: "op_sih", region: "India", title: "Smart India Hackathon (SIH)", org: "Govt. of India", url: "https://www.sih.gov.in/", desc: "National 36-hour product engineering hackathon solving real ministry & industry statements." },
    { id: "op_yc", region: "Global", title: "Y Combinator Work at a Startup", org: "YC Engineering", url: "https://www.workatastartup.com/", desc: "Direct engineering & founding intern roles at high-velocity YC startups." }
  ];

  const DEFAULT_FLASHCARDS = [
    { id: "fc_1", subject: "DSA", isCode: false, front: "What is the time & space complexity of Dijkstra's Algorithm using a Binary Min-Heap?", back: "Time: O((V + E) log V)\nSpace: O(V + E) for adjacency list + distance array + priority queue.", interval: 1, repetition: 0, easeFactor: 2.5, dueDate: "2020-01-01" },
    { id: "fc_2", subject: "System Design", isCode: false, front: "Explain the CAP Theorem in distributed systems.", back: "During a network Partition (P), a distributed data store must choose between Consistency (C — every read receives the most recent write) and Availability (A — every request receives a non-error response).", interval: 1, repetition: 0, easeFactor: 2.5, dueDate: "2020-01-01" },
    { id: "fc_3", subject: "DSA", isCode: true, front: "Write the iterative binary search loop invariant to avoid infinite loops.", back: "while (lo <= hi) {\n  const mid = lo + ((hi - lo) >> 1);\n  if (arr[mid] === target) return mid;\n  if (arr[mid] < target) lo = mid + 1;\n  else hi = mid - 1;\n}", interval: 1, repetition: 0, easeFactor: 2.5, dueDate: "2020-01-01" }
  ];

  global.ComebackData = {
    RANKS,
    BADGES,
    ALARM_MOTIFS,
    DEFAULT_MODES,
    KNOWLEDGE_CARTRIDGES,
    OPPORTUNITIES_RADAR,
    DEFAULT_FLASHCARDS
  };
})(window);
