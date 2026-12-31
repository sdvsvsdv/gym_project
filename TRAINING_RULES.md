# TRAINING_RULES.md — Coaching Logic, Big 3 Form Angles & Safety Rules

> Pure domain rules powering `src/engine/*` and `worker/` system prompts.
> Keep formulas deterministic and transparent — never "magic numbers" hidden inside UI components.

---

## 1. Interactive Coach Persona & Offline-First Behavior
- **Tone (`egyptian_coach`):** Friendly, practical, direct, zero-fluff gym buddy who actually knows sports science. Uses natural Egyptian Arabic + clear English lifting terms.
- **No Walls of Text:** Keep chat replies **2–5 short sentences** (or tight bullet points) during active workouts, and offer **1–3 clickable Action Chips** (`actions[]`).
- **Offline Rule Engine (`src/engine/coachRules.ts`):** Must answer common situations instantaneously without internet:
  - Morning check-in based on `attendanceLog` + last 7 days CNS load.
  - Mid-workout feeling chips (`too_heavy` → suggest drop 5–10% or 1 set cut; `easy` → +2.5kg or +1 rep next set; `busy` → trigger `swapEngine`; `tightness` → quick warm-up/decompression + swap to supported; `pain` → trigger Pain Triage!).
  - Post-workout debrief reminding user to rate comfort if they changed a tweak knob.
- **Online AI Context Injection:** Always send the **compact `userContext`** (~120–200 tokens max, never full raw DB dumps!) to save free-tier TPM limits (especially Groq's tight 8k TPM cap).

---

## 2. Modular Hybrid Goal Mixing & Split Rules
- User sets percentages summing to 100 across `powerlifting`, `bodybuilding`, `crossfit`, `hybrid` + optional `addons` (`mobility`, `grip`, `core`, `compounds`).
- **Template Allocation Heuristic (per week):**
  - If `powerlifting >= 40%`: Anchor sessions around **Big 3 primary slots** using `%1RM` / `RPE` progression first (at start of session while fresh).
  - If `bodybuilding >= 25%`: Append controlled hypertrophy accessories (8–15 reps, 1–3 RIR) targeting weak points & balanced volume.
  - If `crossfit >= 20%`: Add 1–2 short conditioning/WOD finishers (10–20 min) placed **after** strength work or on dedicated lower-CNS days (never max-effort Metcon immediately before heavy Deadlift day!).
  - `addons` inject short 5–10 min micro-blocks (e.g., 2×/week Tibialis/Neck/Forearms/Rotator Cuff, or 10 min Mobility warm-up).
- **Spacing (`programEngine.ts`):** Heavy squat and deadlift days never follow each other (Saturday → Sunday included), and no conditioning finisher the day before a deadlift day. Days that still clash give up single assistance sets.
- **Planned audit:** The plan is written as finished sessions and goes through the same fractional sets, CNS and overlap math as real ones (section 3), so both always agree.
- **Missed days (`programSchedule.ts`):**
  - `shift_forward`: the missed day waits (one week at most) and pushes the next ones back until a rest day absorbs it.
  - `skip_day`: it is dropped and the week goes on as planned.
  - `shorten`: it comes back as a condensed session: the three most important lifts, three sets for the Big 3 and their variations, two for the rest.
  - No choice, or a day nobody logged: treated as skipped.

---

## 3. Weekly Volume, Direct/Indirect Muscles & Fatigue Engine (`volumeEngine.ts`, CNS math in `workoutMath.ts`)
- **Working Sets Only:** Exclude `isWarmup === true` sets.
- **Muscle Accounting:** For each completed/planned set of exercise $E$:
  $$\text{EffectiveSets}(m) += \text{factor}_{E,m} \quad (\text{direct}=1.0,\ \text{synergist}=0.5,\ \text{stabilizer}=0.25)$$
  - Example: `Barbell Back Squat` → Quads `1.0`, Glutes `0.5`, Adductors `0.5`, Lower Back `0.5`, Abs `0.25`.
  - Example: `Conventional Deadlift` → Hamstrings `1.0`, Glutes `1.0`, Lower Back `1.0`, Upper Back `0.5`, Grip/Forearms `0.5`, Quads `0.25`.
- **CNS / Systemic Load Score per Exercise:**
  $$\text{SetCNS} = \text{cnsCost}_{1..5} \times \text{IntensityMult}$$
  where `IntensityMult`:
  - `RPE < 7` (or `%1RM < 70%`) → `0.7`
  - `RPE 7–8.5` (`70–85%`) → `1.0`
  - `RPE 9–9.5` (`86–94%`) → `1.3`
  - `RPE 10` (`>= 95%`) → `1.6`
  - RPE wins when both are known. With neither, use `1.0`.
  - Session tier: `< 30` light, `30–<50` moderate, `>= 50` heavy.
  - Rolling 7-day tier: `< 90` light, `90–<180` moderate, `180–<270` high, `>= 270` needs a deload. Two consecutive days totalling `>= 100` within the last three days also count as high.
- **Joint Stress:** $\sum \text{sets} \times \text{IntensityMult} \times \text{jointStress}$ per week. High from 60 (shoulder, knee), 50 (elbow), 45 (hip, lower back), 30 (wrist, ankle, neck); moderate from half of that.
- **Local Readiness:** per session, `< 3` effective sets need 24h, `3–<6` need 48h, `>= 6` need 72h (small fast-recovering muscles 24h less, never under 24h). Stabilizer work is ignored.
- **Frequency & Recovery Warnings (3–6 days/week):**
  - **Direct + High-Overlap Guard:** Warn if the same muscle group gets **hard direct work (`RPE >= 8`) two consecutive days** (`>= 3` hard direct sets in both; small fast-recovering muscles are exempt).
  - **CNS Back-to-Back Guard:** Warn if a moderate or heavy session is followed by a **heavy** one the same or the next day, or if both load the lower back or shoulder hard (e.g., Heavy Squat + Heavy Deadlift or Heavy Deadlift + Max-Effort Row). Offer: shift order, drop 1 set, or swap second session's pull to a **Chest-Supported** variation!
  - **Weekly Direct Set Bands (rough reference, user-adjustable):**
    - Under-stimulated: `< 6` effective sets/wk (flag minor neglected muscles too!)
    - Sweet zone (maintenance → growth): `8–18` effective sets/wk
    - High fatigue / watch recovery: `> 20` effective sets/wk
    - The app blends ranges by `goalMix` (e.g., Biceps `4–14` for powerlifting, `8–20` for bodybuilding). Small muscles start at `2–12`, and the grip/core/mobility add-ons raise theirs by 2 sets.
  - **Deload Trigger Suggestion:** If `attendanceLog` shows 2+ days of `sleep <= 2` or `energy <= 2`, OR performance drops across 2 consecutive sessions with `soreness >= 4`, suggest a **Deload (-30–40% sets or -10–15% load)** for the week.

---

## 4. Powerlifting Programming Matrix (`powerliftingEngine.ts`, `slotLoads.ts`)

### e1RM Calculation (Epley formula, valid for reps 1–10; cap high-rep estimates!)
$$\text{e1RM} = \begin{cases} W & \text{if } R = 1 \\ W \times (1 + R / 30) & \text{if } 2 \le R \le 10 \end{cases}$$

### When to Train Each Intensity Zone
| Zone | %1RM | Typical Reps | Sets | RPE | Purpose / When to Use |
|---|---|---|---|---|---|
| **Test / Peaking Single** | `95–100%` | `1` | `1` top | `9.5–10` | Peak week / meet mock test ONLY (never weekly!). |
| **Heavy Skill / Overwarm** | `88–93%` | `1–3` | `1–2` | `8–9` | Strength block, peaking build-up, nervous-system prep. |
| **Primary Strength** | `80–87%` | `3–6` | `3–5` | `7.5–9` | Core progressive overload block. |
| **Volume / Technique** | `70–79%` | `5–8` | `3–5` | `6.5–8` | Accumulation block, reinforcing Technique Tweaks! |
| **Speed / Dynamic / Deload** | `55–68%` | `2–5` | `2–4` | `5–6.5` | Deload weeks, bar speed, recovery days. |

### Set-Count Logic (1 vs 2 vs 3+ Sets)
- **1 Top Set (+ optional back-offs):** Heavy single/double/triple at `RPE 8–9`, followed by `2–3` back-off sets at `-8%` to `-12%` weight (keeps fatigue low, skill high).
- **2 Sets:** Peaking taper, accessories near failure, or when user reports low energy / high CNS fatigue.
- **3–5 Sets:** Standard accumulation/volume work (`70–85%`), or hypertrophy accessories.

### Classic Systems (`programSystem`) — starting points, not dogma
| System | Fits | Core Idea |
|---|---|---|
| **Linear Progression** | Beginner | Same lifts, add 2.5–5 kg per session until it stalls. |
| **Texas Method** | Late beginner / intermediate | Weekly wave: volume day → light day → intensity day. |
| **5/3/1** | Intermediate, busy weeks | 4-week waves off a ~90% training max, slow steady jumps. |
| **GZCL** | Intermediate, likes structure | Tiers: T1 heavy main lift, T2 volume, T3 accessories. |
| **DUP** | Intermediate, 3–4 days | Rep range changes every session (e.g., 8s / 5s / 3s). |
| **High-Volume / Sheiko-style** | Advanced technique focus | Many submaximal sets at 70–80%, rarely near failure. |
| **Conjugate / Westside** | Advanced, varied equipment | Max-effort + dynamic-effort days, rotating variations. |
| **RTS / RPE** | Experienced at rating effort | Load autoregulated daily by `RPE` + fatigue drops. |
| **Peaking** | Meet or mock test, last 3–6 weeks | Volume down, intensity up, then taper. |

- **Commitment Window (`commitmentWeeks`):** agree on 12–16 weeks (3–4 months) up front (Peaking: its own 3–6 weeks). Review `e1RM` trend and adherence every 4 weeks; adjust load or volume inside the system first.
- Suggest switching only after the window ends, or earlier for pain/red flags, a schedule change, or the user explicitly asking.

### Sticking-Point Variation Selector
- **Squat:**
  - *Stuck in the hole / bottom* → Pause Squat (2–3s), Pin Squat (bottom), Tempo (3-1-0)
  - *Hips shoot up / forward fold* → Front Squat, High-Bar/Safety-Bar Squat, Quad & Upper-Back accessories
  - *Unstable torso* → Tempo + Bracing Belt drills, Ab Wheel/Dead Bug
- **Bench Press:**
  - *Stuck off chest* → Spoto Press, Long-Pause Bench (2–3s), Wide-Grip Bench (within comfort)
  - *Stuck mid-way / lockout* → Close-Grip Bench, Board/Block Press, Floor Press, Pin Press
- **Deadlift:**
  - *Off the floor* → Deficit Deadlift (1–2 in), Pause just off floor (2s), Quadriceps focus
  - *Knee / Lockout* → Block/Rack Pull (below/at knee), RDL, Heavy Hip Thrust, Upper-Back/Strap-assisted rows

### Lifting Belt per Lift (for the 2.3 guide)
| Lift | Placement | Tightness | Bracing |
|---|---|---|---|
| **Squat** | Around the navel, level | Snug: about one finger fits | Big breath down and 360° into the belt, hold through the rep. |
| **Deadlift** | Often slightly higher, or tilted up in front, so it does not dig into ribs/hips at the start | Often one hole looser than squat | Brace before gripping or at the top, re-brace every rep. |
| **Bench Press** | Optional; slightly above the navel, must not block the arch | Looser | Mostly a cue for trunk tightness and leg drive, smallest benefit of the three. |

---

## 5. Smart & Supported Swap Engine (`swapEngine.ts`)
Rank candidate replacements (filtering out unavailable equipment unless bodyweight/fallback) using weighted score:
- Same `movementPattern`: **+40 pts**
- Primary muscle overlap (Jaccard weighted by `factor`): **+35 pts**
- Matches **Supported** filter (`isSupported === true`, requested for lower-back fatigue/pain or simplicity): **+25 pts** bonus (and flag badge `مدعوم / ضهرك مسنود`)
- Lower CNS cost than original when user is fatigued (`fatigue/pain` swap reason): **+10 pts**
- Always display **why** the swap fits (e.g., *"نفس نمط السحب الأفقي + ضهرك مسنود على الكرسي"*).

---

## 6. Technique Tweaks Lab Protocol
- **Starting Baseline Heuristics (non-dogmatic — starting points only!):**
  - *Longer femur feel (Squat):* slightly wider stance + moderate toe flare (20–30°) + slight heel lift or low-bar option.
  - *Longer arms feel (Deadlift/Bench):* Conventional often feels smoother; moderate/narrower grip on Bench if shoulders feel jammed.
- **One-Variable Rule:** Encourage changing **ONLY 1 knob per experiment block** (e.g., test bar position High vs Low while keeping stance constant for 1–2 sessions).
- **Guided Test Queue:** Walk one knob's options in order across sessions (e.g., 5 stance widths), show tried vs remaining, resume next session, then move to the next knob starting from the best option found. The user can skip an option or stop any time; stop testing an option that causes joint pain.
- **Sweet-Spot Lock:** Suggest locking an experiment as `isSweetSpot = true` once it hits higher/equal `e1RM` at lower `RPE` AND `comfortScore >= 4` across ≥ 2 logged exposures.

---

## 7. Warm-up Ramp & Pre/Post Stretches (`warmupEngine.ts`)
1. **General Blood Flow (2–4 min):** Light incline walk / bike / row / jump rope.
2. **Joint Mobility / Dynamic Drills (3–5 min):** Matched to session split (hips/ankles/T-spine for Lower; shoulders/T-spine/wrists for Upper).
3. **Specific Activation (1–2 min):** Glute bridge/band pull-apart/dead-bug depending on lift.
4. **Barbell Ramp-Up Sets (auto-calculated from today's working weight $W$):**
   - Empty bar × `8–10`
   - `50% W` × `5`
   - `70% W` × `3`
   - `85% W` × `1–2`
   - *(If heavy `>= 90% 1RM` single planned, add `92% W` × `1`)*
   - Round all weights to nearest **2.5 kg** (or **5 lb**), counted from the bar so the plates always exist. Drop duplicates and anything `>= W`.
   - Within 10 kg (20 lb) of the empty bar: the bar alone. At or below it: no ramp.
   - Already warm from an earlier lift for the same muscles: only `70% × 3` and `85% × 1–2`.
   - No bar (machine, cable, dumbbells): `50% × 8` and `75% × 4`, or one `50% × 10` feeler up to 15 kg (35 lb).
5. **Pre vs Post:** Dynamic movement **before** lifting (never long static holds on primary prime movers right before max strength!). Static holds (`30–45s × 2`, or one 45s hold to stay within 5–8 min) **after** workout. No stretch offer in a session with a red flag.

---

## 8. Big 3 Computer Vision Form Check (`src/engine/formCheck/`)

> Powered by `@mediapipe/tasks-vision` Pose Landmarker (browser-local, lazy-loaded, NO training).
> **Scope strictly limited to: `Squat`, `Bench Press`, `Deadlift` and their variations.**

### Key MediaPipe Landmark Indices
- Shoulders: `11` (L), `12` (R) | Elbows: `13` (L), `14` (R) | Wrists: `15` (L), `16` (R)
- Hips: `23` (L), `24` (R) | Knees: `25` (L), `26` (R) | Ankles: `27` (L), `28` (R) | Foot Index: `31` (L), `32` (R)

### Confidence & Occlusion Gate
- Compute mean `visibility` for the active side landmarks (pick clearer side for Side 90°).
- If `visibility < 0.55` for key joint(s) during a rep → **suppress angle cues for that joint** and report `"الزاوية فيها تغطية — جرب زاوية الكاميرا البديلة"`.

### Recommended Camera Angles
| Lift | Primary Angle | Secondary Angle | Occlusion Note |
|---|---|---|---|
| **Squat** | Side `90°` (hip/knee height) | Front `0°` | Side checks depth, torso lean, bar path; Front checks knee valgus & hip shift. |
| **Bench Press** | **Oblique `30–45°` (front or rear)** | Front `0°` | Rack uprights & 20kg plates often hide elbow/shoulder at pure 90°! |
| **Deadlift** | Side `90°` (knee/hip height) | Front `0°` | Side checks hip height, torso/back delta, bar drift from midfoot. |

### Angle Equations & Starting Heuristic Thresholds
Compute 2D interior angle $\theta$ at vertex $B$ from points $A, B, C$:
$$\theta = \arccos\left(\frac{(A-B)\cdot(C-B)}{\|A-B\|\,\|C-B\|}\right) \times \frac{180}{\pi}$$

| Lift | Metric | How Measured | Cue Trigger (Adjustable heuristic) | Egyptian Arabic Cue |
|---|---|---|---|---|
| **Squat** | Depth | Compare hip `y` vs knee `y` (down = larger `y`) | Hip stays clearly above knee crease at bottom | "محتاج تنزل سنتي كمان عشان توصل لـ parallel" |
| **Squat** | Torso Fold ("Good Morning") | Trunk angle vs vertical Δ between bottom & mid-concentric | Trunk leans forward `> +12°` after leaving bottom | "وسطك بيطلع أسرع من صدرك — ركز إن صدرك يطلع مع البار" |
| **Squat** | Knee Cave (Front) | Horizontal ratio knee-width / ankle-width | Ratio drops `< 0.85` on ascent | "ركبتك بتدخل لجوه في الطلوع — افتحها مع اتجاه المشط" |
| **Squat** | Bar/Wrist Drift (Side) | Horizontal `x` delta of shoulder/mid-foot proxy | Noticeable drift forward `> 8–10%` of torso length | "وزنك بيروح لقدام — ثبت الضغط في نص القدم" |
| **Bench** | Wrist/Elbow Stack | Horizontal `x` alignment elbow vs wrist (oblique/front) | Persistent heavy flare/offset | "كوعك هارب تحت/جنب البار — اظبط زاوية الكوع عند اللمس" |
| **Bench** | Lockout Tilt (Front) | Vertical `y` difference between L/R wrists | Sustained delta `> 5%` shoulder width | "إيد بترفع أسرع من التانية — ركز على ضغط متوازن" |
| **Bench** | Path / J-Curve (Side/Oblique) | Wrist `x` travels back over shoulders on concentric | Straight-up stall vs drifting forward toward toes | "زق البار لفوق وورا شوية ناحية الـ rack" |
| **Deadlift** | Premature Hip Shoot | Hip rises vertically while shoulder `y` stalls at start | Early hip rise `> 10%` torso height before bar clears shin | "حوضك بيطير لفوق بدري — اضغط الأرض برجلك الأول وخلي صدرك مرفوع" |
| **Deadlift** | Torso/Back Rounding Delta | Compare trunk tilt setup vs pull (rough proxy since spine is approximated) | Sharp hunch change + hip/shoulder mismatch | "شد اللاتس واضغط صدرك قبل ما تسحب — ضهرك بيلين" *(flag as heuristic)* |
| **Deadlift** | Bar Drift Away | Wrist `x` vs ankle/midfoot `x` during pull | Bar swings forward away from leg | "قرب البار من القصبة — كأنك بتسحب في إبطك لورا" |

> **Important disclaimer in UI:** Always describe Form Check output as **"مساعد تدريبي تقريبي بالكاميرا (مش تقييم طبي أو تحكيمي رسمي)"**. Different body proportions legitimately yield different angles (especially Squat torso lean!). Link feedback directly into **Technique Tweaks Lab**.

---

## 9. Pain Triage & In-Session Relief Rules (STRICT SAFETY)
### Red Flags (`isRedFlag = true` → **HARD STOP**)
If user selects ANY of: `sharp_pain`, `numbness` (tingling/radiating), `instability` (joint giving way), `pop_swelling`, OR `severity >= 4` on a joint:
- **STOP the offending exercise immediately.**
- **NEVER suggest** "push through", heavy NSAIDs to mask pain, or aggressive stretching of an acute sharp injury.
- Advise gentle unloading + consulting a doctor/sports physiotherapist if persistent or worsening.

### Non-Red-Flag Mild Tightness / Stiffness / Fatigue (`tightness | soreness | fatigue`, `severity 1–3`)
1. Check form/setup cue (e.g., elbow flare on Bench, rounded lower back on Row, neck craning on Deadlift).
2. Suggest **safe in-session decompression / activation / grip change** (e.g., neutral grip, slightly narrower/wider range, slow eccentric, light band pull-apart, chest-supported swap).
3. Record issue so Coach reminds user of targeted prehab next time (e.g., rotator cuff/external rotation for shoulder, McGill Big 3/bird-dog for mild lower-back fatigue, wrist extensor work for lateral elbow).

---

## 10. Supplements ROI, Hidden Intake ("الفتات") & Evidence Checker

### Supplement ROI Rubric (`0..100`, `src/engine/nutritionEngine.ts`)
Weighted heuristic tailored to the user's `goalMix`, `reason`, and `monthlySuppBudget`:
- **Evidence Grade:** `strong` (+50), `moderate` (+30), `weak` (+10), `myth` (-20), `safety_caution` (cap score ≤ 25 & warn)
- **Goal Alignment:** matches user's active goal mix (+25 max)
- **Budget Fit:** `monthlyCostEst / monthlySuppBudget`:
  - `<= 25%` → +25 | `26–50%` → +15 | `> 50%` → -10 *(flags "ممكن يكون غالي مقارنة بالعائد — خلّي الأساسيات الأول!")*
  - The bonus is multiplied by the goal match, so being cheap never makes an irrelevant supplement look good. The `-10` is not.
  - No budget (`0`) or no price in the user's currency → `0`. Prices are **never** converted between EGP and USD.
  - Strong evidence + goal match `>= 95%` (creatine) always gets the full `+25`: a tight budget makes it the first buy.
- **Goal match:** `goalFit` (0..1 per discipline) averaged with the `goalMix` percentages as weights.
- **Caps:** need-based vitamins and minerals `<= 49` (the app cannot know a deficiency), anything below strong evidence `<= 74`.
- **Monthly cost:** `packPrice / packServings × weeklyServings × 30 / 7`.
- **Over budget:** suggest dropping the lowest score first until the stack fits. Never suggest dropping the best one.
- **Verdict Mapping:**
  - `>= 75`: `essential` (أساسي — يستاهل فلوسك)
  - `50–74`: `useful` (مفيد لو الميزانية سامحة)
  - `30–49`: `situational` (اختياري / مش أولوية)
  - `< 30`: `skip` (وفر فلوسك حالياً)
- **Priority Anchor Reminder:** Food, sleep, protein target, hydration, and creatine monohydrate almost always outrank fancy/exotic blends!

### Daily Schedule & Spacing (`supplementSchedule.ts`)
- **Slots:** fasted `07:30`, breakfast `09:00`, midday `13:30`, pre-workout `17:00`, post-workout `19:00`, before bed = bedtime - 45 min. All editable, and each supplement can have its own time.
- **Due:** from 15 min before to 90 min after. Later it is overdue, except training-day supplements and caffeine that would now cost sleep: those are never chased.
- **The day ends after bedtime**, not at midnight (4 h later at most), so a dose at 00:15 still counts for the day before.
- **Cautions (amber, never a diagnosis):** caffeine inside the 8 h before bedtime; zinc within 1 h of magnesium or a multivitamin; D3, omega-3 or a multivitamin on an empty stomach; zinc on an empty stomach (nausea).
- Never suggest doubling a missed dose.

### Hidden Intake ("الفتات") Rolling Weekly Thresholds
- Track **7-day totals** for `estKcal`, `estSugarG`, `estCaffeineMg`.
- Friendly visual insight (no shaming!): e.g., *"الصوصات ومشروبات الطاقة الأسبوع ده ضافوا ~1,400 كالوري و 95 جم سكر — دول تقريباً يعادلوا يوم كامل أكل!"*
- **Caffeine Cutoff Warning:** If user logs `energy_drink` or heavy `coffee_addon` within **8 hours of `profile.bedtimeHour`**, gently flag sleep/recovery impact!
  - Cutoff hour = `(bedtimeHour - 8 + 24) % 24`. The window is `cutoff <= now < bedtime`, on either side of midnight. The 5 hours after bedtime still warn ("ده وقت نومك").
  - One serving under 30 mg (e.g., chocolate) never triggers it. Supplements with caffeine count too.
- **Daily caffeine:** amber above 400 mg a day (drinks + supplements). A general caution for healthy adults, never worded as a medical rule.

### Evidence Checker Rules (e.g., NAC / فوار أستيل سيستين)
1. Check `db.aiCache` (normalized key) FIRST → return instant cached card if unexpired.
2. When querying LLM via `worker/`, enforce structured output:
   - What is it? (Plain Arabic explanation, distinguishing medical/mucolytic use vs gym hype where relevant, e.g., NAC!)
   - Evidence grade (`strong | moderate | weak | myth | safety_caution`)
   - Real gym benefit vs marketing hype
   - Potential side effects / medication interactions caution
   - Verdict tailored to *user's budget & goal*
   - `suggestedSearchTerms[]` for client-built PubMed/Examine links (NEVER invent URLs or fake study DOIs!).
