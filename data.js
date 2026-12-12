/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — data.js
   Static Knowledge Banks, Built-in 20-Session College Mode, Built-in
   20-Session Study/Holiday Mode, Custom N-Session Seed Templates (17/22/30),
   20 Classical & Cinematic Web Audio Alarm Motifs, Crystalline Rank Ladder,
   16 Mastery Badges, SM-2 DSA/Java/CS Recall Decks, Offline CS Cartridges &
   Indian Engineering Student Opportunities Radar
   ========================================================================== */

(function (global) {
  "use strict";

  const COMEBACK_DATA = {};

  /* ========================================================================
     1. BUILT-IN SCHEDULE 1: COLLEGE MODE (EXACTLY 20 SESSIONS -> 50 PTS EACH)
     ======================================================================== */
  COMEBACK_DATA.BUILT_IN_SCHEDULES = {
    college_20: {
      id: "college_20",
      name: "College Mode (20 Sessions)",
      archetype: "college",
      builtin: true,
      description:
        "Full campus & commute execution routine: 05:30 wake protocol, morning DSA sprint, campus lectures, lab execution, evening revision & sleep lock.",
      slots: [
        { id: "col_01", start: "05:30", end: "05:50", title: "Wake Protocol, Cold Water & Bed Reset", cat: "Health & Mind", weight: 1, minViable: "Drink 500ml water + zero phone for 15 mins" },
        { id: "col_02", start: "05:50", end: "06:15", title: "Morning Mobility, Breathwork & Sunlight", cat: "Health & Mind", weight: 1, minViable: "5 mins joint mobility + 10 box breaths" },
        { id: "col_03", start: "06:15", end: "07:15", title: "Prime DSA Sprint (2 Core Problems)", cat: "DSA & Coding", weight: 1, minViable: "Solve 1 medium problem + trace complexity" },
        { id: "col_04", start: "07:15", end: "07:55", title: "Revision Flashcards & Formula Recall", cat: "Core Academics", weight: 1, minViable: "Clear 12 due SM-2 cards" },
        { id: "col_05", start: "07:55", end: "08:40", title: "Fuel Breakfast, Bag Check & Hydration", cat: "Recovery & Logistics", weight: 1, minViable: "Protein breakfast + pack charger/notes" },
        { id: "col_06", start: "08:40", end: "09:20", title: "Campus Commute Audio / Concept Review", cat: "Core Academics", weight: 1, minViable: "Listen to technical audio or review cheatsheet" },
        { id: "col_07", start: "09:20", end: "10:20", title: "Morning Lecture Block I — Active Notes", cat: "Core Academics", weight: 1, minViable: "Write structured Cornell notes, zero scrolling" },
        { id: "col_08", start: "10:20", end: "11:20", title: "Morning Lecture Block II — Core Concepts", cat: "Core Academics", weight: 1, minViable: "Capture 3 key exam takeaways" },
        { id: "col_09", start: "11:20", end: "12:20", title: "Practical Lab / Tutorial Execution", cat: "System Build", weight: 1, minViable: "Complete lab code/circuit before leaving bench" },
        { id: "col_10", start: "12:20", end: "13:15", title: "Midday Lunch & Screen-Free Decompression", cat: "Recovery & Logistics", weight: 1, minViable: "Eat mindfully + 10-min walk outdoors" },
        { id: "col_11", start: "13:15", end: "14:15", title: "Afternoon Lecture Block III", cat: "Core Academics", weight: 1, minViable: "Stay engaged + mark unclear topics" },
        { id: "col_12", start: "14:15", end: "15:15", title: "Afternoon Lab / Library Problem Drill", cat: "DSA & Coding", weight: 1, minViable: "Solve 1 timed problem in library/lab" },
        { id: "col_13", start: "15:15", end: "16:15", title: "Campus Gap / Project Repository Commit", cat: "System Build", weight: 1, minViable: "Push 1 clean Git commit or update README" },
        { id: "col_14", start: "16:15", end: "17:00", title: "Return Commute & Mental Transition", cat: "Recovery & Logistics", weight: 1, minViable: "Decompress without short-form video feeds" },
        { id: "col_15", start: "17:00", end: "17:50", title: "Physical Training / Strength / Cardio", cat: "Health & Mind", weight: 1, minViable: "25 mins bodyweight circuit or brisk run" },
        { id: "col_16", start: "17:50", end: "18:30", title: "Cold Shower, Snack & Energy Reset", cat: "Recovery & Logistics", weight: 1, minViable: "Shower + hydrate before evening study" },
        { id: "col_17", start: "18:30", end: "20:00", title: "Evening Deep Work — DSA & Backend Engineering", cat: "DSA & Coding", weight: 1, minViable: "60 mins uninterrupted Zen Studio sprint" },
        { id: "col_18", start: "20:00", end: "20:45", title: "Dinner & Family / Peer Check-In", cat: "Recovery & Logistics", weight: 1, minViable: "Balanced dinner away from desk" },
        { id: "col_19", start: "20:45", end: "22:00", title: "University Syllabus Consolidation & Assignments", cat: "Core Academics", weight: 1, minViable: "Finish pending record/assignment section" },
        { id: "col_20", start: "22:00", end: "22:45", title: "Tomorrow Prep, Phone Dock & Sleep Lock", cat: "Health & Mind", weight: 1, minViable: "Log debrief + place phone outside bed reach" }
      ]
    },

    /* ======================================================================
       2. BUILT-IN SCHEDULE 2: STUDY / HOLIDAY MODE (20 SESSIONS -> 50 PTS)
       ====================================================================== */
    study_holiday_20: {
      id: "study_holiday_20",
      name: "Study / Holiday Mode (20 Sessions)",
      archetype: "holiday",
      builtin: true,
      description:
        "High-output self-study & holiday sprint: multi-block DSA/system engineering, timed problem sets, mock drills, SM-2 recall & physical recovery.",
      slots: [
        { id: "hol_01", start: "06:00", end: "06:25", title: "Zero-Phone Wakeup, Hydration & Sunlight", cat: "Health & Mind", weight: 1, minViable: "500ml water + 5 mins morning sunlight" },
        { id: "hol_02", start: "06:25", end: "07:00", title: "Morning Breathwork, Mobility & Intentions", cat: "Health & Mind", weight: 1, minViable: "4 cycles box breathing + write top 3 targets" },
        { id: "hol_03", start: "07:00", end: "08:15", title: "Deep Block 1 — Core DSA Patterns & Trees/Graphs", cat: "DSA & Coding", weight: 1, minViable: "Solve 2 pattern problems without editorial" },
        { id: "hol_04", start: "08:15", end: "09:00", title: "High-Protein Breakfast & Walk", cat: "Recovery & Logistics", weight: 1, minViable: "Nutritious meal + zero doomscrolling" },
        { id: "hol_05", start: "09:00", end: "10:15", title: "Deep Block 2 — Java / Backend Architecture", cat: "System Build", weight: 1, minViable: "Build & test 1 service module or API route" },
        { id: "hol_06", start: "10:15", end: "10:35", title: "Eye Rest, Stretch & Hydration Break", cat: "Recovery & Logistics", weight: 1, minViable: "20-20-20 vision reset + 15 squats" },
        { id: "hol_07", start: "10:35", end: "11:50", title: "Deep Block 3 — CS Core (OS / DBMS / CN)", cat: "Core Academics", weight: 1, minViable: "Master 1 core chapter + annotate diagrams" },
        { id: "hol_08", start: "11:50", end: "12:35", title: "SM-2 Active Recall & Weak-Spot Repair", cat: "Core Academics", weight: 1, minViable: "Clear full SM-2 due deck + add 3 new cards" },
        { id: "hol_09", start: "12:35", end: "13:35", title: "Lunch & Offline Power Rest", cat: "Recovery & Logistics", weight: 1, minViable: "Eat clean + 20-min NSDR / eyes closed" },
        { id: "hol_10", start: "13:35", end: "14:50", title: "Deep Block 4 — Timed Contest / Mock Problem Set", cat: "DSA & Coding", weight: 1, minViable: "Run 60-min Exam Mode drill in Zen Studio" },
        { id: "hol_11", start: "14:50", end: "15:35", title: "Upsolving & Complexity Optimization", cat: "DSA & Coding", weight: 1, minViable: "Optimize time/space complexity of 1 solution" },
        { id: "hol_12", start: "15:35", end: "16:15", title: "Afternoon Reset, Tea & Reading", cat: "Recovery & Logistics", weight: 1, minViable: "Read 10 pages technical book/documentation" },
        { id: "hol_13", start: "16:15", end: "17:30", title: "Deep Block 5 — Flagship Project Build & Git Ship", cat: "System Build", weight: 1, minViable: "Ship working feature + commit Proof-of-Work" },
        { id: "hol_14", start: "17:30", end: "18:30", title: "Athletic Workout / Running / Strength", cat: "Health & Mind", weight: 1, minViable: "40 mins vigorous training + stretch" },
        { id: "hol_15", start: "18:30", end: "19:15", title: "Cold Shower & Recovery Fuel", cat: "Recovery & Logistics", weight: 1, minViable: "Refresh + hydrate" },
        { id: "hol_16", start: "19:15", end: "20:15", title: "Deep Block 6 — System Design / Aptitude Drill", cat: "Core Academics", weight: 1, minViable: "Solve 20 quantitative/aptitude problems" },
        { id: "hol_17", start: "20:15", end: "21:00", title: "Dinner & Social / Family Time", cat: "Recovery & Logistics", weight: 1, minViable: "Device-free dinner conversation" },
        { id: "hol_18", start: "21:00", end: "21:50", title: "Evening Error-Log Review & Code Refactor", cat: "DSA & Coding", weight: 1, minViable: "Re-code today's toughest bug from scratch" },
        { id: "hol_19", start: "21:50", end: "22:25", title: "Daily Telemetry Debrief & Receipt Audit", cat: "Health & Mind", weight: 1, minViable: "Save operator debrief note + check phone cap" },
        { id: "hol_20", start: "22:25", end: "23:00", title: "Blue-Light Cutoff & Sleep Architecture Lock", cat: "Health & Mind", weight: 1, minViable: "Phone on charger across room by 23:00" }
      ]
    }
  };

  /* ========================================================================
     3. CUSTOM N-SESSION GENERATOR SEED TEMPLATES (17, 22, 30 SESSIONS)
     ======================================================================== */
  COMEBACK_DATA.generateTemplateSlots = function (count) {
    const n = Math.max(2, Math.min(48, Number(count) || 20));
    const startMinutes = 6 * 60; // 06:00
    const endMinutes = 22 * 60 + 30; // 22:30
    const span = Math.floor((endMinutes - startMinutes) / n);
    const categories = [
      "Health & Mind",
      "DSA & Coding",
      "Core Academics",
      "System Build",
      "Recovery & Logistics"
    ];
    const labels = [
      "Morning Hydration & Wake Protocol",
      "Breathwork & Mobility Prime",
      "DSA Pattern Sprint Block",
      "Core CS Theory & Notes",
      "Active Recall SM-2 Deck",
      "System Engineering & Git Commit",
      "Algorithmic Problem Drill",
      "Midday Fuel & Screen Break",
      "Timed Mock / Aptitude Sprint",
      "Project Feature Implementation",
      "Physical Conditioning / Workout",
      "Evening Consolidation & Refactor",
      "Daily Debrief & Sleep Lock"
    ];

    const fmt = (totalM) => {
      const clamped = Math.max(0, Math.min(23 * 60 + 59, totalM));
      const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
      const mm = String(clamped % 60).padStart(2, "0");
      return `${hh}:${mm}`;
    };

    const rows = [];
    for (let i = 0; i < n; i++) {
      const s = startMinutes + i * span;
      const e = i === n - 1 ? endMinutes : startMinutes + (i + 1) * span;
      rows.push({
        id: `tpl_${n}_${i + 1}`,
        start: fmt(s),
        end: fmt(e),
        title: `Session ${i + 1}: ${labels[i % labels.length]}`,
        cat: categories[i % categories.length],
        weight: 1,
        minViable: `Complete core 15-min minimum viable block for Session ${i + 1}`
      });
    }
    return rows;
  };

  /* ========================================================================
     4. 20 CLASSICAL & CINEMATIC WEB AUDIO ALARM MOTIFS
     ======================================================================== */
  COMEBACK_DATA.ALARM_MOTIFS = [
    { id: "beethoven_5", name: "Beethoven — Symphony No. 5 (Fate Motif)", tempo: 108, notes: [392, 392, 392, 311.13, 0, 349.23, 349.23, 349.23, 293.66] },
    { id: "mozart_40", name: "Mozart — Symphony No. 40 in G Minor", tempo: 132, notes: [311.13, 293.66, 293.66, 311.13, 293.66, 293.66, 311.13, 293.66, 293.66, 466.16] },
    { id: "bach_toccata", name: "J.S. Bach — Toccata in D Minor", tempo: 116, notes: [440, 392, 440, 0, 392, 349.23, 329.63, 293.66, 277.18, 293.66] },
    { id: "vivaldi_winter", name: "Vivaldi — Four Seasons: Winter Allegro", tempo: 144, notes: [523.25, 523.25, 523.25, 523.25, 493.88, 493.88, 493.88, 493.88, 523.25, 622.25] },
    { id: "grieg_hall", name: "Grieg — In the Hall of the Mountain King", tempo: 128, notes: [246.94, 277.18, 293.66, 329.63, 369.99, 293.66, 369.99, 349.23, 277.18, 349.23] },
    { id: "chopin_nocturne", name: "Chopin — Nocturne Op. 9 No. 2 Dawn", tempo: 92, notes: [466.16, 783.99, 739.99, 783.99, 698.46, 783.99, 622.25, 466.16] },
    { id: "tchaikovsky_swan", name: "Tchaikovsky — Swan Lake Theme", tempo: 102, notes: [659.25, 440, 493.88, 523.25, 587.33, 659.25, 523.25, 659.25, 523.25] },
    { id: "ode_to_joy", name: "Beethoven — Ode to Joy Brass", tempo: 120, notes: [329.63, 329.63, 349.23, 392, 392, 349.23, 329.63, 293.66, 261.63, 261.63, 293.66, 329.63] },
    { id: "turkish_march", name: "Mozart — Rondo Alla Turca", tempo: 138, notes: [493.88, 440, 415.3, 440, 523.25, 0, 587.33, 523.25, 493.88, 523.25, 659.25] },
    { id: "fur_elise", name: "Beethoven — Für Elise Precision Bell", tempo: 118, notes: [659.25, 622.25, 659.25, 622.25, 659.25, 493.88, 587.33, 523.25, 440] },
    { id: "canon_d", name: "Pachelbel — Canon in D Chimes", tempo: 96, notes: [739.99, 659.25, 587.33, 554.37, 493.88, 440, 493.88, 554.37] },
    { id: "ride_valkyries", name: "Wagner — Ride of the Valkyries", tempo: 136, notes: [293.66, 369.99, 293.66, 369.99, 440, 369.99, 440, 587.33, 440] },
    { id: "carmen_toreador", name: "Bizet — Toreador March", tempo: 126, notes: [392, 440, 392, 329.63, 329.63, 329.63, 293.66, 329.63, 349.23, 293.66] },
    { id: "interstellar_pulse", name: "Cinematic Organ — Time Dilation Pulse", tempo: 110, notes: [440, 659.25, 440, 659.25, 493.88, 659.25, 523.25, 659.25] },
    { id: "inception_brass", name: "Cinematic Sub-Brass — Titanium Wake", tempo: 90, notes: [146.83, 293.66, 440, 587.33, 0, 130.81, 261.63, 392, 523.25] },
    { id: "cyber_arpeggio", name: "Neon Arpeggiator — Reactor Ignition", tempo: 150, notes: [261.63, 329.63, 392, 523.25, 659.25, 783.99, 659.25, 523.25] },
    { id: "zen_singing_bowl", name: "Tibetan Harmonic Singing Bowl", tempo: 76, notes: [432, 648, 864, 0, 528, 792] },
    { id: "naval_quarters", name: "Naval Watch Command Whistle", tempo: 142, notes: [587.33, 880, 587.33, 880, 1174.66, 0, 880, 1174.66] },
    { id: "morning_mood", name: "Grieg — Morning Mood Sunrise", tempo: 100, notes: [659.25, 587.33, 523.25, 587.33, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99] },
    { id: "william_tell", name: "Rossini — William Tell Overture Finale", tempo: 156, notes: [293.66, 293.66, 392, 293.66, 293.66, 392, 293.66, 392, 493.88, 392, 293.66] }
  ];

  /* ========================================================================
     5. CRYSTALLINE RANK LADDER & 16 ACHIEVEMENT BADGES
     ======================================================================== */
  COMEBACK_DATA.RANK_LADDER = [
    { level: 1, name: "Initiate", minXp: 0 },
    { level: 2, name: "Vanguard", minXp: 500 },
    { level: 3, name: "Operator", minXp: 1400 },
    { level: 4, name: "Architect", minXp: 2800 },
    { level: 5, name: "Sentinel", minXp: 4800 },
    { level: 6, name: "Commander", minXp: 7500 },
    { level: 7, name: "Grandmaster", minXp: 11000 },
    { level: 8, name: "Sovereign", minXp: 16000 },
    { level: 9, name: "Titanium Apex", minXp: 23000 }
  ];

  COMEBACK_DATA.BADGES = [
    { id: "b_first_step", title: "Ignition", desc: "Complete your first scheduled session or focus sprint." },
    { id: "b_streak_3", title: "Spark Momentum", desc: "Maintain a 3-day execution streak (≥75% score)." },
    { id: "b_streak_7", title: "Cryo Forged", desc: "Reach a 7-day streak and earn a Cryo Streak Shield." },
    { id: "b_streak_21", title: "Neural Wiring", desc: "Sustain a 21-day streak of disciplined execution." },
    { id: "b_streak_60", title: "Unbreakable", desc: "Reach a 60-day elite streak." },
    { id: "b_perfect_day", title: "1000-Pt Perfection", desc: "Score 950+ normalized points in a single day." },
    { id: "b_focus_60", title: "Deep Diver", desc: "Log 60+ minutes of deep focus in one day." },
    { id: "b_focus_10h", title: "Flow Architect", desc: "Accumulate 10 lifetime hours in Zen Focus Studio." },
    { id: "b_focus_50h", title: "Monk Mode", desc: "Accumulate 50 lifetime hours in Zen Focus Studio." },
    { id: "b_urge_1", title: "Impulse Slayer", desc: "Defeat your first dopamine urge with the 10s Shield." },
    { id: "b_urge_25", title: "Iron Cortex", desc: "Defeat 25 urges without relapsing." },
    { id: "b_pow_1", title: "Artifact Shipper", desc: "Log your first Proof-of-Work artifact." },
    { id: "b_pow_20", title: "Builder Velocity", desc: "Ship 20 verifiable Proof-of-Work artifacts." },
    { id: "b_sm2_25", title: "Memory Palace", desc: "Review 25 SM-2 flashcards." },
    { id: "b_phone_clean", title: "Digital Sovereign", desc: "Stay under your 180-minute phone cap for 7 days." },
    { id: "b_custom_sched", title: "Routine Engineer", desc: "Create and activate a custom N-session schedule." }
  ];

  /* ========================================================================
     6. DEFAULT SM-2 SPACED REPETITION DECK (DSA, JAVA, OS, DBMS, CN)
     ======================================================================== */
  COMEBACK_DATA.DEFAULT_SM2_CARDS = [
    {
      id: "sm2_dsa_1",
      subject: "DSA Graphs",
      isCode: true,
      front: "Dijkstra's Shortest Path: Why does Dijkstra fail on graphs with negative edge weights, and what is its time complexity with a binary min-heap?",
      back: "Greedy assumption breaks because an already-settled vertex can later receive a shorter path via a negative edge. Complexity: O((V + E) log V) using priority_queue / PriorityQueue.",
      reps: 0,
      interval: 0,
      ease: 2.5,
      dueDate: "2000-01-01"
    },
    {
      id: "sm2_dsa_2",
      subject: "DSA Dynamic Programming",
      isCode: true,
      front: "0/1 Knapsack vs Unbounded Knapsack: How does the inner capacity loop direction differ in 1D space-optimized DP?",
      back: "0/1 Knapsack iterates capacity backwards (W down to wt[i]) so each item is used at most once. Unbounded Knapsack iterates forwards (wt[i] up to W) allowing reuse.",
      reps: 0,
      interval: 0,
      ease: 2.5,
      dueDate: "2000-01-01"
    },
    {
      id: "sm2_java_1",
      subject: "Java JVM",
      isCode: false,
      front: "Explain how Java HashMap handles collisions in Java 8+ when a bucket grows large.",
      back: "Buckets start as singly-linked lists. Once a bucket reaches TREEIFY_THRESHOLD (8 nodes) and total capacity >= 64, the linked list converts into a balanced Red-Black Tree, improving worst-case lookup from O(n) to O(log n).",
      reps: 0,
      interval: 0,
      ease: 2.5,
      dueDate: "2000-01-01"
    },
    {
      id: "sm2_os_1",
      subject: "Operating Systems",
      isCode: false,
      front: "What are the 4 necessary Coffman conditions for a Deadlock to occur?",
      back: "1. Mutual Exclusion\n2. Hold and Wait\n3. No Preemption\n4. Circular Wait\nBreaking any single condition prevents deadlock.",
      reps: 0,
      interval: 0,
      ease: 2.5,
      dueDate: "2000-01-01"
    },
    {
      id: "sm2_dbms_1",
      subject: "DBMS & SQL",
      isCode: false,
      front: "What distinguishes BCNF (Boyce-Codd Normal Form) from 3NF?",
      back: "In 3NF, for every non-trivial functional dependency X -> Y, either X is a superkey OR Y is a prime attribute. BCNF removes the second exception: for EVERY non-trivial FD X -> Y, X MUST be a superkey.",
      reps: 0,
      interval: 0,
      ease: 2.5,
      dueDate: "2000-01-01"
    },
    {
      id: "sm2_cn_1",
      subject: "Computer Networks",
      isCode: false,
      front: "Why does TCP use a 3-Way Handshake (SYN, SYN-ACK, ACK) instead of a 2-Way Handshake?",
      back: "To synchronize Initial Sequence Numbers (ISN) in both directions and prevent delayed duplicate SYN packets from opening half-open ghost connections on the server.",
      reps: 0,
      interval: 0,
      ease: 2.5,
      dueDate: "2000-01-01"
    }
  ];

  /* ========================================================================
     7. OFFLINE CS & DSA KNOWLEDGE CARTRIDGES
     ======================================================================== */
  COMEBACK_DATA.CS_CARTRIDGES = [
    {
      id: "cart_dsa_patterns",
      category: "dsa",
      badge: "DSA · COMPLEXITY",
      title: "14 Core Coding Interview Patterns Cheatsheet",
      summary: "Sliding Window, Two Pointers, Fast & Slow Pointers, Merge Intervals, Cyclic Sort, Monotonic Stack, Top-K Heap, Binary Search on Answer, Backtracking, Topological Sort & Union-Find.",
      bullets: [
        "Input size N <= 20 -> Backtracking / Bitmask DP O(2^N)",
        "Input size N <= 10^3 -> O(N^2) DP or nested graph traversal",
        "Input size N <= 10^5 -> O(N log N) Sorting, Heap, Segment Tree, Binary Search",
        "Input size N <= 10^7 -> O(N) Two-Pointer, Prefix Sum, Hashing"
      ]
    },
    {
      id: "cart_java_concurrency",
      category: "java",
      badge: "JAVA · BACKEND",
      title: "Java Concurrency, CompletableFuture & Virtual Threads",
      summary: "Mastering ExecutorService, ReentrantLock, volatile visibility guarantees, ConcurrentHashMap striping, and Project Loom Virtual Threads for high-throughput I/O.",
      bullets: [
        "volatile guarantees happens-before memory visibility, NOT compound atomicity.",
        "Use AtomicInteger / LongAdder for lock-free high-contention counters.",
        "Virtual Threads (Java 21+) mount onto carrier OS threads and unmount automatically during blocking socket/DB calls."
      ]
    },
    {
      id: "cart_os_dbms",
      category: "core",
      badge: "OS · DBMS · CN",
      title: "ACID Transactions, MVCC & Page Replacement Core",
      summary: "Isolation levels (Read Committed, Repeatable Read, Serializable), Write-Ahead Logging (WAL), B+ Tree indexing, and LRU vs Clock page replacement.",
      bullets: [
        "MVCC prevents readers from blocking writers by maintaining versioned row snapshots.",
        "Covering indexes satisfy queries directly from leaf nodes without heap table lookups.",
        "Thrashing occurs when working-set pages exceed physical frames, spiking page-fault rate."
      ]
    },
    {
      id: "cart_deep_protocol",
      category: "protocol",
      badge: "COGNITIVE PROTOCOL",
      title: "Ultradian 90-Minute Focus & Dopamine Baseline Protocol",
      summary: "Aligning deep cognitive sprints with natural 90-minute Basic Rest-Activity Cycles and protecting tonic dopamine by eliminating cheap morning phone spikes.",
      bullets: [
        "First 60 minutes after waking: zero short-form feeds or notifications.",
        "Use 40Hz Gamma binaural beats during problem-solving; 10Hz Alpha during reading.",
        "When distracted, dump the thought into the Distraction Park in <5 seconds and resume."
      ]
    }
  ];

  /* ========================================================================
     8. INDIAN ENGINEERING STUDENT OPPORTUNITIES RADAR
     ======================================================================== */
  COMEBACK_DATA.OPPORTUNITIES = [
    {
      title: "Google Summer of Code (GSoC)",
      tag: "OPEN SOURCE · GLOBAL STIPEND",
      window: "Proposals: March – April",
      desc: "Contribute to open-source organizations (Apache, Linux Foundation, LLVM, CNCF) with mentorship and USD stipend.",
      url: "https://summerofcode.withgoogle.com/"
    },
    {
      title: "Smart India Hackathon (SIH)",
      tag: "NATIONAL HACKATHON · GOVT OF INDIA",
      window: "Internal Prelims: Aug – Sept",
      desc: "36-hour nationwide product engineering marathon solving real ministry and industry problem statements.",
      url: "https://www.sih.gov.in/"
    },
    {
      title: "LFX Mentorship (Linux Foundation)",
      tag: "CLOUD & SYSTEMS · PAID",
      window: "Spring / Summer / Fall Terms",
      desc: "Work directly on Kubernetes, Prometheus, eBPF, and cloud-native infrastructure with paid mentorship.",
      url: "https://mentorship.lfx.linuxfoundation.org/"
    },
    {
      title: "ICPC Asia Regional Contests",
      tag: "COMPETITIVE PROGRAMMING",
      window: "Regionals: Oct – Jan",
      desc: "Premier algorithmic team programming championship across Amritapuri, Kanpur, Kharagpur & Gwalior-Pune sites.",
      url: "https://icpc.global/"
    },
    {
      title: "Microsoft Imagine Cup & SDE Internships",
      tag: "PRODUCT & SWE CAREERS",
      window: "Rolling Cycles",
      desc: "Build AI/cloud solutions or apply for SWE summer internships with strong DSA + System Design fundamentals.",
      url: "https://careers.microsoft.com/students"
    },
    {
      title: "Outreachy & MLH Fellowship",
      tag: "REMOTE ENGINEERING FELLOWSHIP",
      window: "Bi-Annual Cohorts",
      desc: "Paid remote open-source software engineering internships for underrepresented builders worldwide.",
      url: "https://www.outreachy.org/"
    }
  ];

  global.COMEBACK_DATA = COMEBACK_DATA;
})(window);
