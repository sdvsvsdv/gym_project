# ROADMAP.md — Phased Build Checklist (Vertical Slices)

> **Usage rule for Claude Code:** Implement **one checkbox slice** at a time (e.g., *"Implement 1.2 only"*). Verify `npm run build`, test on mobile viewport, `git commit`, then `/clear` before moving to the next major slice.

---

## Phase 0 — Foundation & Local-First Shell
- [x] **0.1 Scaffold & Tooling:** Initialize Vite + React + TypeScript (strict) + Tailwind CSS + `lucide-react` + `zustand` + `dexie` + `vite-plugin-pwa`. Configure `HashRouter` and dynamic `base` path for GitHub Pages.
- [x] **0.2 RTL Theme & Layout Shell:** Load Arabic-friendly font (e.g., `Cairo` or `IBM Plex Sans Arabic` with clean numeric tabular figures for weights/reps). Dark-mode gym UI, bottom navigation bar (5 tabs max: `اليوم`, `التمرين`, `البرامج`, `المكملات`, `الأدلة`), persistent floating **El-Coach FAB** placeholder, ≥ 44px touch targets.
- [x] **0.3 IndexedDB Layer & Backup:** Implement Dexie database from `DATA_SCHEMA.md` (empty seeded hooks first), versioning strategy, and **Settings → Export JSON / Import JSON** (full restore with schema validation + overwrite preview).
- [x] **0.4 First-Run Onboarding (Quick & Friendly):** Conversational 4-step Egyptian Arabic wizard: Name/nickname, Discipline Mix sliders (Powerlifting / Hypertrophy / CrossFit / Hybrid + Mobility/Grip/Core flags), Weekly days (2–6) & gym equipment profile, Supplement monthly budget (EGP) + optional body-lever notes. Saves to `profile`.

---

## Phase 1 — Core MVP (Daily Gym Value, 100% Offline)
- [x] **1.1 Seeded Exercise Library & Hybrid Visuals:**
  - Seed initial curated library (~60–70 exercises covering Big 3 + variations, machines/supported rows, compound lifts, and neglected minor muscles like neck, tibialis, rear delts, adductors, rotator cuff, forearms), including **12–16 diverse/uncommon Core lifts** (e.g., Copenhagen Plank, Pallof Press, Stir-the-Pot, Dragon Flag negatives).
  - Build **Hybrid Exercise Viewer** component: shows open-source GIF/image if `mediaUrl` exists (cached offline gracefully with fallback), PLUS a **Parametric SVG Renderer** (`svgTemplateId`) for bar path, joint angles, stance/grip diagrams, and exercises with no GIF.
  - **Custom Exercise creation:** optional `sourceUrl` (video link, opened externally — never scraped), pasted `captionText`, optional local-video keyframe picker (in-session thumbnails only, video never stored), and an offline keyword parser (`src/engine/exerciseParser.ts`) that pre-fills the form for review.
- [x] **1.2 Attendance & Daily Briefing (`اليوم`):**
  - Daily check-in card ("روحت الجيم النهارده ولا لأ؟" → trained / rest / missed / active recovery + quick 1–5 energy/sleep/soreness taps).
  - Smart missed-day handler (shift split forward gently or offer shortened session — zero guilt).
  - Offline rule-based Coach greeting summarizing today's session, warm-up focus, and fatigue state.
- [x] **1.3 Active Workout Logger + Feeling Chips:**
  - Start today's workout (or quick freestyle session). Log `weight`, `reps`, `RPE/RIR`, auto-calc `e1RM` and `%1RM` where known.
  - Inline interactive **`?` mini-explainers** in Egyptian Arabic with a practical example for each of `RPE`, `RIR`, `e1RM`, and `%1RM`.
  - Rest timer with subtle vibration/sound alert + screen wake-lock (`navigator.wakeLock`) when supported.
  - **Quick mid-set reaction chips:** `"تقيلة أوي"` / `"سهلة"` / `"الجهاز زحمة"` / `"حاسس بشد"` → triggers instant offline coach suggestion.
  - Post-workout quick chatty debrief saved to session log.
- [x] **1.4 Mid-Workout Smart & Supported Swap Engine:**
  - Pure engine `src/engine/swapEngine.ts` matching `movementPattern`, primary muscles, equipment availability, and `isSupported` preference (e.g., Barbell Bent-Over Row → Chest-Supported Row machine OR Incline Dumbbell Bench Row).
  - UI modal with 1-tap actions: **`بدّل النهارده بس`** (session only) vs **`بدّل واحفظ في جدولي`** (updates active program).
- [x] **1.5 Technique Tweaks Lab (`تريكات التكنيك`):**
  - Per-exercise setup "knobs" (e.g., Squat: stance width, toe flare, bar position, grip width; Bench: grip, arch, touch point; Deadlift: stance, grip, hip height).
  - Shows recommended starting baseline + lets user log **one-variable tweak experiments** linked to session performance (`e1RM`, `RPE`, comfort 1–5).
  - **Guided sequential test queue** per exercise (e.g., Squat: test 5 stance widths across sessions): tracks tried vs remaining options, resumes the remaining ones next session, then auto-advances to the next knob (grip, bar position…). See `tweakTestQueue` in `DATA_SCHEMA.md` 2.5.
  - Optional (never mandatory) reference photo/camera check hook per tested option.
  - Compare experiments side by side and lock personal **Sweet-Spot Setup** (`isSweetSpot = true`), automatically surfaced during active workouts and SVG preview.
- [x] **1.6 Targeted Warm-up & Pre/Post Stretches:**
  - Pure engine `src/engine/warmupEngine.ts` (+ `routineSteps.ts` for the guided timer).
  - Generates pre-workout routine tailored to today's split/first compound lift: general blood-flow (2–4 min) → dynamic joint mobility → muscle activation → **auto-calculated barbell ramp-up sets** from today's working weight!
  - Separate Pre-workout (dynamic) vs Post-workout (static cool-down) stretch routines per split (Leg, Upper, Push, Pull, Full Body).
  - **1.6.1:** Lazy, offline 2-frame SVG guides (`البداية ↔ النهاية`) for every warm-up/stretch step, with simple cues and a YouTube search link. Looked up by step name in `src/features/stretches/visual/stretchVisualCatalog.ts`, so no migration.
- [x] **1.7 Weekly Volume, Indirect Muscles & CNS Fatigue Engine:**
  - Pure engine `src/engine/volumeEngine.ts` implementing direct (`1.0`) and indirect (`0.5` / `0.25`) weekly set counting + separate **CNS/Systemic** vs **Local Muscular** vs **Joint Stress** scores.
  - Handles 3×–6×/week frequencies. Visual heatmap/bars showing under-trained muscles (including minor/discipline muscles), over-overlap warnings, and recovery recommendations.
  - **Phase 1 is complete.**

---

## Phase 2 — Smart Layers, Nutrition Sidekick & Interactive AI Coach
- [x] **2.1 Modular Hybrid Program Builder:**
  - Preset templates (Powerlifting, Bodybuilding, CrossFit, Hybrid Athlete, Mobility/Grip/Core blocks).
  - Interactive **Goal Mixer** (combine % Powerlifting + % Hypertrophy + % CrossFit + add-on modules for Grip / Mobility / Core / Minor Muscles) → generates/edits a weekly split respecting fatigue rules from `TRAINING_RULES.md`.
  - Engine: `programEngine.ts` (generator, 5 starter templates, planned weekly audit) and `programSchedule.ts` (today's session, shift/skip/condense).
  - Screens in `src/features/programs/`: hub, generator (`/programs/new`), editor (`/programs/:id`). The active program feeds the workout tab, the daily briefing and `بدّل واحفظ في جدولي`.
- [x] **2.2 Powerlifting Programming Engine:**
  - Pure engines `powerliftingEngine.ts` (lazy), `powerliftingSystems.ts` (the 9 systems as data) and `slotLoads.ts` (weights and weeks, main bundle): `%1RM` table generator (100% test / 90% heavy / 80% working / 70% technique), RPE↔%1RM conversion, phase logic (Accumulation / Strength / Peaking / Deload), set-count rules (when to do 1 vs 2 vs 3+ top/back-off sets).
  - **Diverse classic systems** (`programSystem`): Linear Progression, 5/3/1, GZCL, Texas Method, DUP, Conjugate/Westside, High-Volume/Sheiko-style, RTS/RPE, Peaking. Rules in `TRAINING_RULES.md` section 4.
  - **Program commitment window** (`commitmentWeeks`, e.g., 12–16 weeks / 3–4 months) agreed with the user up front; tracks progress and does not suggest a switch before it ends (pain/red flags excepted).
  - **Sticking-Point Variation Selector:** user picks where lift stalls (e.g., Squat bottom/hole vs mid-way; Bench off chest vs lockout; Deadlift floor vs knee) → recommends pause/tempo/pin/deficit/board variations and integrates them into the block.
  - Screens in `src/features/programs/powerlifting/`: `/programs/powerlifting` (systems, calculator, sticking points) and `/programs/powerlifting/:systemId`. The commitment card, its `اليوم` hint and the switch prompt live in `src/features/programs/`.
- [x] **2.3 Guides Hub (`الأدلة`):**
  - **Equipment Guide:** Lifting belt sizing + **per-lift placement, tightness & bracing differences for Squat vs Bench vs Deadlift** (SVG diagram for each), lifting straps (lasso/figure-8/sizing), wrist wraps, knee sleeves, chalk, shoes (flats vs lifters) — interactive checklists + SVG diagrams.
  - **Discipline Minor Muscles Checklist:** Neck, tibialis anterior, soleus, rotator cuff, rear delts, adductors, forearms/grip, obliques/TVA, spinal erectors — mapped to user's selected goal mix.
  - **Common Pain Triage & Relief Guide:** Shoulder, traps/neck, elbow, lower back, knee, wrist, hip. Strictly separates **Red Flags (STOP)** from mild tightness; provides safe between-set tweaks, warm-up fixes, swap links, and long-term prehab strengthening.
- [x] **2.4 Supplement Sidekick & Hidden Intake ("الفتات"):**
  - **Supplements Stack:** Daily schedule + reminder checklist, dosing/timing notes, **Budget & Need ROI Evaluator** (scores supplements as Essential / Useful / Situational / Skip based on user goal, diet gaps, and monthly budget in EGP/USD).
  - **Hidden Intake Tracker ("الفتات"):** Ultra-fast 2-tap logger for energy drinks, sauces (mayo, ranch, ketchup), cheese slices, added sugar, iced coffee/creamer. Tracks cumulative **weekly hidden kcal, sugar (g), and caffeine (mg)** + sleep cutoff warning (no heavy caffeine within 8 hours of bedtime).
  - Pure engine `nutritionEngine.ts`; built-in catalog `src/db/seedSupplements.ts` (lazy). Screens in `src/features/nutrition/`: `/nutrition` with tabs `جرعاتي`, `الميزانية والـ ROI`, `الفتات والكافيين`, plus a lazy late-caffeine note on `اليوم`.
  - **2.4.1:** `جرعاتي` is a daily timeline (`supplementSchedule.ts`: 6 parts of the day, due/overdue window, spacing cautions, `.ics` alarms), with in-app reminders, snooze and optional browser notifications. `priceSync.ts` + `priceSource` are the client half of the weekly market prices: `2.5` serves the feed (`DATA_SCHEMA.md` section 5). Backups leave out `aiInviteToken` by default.
- [ ] **2.5 Free-Tier Cloudflare Worker AI Proxy (`worker/`):**
  - Deployable standalone Cloudflare Worker with CORS allowlist, invite header token (`X-App-Token`), basic per-IP/token rate limiting, **KV/Cache API shared response cache**, and **mandatory sequential provider failover chain** (all 4 implemented, always tried in this order):
    1. `gemini` — Google Gemini API free tier
    2. `groq` — Groq free tier
    3. `workers_ai` — Cloudflare Workers AI (10k Neurons/day)
    4. `openrouter` — OpenRouter `:free` models
  - Failover rules: move to the next provider on HTTP `429`, `5xx`, timeout (~4s per attempt), network error, or malformed JSON; skip providers that are not configured; cap the whole request at ~14s; return `503` if all 4 fail or are unconfigured, or the budget runs out (client then falls back to `offline_rules`). Record `attemptedProviders` + `fallbackUsed` in response `meta` (`fallbackUsed` is `true` only when an attempted earlier provider actually failed, not when it was skipped as unconfigured).
  - Strict JSON-mode prompt wrapper enforcing Arabic Egyptian coach tone, safety rules, and structured `actions[]`. Includes `worker/README.md` with step-by-step free deployment instructions (zero cost, API key hidden).
  - Optional **BYOK** mode in app Settings (stored strictly in local IndexedDB) if shared proxy isn't configured or hits rate limits.
- [ ] **2.6 Persistent Interactive Coach Drawer (`El-Coach`):**
  - Floating button on every screen opening a smooth chat drawer.
  - **Auto Context Injector:** attaches compact JSON snapshot (today's session, active exercise + sweet-spot tweaks, fatigue score, goal mix, budget, active pain flag) so every answer feels personal.
  - **Structured Action Chips:** AI replies can include clickable buttons (`SWAP_EXERCISE`, `LOG_TWEAK`, `ADJUST_LOAD`, `OPEN_GUIDE`, `CHECK_EVIDENCE`, `START_WARMUP`) executed directly inside the app with confirmation.
  - **Voice Input (`ar-EG`):** Browser Web Speech API microphone button (hands-free/chalk-friendly) with clean fallback message if unsupported.
  - Works gracefully offline using `src/engine/coachRules.ts` fallback replies when no signal.
  - **Custom Exercise Importer upgrade:** send the pasted caption + optional compressed local frame snapshot(s) to the Worker proxy (Gemini vision) to auto-classify exercise, muscles, swaps & tweaks. The user reviews before saving; the 1.1 offline parser stays as fallback.
- [ ] **2.7 Evidence Checker (New Claims like NAC / فوار أستيل سيستين):**
  - Dedicated search/ask flow inside Supplements tab (also accessible from Coach Drawer).
  - Checks `db.aiCache` first (normalized Arabic/English query key) → then Worker KV cache → then LLM proxy.
  - Displays structured card: **Evidence Grade** (`Strong / Moderate / Weak / Myth / Safety Caution`), Practical Takeaway for *your* goal & budget, Possible Side Effects/Interactions, **Safe PubMed / Examine search links** (generated client-side, never invented URLs), non-medical disclaimer, and cache timestamp.

---

## Phase 3 — Computer Vision Form Check (Big 3 ONLY)
- [ ] **3.1 Lazy-Loaded MediaPipe Pose Pipeline:**
  - Install `@mediapipe/tasks-vision` and load WASM/model lazily only inside `/form-check` route so main app stays fast and tiny.
  - Supports both **live camera** (rear camera preferred + flip toggle) and **upload short recorded clip** (often easier & safer in crowded gyms — user records set, reviews straight after!).
- [ ] **3.2 Guided Camera Placement & Confidence Gate:**
  - Pre-check framing overlay showing recommended angle:
    - **Squat / Deadlift:** Side 90° primary (Front 0° optional for knee valgus / hip shift / bar tilt).
    - **Bench Press:** Oblique **30–45°** front/rear primary (avoids rack upright & plate occlusion!).
  - Live skeleton preview + visibility indicator (warns `"المفصل مش واضح"` instead of fabricating bad cues).
- [ ] **3.3 Big 3 Geometry Engine (`src/engine/formCheck/`):**
  - Pure landmark-to-angle math, bar/wrist vertical path tracking, rep-phase state machine (setup → eccentric → bottom/touch → concentric → lockout).
  - Squat: hip crease depth vs knee, torso forward lean, knee cave (front), hip rise faster than chest ("good morning").
  - Bench: wrist-over-elbow stack, touch-point/J-curve path drift, uneven lockout tilt (front/oblique), bar descent control.
  - Deadlift: hip-height starting angle, back rounding delta (shoulder-hip-midline), bar drift away from shin/midfoot, premature hip shoot, soft lockout.
- [ ] **3.4 Actionable Feedback & Tweaks Lab Integration:**
  - Post-set summary shows rep-by-rep score, annotated keyframe snapshot (saved in memory/optional export, NOT bloating IndexedDB by default), and **1–2 concrete cues for the next set** in Egyptian Arabic.
  - One-tap button to send detected issue straight to **Technique Tweaks Lab** (e.g., *"Try widening stance or checking bar position?"*) or **Coach Drawer**.

---

## Phase 4 — Polish, Sharing & Deployment
- [ ] **4.1 Friend Pack Sharing:** Export/import lightweight JSON packs for sharing a single **Program**, **Custom Exercise**, or **Tweak Preset** among friends (without overwriting personal logs).
- [ ] **4.2 PWA Offline Audit & Notifications:** Verify airplane-mode workout logging, cached GIF/SVG fallback, icon/splash polish on iOS Safari ("Add to Home Screen") & Android Chrome, local reminder UI for daily workouts & supplements (with polite browser permission handling).
- [ ] **4.3 GitHub Pages CI/CD:** Add `.github/workflows/deploy.yml` building `dist/` and deploying to GitHub Pages (plus short doc note on switching to Cloudflare Pages/Vercel if using a Private repo).
  - *Note:* `.github/workflows/deploy.yml` was added early (with 0.2). Still pending here: full live-site audit and the hosting doc note.
- [ ] **4.4 Final QA Pass:** Mobile touch audit, RTL overflow check, accessibility contrast check, backup/restore dry run, `worker/` rate-limit test.
