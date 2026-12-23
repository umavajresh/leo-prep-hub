# Arena Live Online Backend Setup Guide (Optional Plug-In)

By default, **LEO v2.0 Arena** runs 100% offline in **Pass-and-Play & Simulated Bot Mode** inside the single `.html` file (real Python 3 via Skulpt 1.2.0; honest Draft-only Java unless connected to a compiler API).

To enable **real-time multi-device rooms** and **live Java execution**, plug in either free-tier backend below using the clean adapter interface in [`src/lib/arena.js`](src/lib/arena.js) (`createOnlineRoomAdapter`).

---

## Option A: Firebase Realtime Database (Free Spark Tier)
1. Create a project in Firebase Console → enable **Realtime Database**.
2. Set database rules restricting access by room code & auth (never leave rules public in production).
3. Data shape per room:
   ```json
   {
     "rooms": {
       "LEO-4821": {
         "config": { "mode": "duel", "durationMin": 30, "difficulty": "Medium", "questionCount": 2 },
         "startedAt": 1798020000000,
         "players": {
           "uid-1": { "name": "Learner", "language": "python", "score": { "total": 910, "correctness": 500, "efficiency": 200, "speed": 130, "quality": 80 } }
         }
       }
     }
   }
   ```
4. Replace the `connectRoom()` stub in `src/lib/arena.js` with `firebase/database` `onValue()` / `set()` calls using your `firebaseConfig`.

## Option B: Supabase Realtime (Free Tier)
1. Create a Supabase project → create table `arena_submissions(room_code text, player_id text, payload jsonb, updated_at timestamptz)`.
2. Enable **Realtime** replication on `arena_submissions` and configure Row Level Security (RLS).
3. Replace `connectRoom()` in `src/lib/arena.js` with `supabase.channel(roomCode).on('postgres_changes', ...).subscribe()`.

## Live Java & Multi-Language Execution via Judge0 CE
Because compiling/running untrusted Java inside a static offline `.html` file is not safe or lightweight, connect a Judge0 proxy endpoint (`POST /submissions?base64_encoded=false&wait=true`):
```json
{
  "language_id": 62,
  "source_code": "class Main { public static void main(String[] args) { ... } }",
  "stdin": "2 7 11 15\n9"
}
```
- **Python 3 (`language_id: 71`)**
- **Java (`language_id: 62`)**
- **Keep API keys server-side** (Cloudflare Worker / Vercel Function / Render proxy) — never hardcode Judge0 RapidAPI keys directly inside the client `.html`.

## Current Offline Guarantees (Honest)
- No fake live room syncing is ever displayed when offline.
- Simulated rival bots are clearly labeled **`(Bot)`**.
- Java in offline Arena stays clearly labeled **`Draft & Syntax Mode`** (0 execution credit until a real Judge0 proxy is wired in).
