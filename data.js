/* ==========================================================================
   COMEBACK OS v4.5 — MASTER DATA MODULE (DATA.JS)
   ========================================================================== */

const SCHEDULES = {
  holiday: [
    { id: 1, t: "5:30 AM", n: "Wake up", c: "Health & Routine", s: 330, e: 330, single: true, twoOpt: true },
    { id: 2, t: "5:30–6:00", n: "Washroom & Freshen up", c: "Health & Routine", s: 330, e: 360 },
    { id: 3, t: "6:00–6:45", n: "Yoga & Meditation", c: "Health & Routine", s: 360, e: 405 },
    { id: 4, t: "6:45–7:15", n: "Bath", c: "Health & Routine", s: 405, e: 435 },
    { id: 5, t: "7:15–8:00", n: "Breakfast", c: "Health & Routine", s: 435, e: 480 },
    { id: 6, t: "8:00–10:00", n: "Academics", c: "Academics / DSA", s: 480, e: 600, focus: true, beforeBreakMins: 30 },
    { id: 7, t: "10:00–10:30", n: "Break", c: "Break", s: 600, e: 630, frozenBreak: true },
    { id: 8, t: "10:30–12:30", n: "Java / DSA", c: "Academics / DSA", s: 630, e: 750, focus: true },
    { id: 9, t: "12:30–1:15", n: "Lunch", c: "Health & Routine", s: 750, e: 795 },
    { id: 10, t: "1:15–2:15", n: "Break", c: "Break", s: 795, e: 855, frozenBreak: true },
    { id: 11, t: "2:15–4:00", n: "Career Skills", c: "Career Skills", s: 855, e: 960, focus: true, beforeBreakMins: 30 },
    { id: 12, t: "4:00–4:30", n: "Break", c: "Break", s: 960, e: 990, frozenBreak: true },
    { id: 13, t: "4:30–6:00", n: "Academics", c: "Academics / DSA", s: 990, e: 1080, focus: true, beforeBreakMins: 60 },
    { id: 14, t: "6:00–7:00", n: "Break", c: "Break", s: 1080, e: 1140, frozenBreak: true },
    { id: 15, t: "7:00–7:45", n: "Dinner", c: "Health & Routine", s: 1140, e: 1185 },
    { id: 16, t: "7:45–8:15", n: "Freshen up & Walk", c: "Health & Routine", s: 1185, e: 1215 },
    { id: 17, t: "8:15–9:45", n: "Java / DSA Practice", c: "Academics / DSA", s: 1215, e: 1305, focus: true, beforeBreakMins: 30 },
    { id: 18, t: "9:45–10:15", n: "Break", c: "Break", s: 1305, e: 1335, frozenBreak: true },
    { id: 19, t: "10:15–11:30", n: "Light Revision & Wind Down", c: "Academics / DSA", s: 1335, e: 1410, focus: true },
    { id: 20, t: "11:30 PM", n: "Sleep", c: "Health & Routine", s: 1410, e: 1410, single: true, twoOpt: true }
  ],
  college: [
    { id: 1, t: "5:30 AM", n: "Wake up", c: "Health & Routine", s: 330, e: 330, single: true, twoOpt: true },
    { id: 2, t: "5:30–6:00", n: "Washroom & Freshen up", c: "Health & Routine", s: 330, e: 360 },
    { id: 3, t: "6:00–6:45", n: "Yoga & Meditation", c: "Health & Routine", s: 360, e: 405 },
    { id: 4, t: "6:45–7:15", n: "Bath", c: "Health & Routine", s: 405, e: 435 },
    { id: 5, t: "7:15–8:00", n: "Breakfast", c: "Health & Routine", s: 435, e: 480 },
    { id: 6, t: "8:00–8:45", n: "Morning Study", c: "Academics / DSA", s: 480, e: 525, focus: true },
    { id: 7, t: "8:45–9:30", n: "College Prep & Commute", c: "Health & Routine", s: 525, e: 570 },
    { id: 8, t: "9:30–1:00", n: "Morning College Classes / Labs", c: "Academics / DSA", s: 570, e: 780, focus: false },
    { id: 9, t: "1:00–1:30", n: "Lunch", c: "Health & Routine", s: 780, e: 810 },
    { id: 10, t: "1:30–4:30", n: "Afternoon College Classes / Labs", c: "Academics / DSA", s: 810, e: 990, focus: false },
    { id: 11, t: "4:30–5:00", n: "Return & Freshen up", c: "Health & Routine", s: 990, e: 1020 },
    { id: 12, t: "5:00–6:00", n: "Break", c: "Break", s: 1020, e: 1080, frozenBreak: true },
    { id: 13, t: "6:00–7:30", n: "Java / DSA Practice", c: "Academics / DSA", s: 1080, e: 1170, focus: true },
    { id: 14, t: "7:30–8:00", n: "Dinner", c: "Health & Routine", s: 1170, e: 1200 },
    { id: 15, t: "8:00–8:30", n: "Break", c: "Break", s: 1200, e: 1230, frozenBreak: true },
    { id: 16, t: "8:30–9:45", n: "Career Skills / Coding", c: "Career Skills", s: 1230, e: 1305, focus: true, beforeBreakMins: 30 },
    { id: 17, t: "9:45–10:15", n: "Break", c: "Break", s: 1305, e: 1335, frozenBreak: true },
    { id: 18, t: "10:15–11:00", n: "Academics Revision", c: "Academics / DSA", s: 1335, e: 1380, focus: true },
    { id: 19, t: "11:00–11:30", n: "Wind Down", c: "Health & Routine", s: 1380, e: 1410 },
    { id: 20, t: "11:30 PM", n: "Sleep", c: "Health & Routine", s: 1410, e: 1410, single: true, twoOpt: true }
  ]
};

const QUOTES = [
  "Consistency beats intensity. If one slot slips, recover immediately on the very next slot.",
  "One focused Java/DSA session today is worth more than ten hours of planning tomorrow.",
  "Hit 75% every day and watch your entire semester transform.",
  "Reels give 15 seconds of dopamine and steal 4 hours of focus.",
  "5:30 AM wake-up is a quiet promise kept before the hostel even wakes up.",
  "Yoga and Meditation clear the mental fog no caffeine can ever fix.",
  "Every time the IDE wins over endless scrolling, career momentum compounds.",
  "Mess meals on time fuel the brain; skipping meals only fuels procrastination.",
  "Sleeping on time at 11:30 PM protects tomorrow's 5:30 AM execution.",
  "2024–2028 is a four-year runway. Build job-ready skills while others wait for placement season.",
  "Boredom is not an emergency. Sit with it for 60 seconds and open the editor instead.",
  "Self-respect is built in private hostel rooms when nobody is watching.",
  "One solved DSA problem a day compounds into 365 problems a year.",
  "Feet on the floor at 5:30 AM first, thoughts later.",
  "Future software engineering offers are hidden inside the study blocks almost skipped.",
  "Discipline is choosing long-term mastery over short-term impulse.",
  "Close the extra tabs. One textbook, one compiler, one timer.",
  "Small honest logs beat fake perfection. Mark it Late or Partial, learn, and move forward.",
  "A hostel room can be a distraction trap or a launchpad. The routine decides.",
  "When stuck on a problem, stay with it for 10 more minutes. That is where growth happens.",
  "Action cures hesitation. Start the 25-minute timer immediately.",
  "Every Good Day (≥75%) is a brick in the foundation of the comeback.",
  "One consistent semester changes the entire trajectory.",
  "Respect a study slot the exact same way as a technical interview slot.",
  "Deep core understanding in CSE beats last-night rote memorization every single time.",
  "Attention is the most valuable asset in engineering.",
  "Track the truth, adjust the next hour, and keep the streak alive.",
  "Finish the active slot. Nothing else matters right now.",
  "Extending a study block by 30 minutes while in flow is how top engineers separate themselves.",
  "A clean morning routine removes 80% of daily decision fatigue.",
  "Show up on the tired days—those are the days that actually forge discipline.",
  "Start coding first and momentum will catch up.",
  "Daily habits are quietly writing the 2028 resume.",
  "Protect focus blocks like non-negotiable university exams.",
  "Calm, steady execution beats frantic all-nighters every single time.",
  "Every completed Java/DSA block builds undeniable technical confidence.",
  "One disciplined day is a win. Thirty disciplined days is a new standard.",
  "Keep focus sharp, hit 60+ points, and let the code speak.",
  "Your future self is watching what you do in the next 45 minutes.",
  "Master the boring fundamentals and the placements take care of themselves."
];

const LIFESTYLE_TAGS = [
  "Slept by 11:30 PM",
  "Zero Morning Reels",
  "Full Mess Meals",
  "Yoga Done",
  "High Caffeine",
  "Hostel Noise"
];

const FOCUS_GEMS = [
  { id: "g1", title: "Obsidian Spark", req: "1 Good Day", check: (s) => s.good >= 1, c1: "#6366f1", c2: "#22d3ee" },
  { id: "g2", title: "Emerald Core", req: "7-Day Streak", check: (s) => s.best >= 7, c1: "#10b981", c2: "#34d399" },
  { id: "g3", title: "Amber Prism", req: "10+ Hours Focus", check: (s) => s.focusMins >= 600, c1: "#f59e0b", c2: "#fb923c" },
  { id: "g4", title: "Cobalt Shard", req: "21 Good Days", check: (s) => s.good >= 21, c1: "#38bdf8", c2: "#818cf8" },
  { id: "g5", title: "Crimson Crown", req: "30-Day Streak", check: (s) => s.best >= 30, c1: "#f43f5e", c2: "#a855f7" },
  { id: "g6", title: "Apex Diamond", req: "100 Good Days", check: (s) => s.good >= 100, c1: "#f8fafc", c2: "#22d3ee" }
];

const DEFAULT_COUNTDOWNS = [
  { id: "cd_sem", title: "Semester Exams", date: "2027-04-20" },
  { id: "cd_codevita", title: "TCS CodeVita", date: "2027-08-15" }
];

const BINAURAL = [
  { id: "b1", n: "Hyper Focus", f: 20, base: 220, d: "20Hz Beta" },
  { id: "b2", n: "Memory Booster", f: 40, base: 200, d: "40Hz Gamma" },
  { id: "b3", n: "Intelligence Booster", f: 10, base: 210, d: "10Hz Alpha" },
  { id: "b4", n: "Problem Solving", f: 18, base: 230, d: "18Hz Beta" },
  { id: "b5", n: "Relaxed Reading", f: 12, base: 190, d: "12Hz Alpha" },
  { id: "b6", n: "Creativity Booster", f: 6, base: 180, d: "6Hz Theta" },
  { id: "b7", n: "Deep Focus", f: 15, base: 215, d: "15Hz SMR" },
  { id: "b8", n: "Stress Relief", f: 10, base: 160, d: "10Hz Soft Alpha" },
  { id: "b9", n: "Morning Energy", f: 25, base: 240, d: "25Hz High Beta" },
  { id: "b10", n: "Meditation", f: 7, base: 170, d: "7Hz Theta" },
  { id: "b11", n: "Power Nap", f: 5, base: 150, d: "5Hz Theta" },
  { id: "b12", n: "Deep Sleep", f: 2, base: 130, d: "2Hz Delta" }
];

const MUSIC_TRACKS = [
  { id: "m1", cat: "Study", n: "Neon Pulse", bpm: 112, notes: [220, 261.6, 329.6, 392], wave: "sawtooth" },
  { id: "m2", cat: "Study", n: "Binary Flow", bpm: 118, notes: [196, 246.9, 293.7, 392], wave: "triangle" },
  { id: "m3", cat: "Study", n: "Circuit Drift", bpm: 106, notes: [174.6, 220, 261.6, 349.2], wave: "sawtooth" },
  { id: "m4", cat: "Study", n: "Synth Horizon", bpm: 110, notes: [261.6, 329.6, 392, 493.9], wave: "triangle" },
  { id: "m5", cat: "Read", n: "Hostel Lo-Fi", bpm: 76, notes: [261.6, 329.6, 392, 440], wave: "sine", lofi: 1 },
  { id: "m6", cat: "Read", n: "Midnight Desk", bpm: 72, notes: [220, 261.6, 329.6, 349.2], wave: "sine", lofi: 1 },
  { id: "m7", cat: "Read", n: "Warm Cassette", bpm: 80, notes: [196, 246.9, 293.7, 329.6], wave: "triangle", lofi: 1 },
  { id: "m8", cat: "Read", n: "Page Turner", bpm: 74, notes: [246.9, 293.7, 369.9, 440], wave: "sine", lofi: 1 },
  { id: "m9", cat: "Solve", n: "Baroque Logic", bpm: 92, notes: [261.6, 293.7, 329.6, 392, 440, 392], wave: "triangle" },
  { id: "m10", cat: "Solve", n: "String Etude", bpm: 84, notes: [220, 261.6, 329.6, 440, 392, 329.6], wave: "sine" },
  { id: "m11", cat: "Solve", n: "Counterpoint", bpm: 96, notes: [196, 246.9, 293.7, 392, 349.2, 293.7], wave: "triangle" },
  { id: "m12", cat: "Solve", n: "Sonata Flow", bpm: 88, notes: [293.7, 349.2, 440, 523.3, 440, 349.2], wave: "sine" },
  { id: "m13", cat: "Memorize", n: "Ivory Calm", bpm: 68, notes: [261.6, 329.6, 392, 523.3], wave: "sine" },
  { id: "m14", cat: "Memorize", n: "Clear Recall", bpm: 72, notes: [220, 277.2, 329.6, 440], wave: "sine" },
  { id: "m15", cat: "Memorize", n: "Soft Keys", bpm: 64, notes: [174.6, 220, 261.6, 349.2], wave: "triangle" },
  { id: "m16", cat: "Memorize", n: "Morning Etude", bpm: 70, notes: [196, 246.9, 293.7, 392], wave: "sine" },
  { id: "m17", cat: "Focus", n: "Deep Horizon", bpm: 62, notes: [130.8, 196, 261.6, 329.6], wave: "sawtooth" },
  { id: "m18", cat: "Focus", n: "Momentum", bpm: 80, notes: [146.8, 220, 293.7, 349.2], wave: "triangle" },
  { id: "m19", cat: "Focus", n: "Ascension", bpm: 66, notes: [164.8, 246.9, 329.6, 392], wave: "sawtooth" },
  { id: "m20", cat: "Focus", n: "Iron Will", bpm: 74, notes: [110, 164.8, 220, 261.6], wave: "triangle" },
  { id: "m21", cat: "Think", n: "Still Air", bpm: 50, notes: [220, 293.7, 329.6, 440], wave: "sine" },
  { id: "m22", cat: "Think", n: "Glass Echo", bpm: 48, notes: [196, 261.6, 329.6, 392], wave: "sine" },
  { id: "m23", cat: "Think", n: "Quiet Campus", bpm: 52, notes: [174.6, 220, 293.7, 349.2], wave: "sine" },
  { id: "m24", cat: "Think", n: "Open Sky", bpm: 46, notes: [246.9, 329.6, 392, 493.9], wave: "sine" }
];

const NOISE_TRACKS = [
  { id: "n1", n: "White Noise", type: "white", d: "Crisp masking" },
  { id: "n2", n: "Pink Noise", type: "pink", d: "Balanced warmth" },
  { id: "n3", n: "Brown Noise", type: "brown", d: "Deep rumble" },
  { id: "n4", n: "Soft Rain", type: "rain", d: "Gentle hostel rain" },
  { id: "n5", n: "Night Rain & Wind", type: "wind", d: "Deep night storm" }
];

const ALARM_MOTIFS = [
  { id: "a01", n: "01 Pavane (Fauré)", notes: [369.99, 440, 554.37, 659.25], tempo: 420 },
  { id: "a02", n: "02 Waltz of the Flowers (Tchaikovsky)", notes: [293.66, 369.99, 440, 587.33], tempo: 300 },
  { id: "a03", n: "03 Rêverie (Debussy)", notes: [349.23, 440, 523.25, 659.25], tempo: 460 },
  { id: "a04", n: "04 Liebestraum No. 3 (Liszt)", notes: [415.3, 523.25, 622.25, 830.61], tempo: 380 },
  { id: "a05", n: "05 Méditation from Thaïs (Massenet)", notes: [293.66, 440, 587.33, 739.99], tempo: 440 },
  { id: "a06", n: "06 Double Violin Largo (Bach)", notes: [349.23, 440, 523.25, 698.46], tempo: 400 },
  { id: "a07", n: "07 Adagio in G Minor (Albinoni)", notes: [392, 466.16, 587.33, 783.99], tempo: 450 },
  { id: "a08", n: "08 Eine kleine Nachtmusik II (Mozart)", notes: [261.63, 329.63, 392, 523.25], tempo: 340 },
  { id: "a09", n: "09 Piano Concerto No. 21 Andante (Mozart)", notes: [349.23, 440, 523.25, 698.46], tempo: 420 },
  { id: "a10", n: "10 Consolation No. 3 (Liszt)", notes: [277.18, 349.23, 415.3, 554.37], tempo: 440 },
  { id: "a11", n: "11 Vocalise (Rachmaninoff)", notes: [277.18, 329.63, 415.3, 554.37], tempo: 460 },
  { id: "a12", n: "12 Berceuse (Chopin)", notes: [277.18, 349.23, 415.3, 523.25], tempo: 360 },
  { id: "a13", n: "13 Venus (Holst)", notes: [311.13, 392, 466.16, 622.25], tempo: 480 },
  { id: "a14", n: "14 Prelude in C# Minor (Rachmaninoff)", notes: [277.18, 329.63, 415.3, 493.88], tempo: 430 },
  { id: "a15", n: "15 Primavera (Einaudi)", notes: [293.66, 349.23, 440, 587.33], tempo: 320 },
  { id: "a16", n: "16 Dawn (Marianelli)", notes: [293.66, 369.99, 440, 554.37], tempo: 380 },
  { id: "a17", n: "17 Metamorphosis One (Philip Glass)", notes: [329.63, 392, 493.88, 659.25], tempo: 260 },
  { id: "a18", n: "18 Departure (Max Richter)", notes: [261.63, 311.13, 392, 523.25], tempo: 440 },
  { id: "a19", n: "19 Emerald and Stone (Brian Eno)", notes: [220, 293.66, 329.63, 440], tempo: 520 },
  { id: "a20", n: "20 An Ending / Ascent (Brian Eno)", notes: [277.18, 349.23, 415.3, 554.37], tempo: 540 }
];

const PLAYLIST_TOPICS = ["All", "★ Saved Playlists", "DSA", "Java", "Core CS (DBMS/OS/CN)", "Web Dev", "Python"];

const CURATED_PLAYLISTS = [
  { id: "pl_dsa_1", cat: "DSA", tags: "dsa algorithms graphs dp striver placements", title: "Striver's A2Z DSA Course", creator: "take U forward", best: "Best overall for placements from basics to Graphs & DP", url: "https://www.youtube.com/playlist?list=PLgUwDviBIf0oF6QL8m22w1hIDC1vJ_BHz" },
  { id: "pl_dsa_2", cat: "DSA", tags: "dsa java recursion trees kunal kushwaha", title: "Kunal Kushwaha's Java + DSA Course", creator: "Kunal Kushwaha", best: "Best for Java fundamentals, memory management, recursion & trees", url: "https://www.youtube.com/playlist?list=PL9gnSGHSqcnr_DxHsP7AW9ftq0AtAyYqJ" },
  { id: "pl_dsa_3", cat: "DSA", tags: "dsa java placement apna college beginners", title: "Apna College Java + DSA Placement Course", creator: "Apna College", best: "Best structured classroom-style start for beginners", url: "https://www.youtube.com/playlist?list=PLfqMhTWNBTe3LtFWcvwpqTkUSlB32kJop" },
  { id: "pl_dsa_4", cat: "DSA", tags: "dsa algorithms complexity theory university exams abdul bari", title: "Abdul Bari's Algorithms Playlist", creator: "Abdul Bari", best: "Best for university exams, time complexity & core algorithm theory", url: "https://www.youtube.com/playlist?list=PLDN4rrl48XKpZkf03iYFl-O29szjTrs_O" },
  { id: "pl_java_1", cat: "Java", tags: "java core backend telusko beginners", title: "Telusko Java Tutorial for Beginners", creator: "Telusko", best: "Clear conceptual core Java from scratch", url: "https://www.youtube.com/playlist?list=PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5" },
  { id: "pl_java_2", cat: "Java", tags: "java placement apna college complete", title: "Apna College Complete Java Course", creator: "Apna College", best: "Beginner-friendly placement Java track", url: "https://www.youtube.com/playlist?list=PLfqMhTWNBTe3LtFWcvwpqTkUSlB32kJop" },
  { id: "pl_java_3", cat: "Java", tags: "java spring boot backend rest api durgesh", title: "Learn Code With Durgesh Spring Boot", creator: "Learn Code With Durgesh", best: "Practical Java backend & REST APIs", url: "https://www.youtube.com/playlist?list=PL0zysOflRCelmjxj-g4jLr3WKraSU_e8q" },
  { id: "pl_cs_1", cat: "Core CS (DBMS/OS/CN)", tags: "core cs dbms sql normalization transactions gate smashers", title: "Gate Smashers DBMS Complete Playlist", creator: "Gate Smashers", best: "Best for SQL, normalization, transactions & sem exams", url: "https://www.youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y" },
  { id: "pl_cs_2", cat: "Core CS (DBMS/OS/CN)", tags: "core cs os operating system scheduling deadlocks gate smashers", title: "Gate Smashers Operating System Playlist", creator: "Gate Smashers", best: "Best for scheduling, deadlocks & memory management", url: "https://www.youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p" },
  { id: "pl_cs_3", cat: "Core CS (DBMS/OS/CN)", tags: "core cs cn computer networks osi tcp ip gate smashers", title: "Gate Smashers Computer Networks Playlist", creator: "Gate Smashers", best: "Best for OSI/TCP-IP, routing & networking interviews", url: "https://www.youtube.com/playlist?list=PLxCzCOWd7aiGFBD2-2joCpWOLUrDLvVV_" },
  { id: "pl_web_1", cat: "Web Dev", tags: "web dev html css js javascript react backend codewithharry sigma", title: "CodeWithHarry Sigma Web Development Course", creator: "CodeWithHarry", best: "Complete HTML, CSS, JS, React & backend projects", url: "https://www.youtube.com/playlist?list=PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w" },
  { id: "pl_py_1", cat: "Python", tags: "python 100 days codewithharry projects beginners", title: "CodeWithHarry Python 100 Days of Code", creator: "CodeWithHarry", best: "Daily structured Python course from zero to projects", url: "https://www.youtube.com/playlist?list=PLu0W_9lII9agwh1XjRt242xIpHhPT2llg" }
];

const INDIA_OPPORTUNITIES = [
  {
    sec: "1. Campus Hiring & Off-Campus Drives (India)",
    items: [
      { n: "Naukri Campus", d: "Verified off-campus drives, contests & fresher hiring in India.", url: "https://www.naukri.com/campus/" },
      { n: "LinkedIn India — Fresher / Entry-Level", d: "Live software & CSE entry-level openings across India.", url: "https://www.linkedin.com/jobs/search/?keywords=software%20engineer%20fresher&location=India" },
      { n: "Unstop Jobs & Hiring Challenges", d: "Corporate hiring challenges & campus-to-corporate drives.", url: "https://unstop.com/jobs" }
    ]
  },
  {
    sec: "2. Internships (India)",
    items: [
      { n: "Internshala — Software & CSE", d: "Paid engineering & remote internships for Indian students.", url: "https://internshala.com/internships/computer-science-internship/" },
      { n: "LinkedIn India — CSE Internships", d: "Live Software Engineering & Java/Web internships in India.", url: "https://www.linkedin.com/jobs/search/?keywords=software%20intern&location=India" },
      { n: "AICTE National Internship Portal", d: "Government-backed & industry-verified student internships.", url: "https://internship.aicte-india.org/" }
    ]
  },
  {
    sec: "3. Hackathons & Coding Contests",
    items: [
      { n: "Unstop Hackathons", d: "National college & corporate hackathons across India.", url: "https://unstop.com/hackathons" },
      { n: "Devfolio India", d: "Top student & Web3/AI hackathons in India.", url: "https://devfolio.co/hackathons" },
      { n: "Smart India Hackathon (SIH)", d: "India's flagship national problem-solving hackathon.", url: "https://www.sih.gov.in/" },
          { n: "LeetCode Weekly Contests", d: "Weekly & biweekly algorithmic coding competitions.", url: "https://leetcode.com/contest/" },
      { n: "Codeforces Rounds", d: "Competitive programming rounds & rating climbs.", url: "https://codeforces.com/contests" },
      { n: "CodeChef Starters", d: "Every Wednesday beginner-to-pro rated contests.", url: "https://www.codechef.com/contests" }
    ]
  },
  {
    sec: "4. Free Webinars, Certifications & Workshops",
    items: [
      { n: "Google Cloud Skills Boost", d: "Hands-on cloud labs, badges & student learning paths.", url: "https://www.cloudskillsboost.google/" },
      { n: "Microsoft Learn Student Hub", d: "Free Azure, AI, GitHub & developer certifications.", url: "https://learn.microsoft.com/en-us/training/student-hub/" },
      { n: "NPTEL (IIT/IISc Free Courses)", d: "Free core CSE courses & exam certifications.", url: "https://nptel.ac.in/" },
      { n: "AWS Educate", d: "Free cloud fundamentals & career-ready badges.", url: "https://aws.amazon.com/education/awseducate/" }
    ]
  }
];
