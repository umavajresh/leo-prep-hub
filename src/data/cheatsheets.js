/* Quick Slide-Out Shortcut & Formula Cheat-Sheets Drawer Content */

export const CHEAT_SHEETS = [
  {
    id: "aptitude",
    title: "Aptitude",
    items: [
      { head: "Percentage Change", body: "((New − Old) / Old) × 100. Successive changes a% and b%: a + b + (a·b)/100." },
      { head: "Profit & Loss", body: "Profit% = ((SP − CP)/CP) × 100 · Discount% = ((MP − SP)/MP) × 100." },
      { head: "Speed / Time / Distance", body: "km/h → m/s: × 5/18 · m/s → km/h: × 18/5 · Avg speed (equal dist): 2ab/(a+b)." },
      { head: "Time & Work", body: "If A takes x days and B takes y days: together = (x·y)/(x+y) days. Use LCM units." },
      { head: "PnC & Probability", body: "nPr = n!/(n−r)! · nCr = n!/[r!(n−r)!] · P(A ∪ B) = P(A)+P(B)−P(A ∩ B)." },
      { head: "Series & Interest", body: "AP sum: n/2[2a+(n−1)d] · GP sum: a(rⁿ−1)/(r−1) · CI: P(1 + r/100)ⁿ − P." },
    ],
  },
  {
    id: "python",
    title: "Python 3",
    items: [
      { head: "Fast Stdin Parsing", body: "nums = list(map(int, input().split())) · whole = sys.stdin.read().split()" },
      { head: "Dictionary Counting", body: "cnt = {}; cnt[x] = cnt.get(x, 0) + 1  (or from collections import Counter)" },
      { head: "Useful Built-ins", body: "enumerate(arr), zip(a, b), sorted(arr, key=lambda x: x[1]), arr[::-1]" },
      { head: "Binary Search & Heap", body: "bisect.bisect_left(a, x) · heapq.heappush(h, v) / heappop(h) (min-heap)" },
      { head: "Set / Stack / Queue", body: "seen = set() · stack = [] (append/pop) · collections.deque (append/popleft)" },
      { head: "Clean Formatting", body: "print(' '.join(map(str, ans))) · f'{val:.2f}' · // floor div vs / float div" },
    ],
  },
  {
    id: "java",
    title: "Java",
    items: [
      { head: "Scanner & Fast I/O", body: "Scanner sc = new Scanner(System.in); or BufferedReader + StringTokenizer for huge N." },
      { head: "HashMap / HashSet", body: "map.getOrDefault(k, 0) + 1 · map.containsKey(need) · set.add(x)" },
      { head: "Stack / Queue", body: "Deque<Integer> st = new ArrayDeque<>(); st.push(x) / st.pop() / st.peek()" },
      { head: "Sorting & Comparator", body: "Arrays.sort(arr); list.sort((a, b) -> Integer.compare(a[0], b[0]));" },
      { head: "Strings", body: "StringBuilder sb = new StringBuilder(); sb.append(x).toString();" },
      { head: "Overflow Tip", body: "Use long for sums up to 10^14+; Integer.MAX_VALUE ≈ 2.14×10^9." },
    ],
  },
  {
    id: "bigo",
    title: "Big-O",
    items: [
      { head: "Constraint → Target", body: "N ≤ 10³ → O(n²) OK · N ≤ 10⁵ → O(n log n) or O(n) · N ≤ 10¹⁸ → O(log n) or O(1)." },
      { head: "Data Structure Ops", body: "HashMap avg O(1) · Balanced BST / PriorityQueue O(log n) · Array index O(1)." },
      { head: "Sorting Complexity", body: "Merge/Heap: O(n log n) worst · Timsort (Python): O(n log n) · Quick: O(n log n) avg." },
      { head: "Common Patterns", body: "Pair sum → Hash Map · Subarray sum → Sliding Window/Prefix · Sorted → Binary Search." },
      { head: "Graph / DP Baselines", body: "BFS/DFS: O(V+E) · Dijkstra (min-heap): O((V+E) log V) · Kadane: O(n) / O(1)." },
    ],
  },
  {
    id: "cs",
    title: "CS & SQL",
    items: [
      { head: "SQL Execution Order", body: "FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT." },
      { head: "Normalization", body: "1NF atomic · 2NF no partial dep · 3NF no transitive dep · BCNF determinant = superkey." },
      { head: "Deadlock (4 Coffman)", body: "Mutual Exclusion · Hold & Wait · No Preemption · Circular Wait." },
      { head: "TCP vs UDP & Ports", body: "TCP reliable (SYN/SYN-ACK/ACK); UDP fast/stateless · HTTP 80 · HTTPS 443 · SSH 22." },
      { head: "ACID Transactions", body: "Atomicity · Consistency · Isolation · Durability." },
    ],
  },
];
