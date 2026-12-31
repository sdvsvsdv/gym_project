# CLAUDE.md — Project Constitution (El-Coach / الكوتش)

## 1. Mission & Product Feel
**El-Coach (الكوتش)** is a personal, private, **Local-first Arabic-first PWA** built for a small group of friends at the gym.
It is **NOT** a cold static tracker ("fill form → get number"). It MUST feel like an **interactive personal gym assistant**:
- Speaks naturally in **Egyptian Arabic (`dir="rtl"`)** while keeping common gym terms in English (`Squat`, `RPE`, `RIR`, `1RM`, `Low-bar`, `Chest-Supported Row`).
- **Context-aware everywhere**: remembers the user's goal mix, body levers/tweaks, attendance, fatigue, active supplements, and recent discomfort flags.
- Offers **proactive daily check-ins, mid-workout quick-reaction chips, voice input (`ar-EG`), and clickable Action Chips** inside assistant replies (never walls of static text).

## 2. Locked Tech Stack
- **Frontend:** React + TypeScript (`strict: true`) + Vite + Tailwind CSS (`rtl` layout support)
- **State & Local DB:** Zustand (ephemeral UI state) + **Dexie.js (IndexedDB)** as single source of truth (never `localStorage` for user logs).
- **PWA / Offline:** `vite-plugin-pwa` (Workbox runtime caching for app shell, GIFs/images, and SVG assets). Full workout logging must work **100% offline**.
- **Routing:** `HashRouter` (or SPA fallback) so deployment on **GitHub Pages** works without 404s. Configure Vite `base` via env/config.
- **Icons & Visuals:** `lucide-react` + **Hybrid Exercise Media** (open-source GIF/image URL for popular lifts + parametric inline **SVG** diagrams for angles, bar path, grip/stance, and rare variations). **NO Three.js / heavy 3D models.**
- **AI Backend (Zero-Cost Proxy):** Separate tiny **Cloudflare Worker** (`worker/`) holding secret API keys off the frontend, with CORS lock + invite token + layered caching (IndexedDB client cache + Worker KV/Cache API). **Mandatory sequential failover chain (locked order):** `gemini` (Google Gemini API free tier) → `groq` (free tier) → `workers_ai` (Cloudflare Workers AI, 10k Neurons/day) → `openrouter` (`:free` models) → client `offline_rules`. Fail over automatically on HTTP `429`, `5xx`, timeout (~4s per provider attempt, ~14s max for the whole request), network error, or malformed JSON. Optional BYOK key stored strictly locally in user Settings.
- **Computer Vision (Phase 3 ONLY):** `@mediapipe/tasks-vision` (Pose Landmarker), **lazy-loaded** only when opening Form Check. Scoped strictly to the **Big 3 (`Squat`, `Bench Press`, `Deadlift`) and their variations**. No custom model training.

## 3. Target Folder Structure
```text
/
├── CLAUDE.md                 # This file (always loaded — keep concise!)
├── ROADMAP.md                # Phased checklist (execute ONE slice at a time)
├── DATA_SCHEMA.md            # Dexie tables, TypeScript interfaces, AI contracts
├── TRAINING_RULES.md         # Coaching math, MediaPipe angles, safety & ROI rules
├── public/
│   ├── icons/                # PWA icons
│   └── svg-templates/        # Optional static SVG assets
├── src/
│   ├── app/                  # Router, layout shell, bottom nav, floating Coach FAB
│   ├── config/               # App constants, discipline presets, AI endpoints
│   ├── db/                   # Dexie setup, migrations, seed data, export/import JSON
│   ├── engine/               # Pure TS logic (NO React imports!):
│   │   ├── volumeEngine.ts   # Direct/indirect sets, readiness, joints, overlaps
│   │   ├── powerliftingEngine.ts # Systems generator, zones, sticking points, commitment (lazy)
│   │   ├── powerliftingSystems.ts # The 9 classic systems as data (lazy)
│   │   ├── slotLoads.ts      # %1RM/TM weights, back-offs, waves, program week (main bundle)
│   │   ├── programEngine.ts  # Program generator, templates, planned weekly audit (lazy)
│   │   ├── programSchedule.ts # Today's session, shift/skip/condense (main bundle)
│   │   ├── swapEngine.ts     # Smart & supported-alternative ranking
│   │   ├── warmupEngine.ts   # Warm-up ramp, plates, day focus & routine matching
│   │   ├── coachRules.ts     # Offline rule-based Egyptian Arabic assistant
│   │   ├── nutritionEngine.ts # Supplement ROI, caffeine cutoff, hidden intake & adherence math (lazy)
│   │   ├── supplementSchedule.ts # Daily slots, due window, spacing cautions, .ics (lazy)
│   │   ├── priceSync.ts      # Weekly market prices, never over a user price (lazy)
│   │   └── formCheck/        # Phase 3: MediaPipe angle math & phase state machine
│   ├── features/             # Vertical feature slices (ui + hooks per domain)
│   │   ├── dashboard/        # Daily briefing, attendance check-in, quick nudges
│   │   ├── workout/          # Active session, logger, swaps, tweaks panel, debrief
│   │   ├── stretches/        # Warm-up/stretch player; visual/ = lazy 2-frame SVG guides (keyed by step name)
│   │   ├── volume/           # Lazy weekly load screen + slim entry card (its CNS hook stays in the main bundle)
│   │   ├── exercises/        # Library, hybrid GIF+SVG viewer, minor muscles
│   │   ├── programs/         # Modular Hybrid mixer & Powerlifting block builder
│   │   ├── tweaks/           # Technique Tweaks Lab (experiments & sweet-spot lock)
│   │   ├── guides/           # Equipment sizing/how-to, warm-up/stretch, pain triage
│   │   ├── nutrition/        # Supplements stack/budget, hidden intake, evidence check
│   │   ├── coach/            # Floating Coach Drawer, context builder, Action Chips, voice
│   │   ├── form-check/       # Phase 3: Guided camera UI + overlay (Big 3 only)
│   │   └── settings/         # Profile, JSON Export/Import, Friend Pack share, AI config
│   ├── components/           # Shared gym-friendly RTL UI primitives (min 44px touch targets)
│   └── utils/                # Hashing (aiCache keys), date helpers, speech recognition
└── worker/                   # Cloudflare Worker proxy (wrangler.toml + src/index.ts)
```

## 4. Lazy Context Reading Rules (Save Tokens!)
To stay within Claude Code Pro usage limits, **DO NOT read all spec files upfront** unless needed:
- Starting a task or checking order → read **only the relevant section** of `ROADMAP.md`.
- Touching database, seed data, AI payloads, or export/import → read `DATA_SCHEMA.md`.
- Implementing calculations, swap ranking, warm-ups, Big 3 angles, pain rules, supplements, or coach persona → read **only the matching section** of `TRAINING_RULES.md`.

## 5. Non-Negotiable Engineering & Safety Rules
1. **One Slice Per Turn:** Execute only the specific task/checkbox requested from `ROADMAP.md`. Plan briefly (files to create/edit) before coding large features.
2. **Pure Logic Separation:** Put all training math, angle math, swap scoring, and offline coach rules in `src/engine/` as pure testable TypeScript functions with zero React/DOM dependency.
3. **Never Hardcode API Keys or Secrets:** Never put LLM API keys inside `src/`, `.env` committed to git, or GitHub Pages bundles. Proxy via `worker/` or user-entered BYOK stored locally in IndexedDB.
4. **Always Cache AI Calls:** Every Evidence Check and repeat factual query must check `db.aiCache` (normalized hash) before hitting the network. Show cache badge & age (`محفوظ محلياً`) when serving cached results.
5. **Safety First (Hard Constraint):**
   - Pain triage MUST strictly separate **Red Flags** (sharp/shooting pain, numbness/tingling, sudden pop, swelling, joint instability → **STOP & advise medical evaluation**) from mild tightness/fatigue. Never advise pushing through joint injury.
   - Evidence Checker (e.g., NAC / new claims) MUST label evidence strength, flag uncertainty, avoid fake citations, and show a brief non-medical-advice note.
   - MediaPipe Form Check MUST gate cues behind landmark visibility/confidence thresholds (stay silent rather than giving wrong cues during occlusion).
6. **Mandatory Backup Safety:** JSON Export/Import must work reliably before shipping Phase 1 so users never lose training history if browser storage clears.
7. **Gym Ergonomics & RTL:** Mobile-first (`360px–430px` primary). High-contrast dark mode default (easier in dimly lit gyms). Buttons ≥ 44×44px (usable with sweaty/chalked hands). Proper RTL directional icons/margins (`ms-`, `me-`, `ps-`, `pe-`).
8. **Verification Before Finishing a Task:** Run `npm run build` (and `npx tsc --noEmit` if modified types/engine) after every meaningful change. Fix all TypeScript/build errors before declaring done. Never delete or refactor unrelated working features.
9. **Small Atomic Commits Reminder:** Remind the user when a vertical slice builds cleanly so they can `git commit` before running `/clear`.
