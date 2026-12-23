export const INITIAL_PACK_META = {
  schema: "leo-quarterly-pack-v2",
  version: "2026-Q4",
  releasedAt: "2026-12-23",
  notes: "Initial curated pack with verified official links (GATE CS/DA, TCS NQT, Infosys, Accenture, Amazon, Microsoft), 7 multi-section simulations, 8 full-format Python 3 (Skulpt) coding problems, and mixed 5-type daily challenges.",
};

/**
 * All URLs verified from live official-domain search results on 2026-12-23.
 * Clearly separated from original practice simulations.
 */
export const OFFICIAL_RESOURCES = [
  {
    id: "res-gate-2026",
    exam: "GATE CS & DA",
    title: "GATE 2026 Official Portal (IIT Guwahati)",
    type: "Official Portal & PYQs",
    url: "https://gate2026.iitg.ac.in",
    notes: "Official syllabus PDFs, shift-wise master question papers, and final answer keys for CS & DA.",
  },
  {
    id: "res-gate-2025",
    exam: "GATE CS & DA",
    title: "GATE 2025 Master Question Papers & Keys (IIT Roorkee)",
    type: "Official PYQ Archive",
    url: "https://gate2025.iitr.ac.in",
    notes: "Master question papers and official answer keys covering MCQ, MSQ, and NAT formats.",
  },
  {
    id: "res-gate-2027",
    exam: "GATE CS & DA",
    title: "GATE 2027 Official Portal (IIT Madras)",
    type: "Official Cycle Portal",
    url: "https://gate2027.iitm.ac.in",
    notes: "Check upcoming notifications, updated syllabus revisions, and sample mock instructions.",
  },
  {
    id: "res-tcs-nextstep",
    exam: "TCS NQT",
    title: "TCS NextStep Portal (Official Hiring Drives)",
    type: "Official Registration",
    url: "https://nextstep.tcs.com",
    notes: "Free direct recruitment route for TCS Ninja, Digital, and Prime under the IT category.",
  },
  {
    id: "res-tcs-ion",
    exam: "TCS NQT",
    title: "TCS iON National Qualifier Test",
    type: "Official Test Portal",
    url: "https://www.tcsion.com",
    notes: "Official paid NQT employability scorecard portal (Foundation + Advanced cognitive/coding).",
  },
  {
    id: "res-infosys-careers",
    exam: "Infosys",
    title: "Infosys Careers — Students & Graduates",
    type: "Official Careers",
    url: "https://www.infosys.com/careers.html",
    notes: "Official portal for fresh graduate roles, campus programs, and verified announcements.",
  },
  {
    id: "res-infosys-hwi",
    exam: "Infosys",
    title: "Infosys HackWithInfy",
    type: "Official Coding Contest",
    url: "https://www.infosys.com/careers/hackwithinfy.html",
    notes: "Flagship national coding competition offering PPI opportunities for SP and DSE roles.",
  },
  {
    id: "res-accenture",
    exam: "Accenture",
    title: "Accenture India Careers & Campus Hiring",
    type: "Official Careers",
    url: "https://www.accenture.com/in-en/careers",
    notes: "Official entry-level ASE / Advanced ASE job listings and hiring updates.",
  },
  {
    id: "res-amazon-jobs",
    exam: "Amazon",
    title: "Amazon Jobs — University Recruiting",
    type: "Official Careers",
    url: "https://www.amazon.jobs",
    notes: "Official SDE intern and graduate roles plus preparation guidance around Leadership Principles.",
  },
  {
    id: "res-aws-grads",
    exam: "Amazon",
    title: "AWS Students & Graduates Careers",
    type: "Official Careers",
    url: "https://aws.amazon.com/careers/students-grads/",
    notes: "Cloud, SDE, and analytics opportunities for engineering students.",
  },
  {
    id: "res-microsoft-students",
    exam: "Microsoft",
    title: "Microsoft Careers — Students & Recent Graduates",
    type: "Official Careers",
    url: "https://careers.microsoft.com/v2/global/en/students.html",
    notes: "Official university hiring, Explore/SWE internships, and growth-mindset interview info.",
  },
];

export const STUDY_NOTES = [
  {
    id: "note-gate-cs",
    category: "Exam Pattern",
    title: "GATE CS Pattern Summary (100 Marks)",
    body: "General Aptitude (15 marks) + CS Core (85 marks): Discrete Math, Linear Algebra, Calculus, Probability, Digital Logic, COA, Programming & DSA, Algorithms, TOC, Compiler Design, OS, DBMS, and CN. MCQs carry −1/3 (1-mark) or −2/3 (2-mark) negative marking. MSQs and NATs have zero negative marking and no partial credit.",
  },
  {
    id: "note-gate-da",
    category: "Exam Pattern",
    title: "GATE DA Pattern Summary (100 Marks)",
    body: "General Aptitude (15 marks) + DA Core (85 marks): Probability & Statistics, Linear Algebra, Calculus & Optimization, Python/DSA, Database Management & Warehousing (SQL, ER, normalization), Machine Learning, and AI (search, reasoning, basic neural nets).",
  },
  {
    id: "note-tcs",
    category: "Placement Pattern",
    title: "TCS NQT Integrated Structure",
    body: "Foundation (Verbal, Reasoning, Numerical) unlocks baseline Ninja consideration; Advanced (Advanced Quant/Reasoning + 2 Coding problems) separates Digital and Prime shortlisting. Generally no negative marking; focus on accuracy and clean stdin/stdout handling.",
  },
  {
    id: "note-accenture",
    category: "Placement Pattern",
    title: "Accenture Hiring Rounds",
    body: "Typical flow: Cognitive & Technical elimination round (English, critical thinking, pseudocode, DBMS/CN/Cloud basics), Coding round (2–3 easy-to-medium DSA/SQL/web problems), Communication check, and Technical + HR project interview.",
  },
  {
    id: "note-infosys",
    category: "Placement Pattern",
    title: "Infosys / HackWithInfy Prep",
    body: "Systems Engineer focuses on aptitude, logical puzzles, and core programming basics. SP/DSE roles (including via HackWithInfy) heavily emphasize greedy algorithms, graphs, dynamic programming, and clean edge-case handling.",
  },
  {
    id: "note-product",
    category: "Placement Pattern",
    title: "Amazon & Microsoft OA Focus",
    body: "Expect 2–3 timed DSA problems (arrays, hashing, sliding window, trees, graphs, DP) plus CS/complexity MCQs. Interviews weigh clear problem breakdown, Big-O trade-offs, edge-case testing, and behavioral stories (STAR method / Growth Mindset).",
  },
  {
    id: "note-dsa",
    category: "Core CS",
    title: "DSA Time Complexity Cheat Sheet",
    body: "Binary Search: O(log n) · Hash lookup: O(1) avg · Merge/Heap Sort: O(n log n) worst · BFS/DFS: O(V+E) · Dijkstra (min-heap): O((V+E) log V) · Sliding Window: O(n). Always compare brute-force vs optimal space/time trade-offs.",
  },
  {
    id: "note-dbms-sql",
    category: "Core CS",
    title: "DBMS, Normalization & SQL Essentials",
    body: "1NF: atomic columns · 2NF: no partial dependency · 3NF: no transitive dependency · BCNF: every determinant is a superkey. SQL execution order: FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT. ACID = Atomicity, Consistency, Isolation, Durability.",
  },
  {
    id: "note-os-cn",
    category: "Core CS",
    title: "OS & Computer Networks Essentials",
    body: "Deadlock conditions (all 4 required): Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait. Paging removes external fragmentation; Thrashing occurs when working set exceeds RAM. TCP is connection-oriented/reliable (3-way handshake SYN, SYN-ACK, ACK); UDP is connectionless/low-overhead.",
  },
];
