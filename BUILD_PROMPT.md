# BUILD PROMPT — "What-If Machine" (cricket counterfactual simulator)

You are building a complete, deployable web app. Read this entire file before writing any code. Work in the phases listed at the end, run tests and commit after each phase, and stop to report at each checkpoint. Ask me before making any major deviation from this spec.

---

## 1. Context and goal

This is a take-home assignment: "Build one AI-powered artifact that solves a real problem fans face while following a live sports match." It is judged on: problem identification, understanding of sports fans, creativity and originality, use of AI, UI and design, and execution. The deliverables are a **working public link** and a 200-word note.

**The fan problem.** After every close match, fans argue about counterfactuals: "if that catch had been taken we'd have won", "if Dhoni had batted for Mumbai they'd have chased it". These arguments have no referee. Win-probability graphs and highlights only look at what happened. Nothing lets a fan *change* a moment and see what would likely have followed.

**The product.** The What-If Machine lets a fan pick a famous IPL run chase, change one moment (or swap one player), and then re-simulates the rest of the chase thousands of times from real ball-by-ball data. It reports how much the change moves the result, and an AI turns the numbers into a short alternate-timeline story. The AI also lets the fan type the change in plain English.

**Scope (hard limits).**
- Cricket only. IPL (T20) only. Second-innings **chases** only (clear win/lose).
- Two modes: (1) **Rewrite a moment**, (2) **Swap a player**.
- Do NOT build football, F1, hockey, rule-change simulation, or era-vs-era duels. Put those in a "Future work" section of the README only.

**Development machine.** The laptop has 8 GB RAM and no GPU. Keep tooling light: no heavy ML libraries, stream and process data in small steps, and make the simulation run in the browser.

**Things to ask me at the very start** (then continue): (a) whether I already have a Vercel account/login, (b) whether I have a list of favourite chases I want featured. **Do not ask me for the API key: it is provided in a separate `.env` file (see "Secrets and API key" below).**

---

## 2. Tech stack

- **Frontend:** Vite + React + TypeScript + Tailwind CSS. Mobile-first (design at 360 px width, scale up to desktop).
- **Simulation engine:** a pure TypeScript module with no UI dependencies, run inside a **Web Worker** so the UI never freezes. Seeded PRNG (e.g. mulberry32 or xoshiro128) so results are reproducible.
- **Data prep:** a Python 3 script in `scripts/` using only the standard library plus, if truly needed, `numpy`. Stream files one at a time (low memory).
- **AI backend:** serverless functions in `/api` (Vercel format), calling the **Google Gemini API** (use the current official Google GenAI SDK for Node; check the current Gemini API docs for the SDK name, structured-JSON output support, and valid model IDs rather than guessing). The API key must **never** reach the browser.
- **Tests:** Vitest for the engine and data-model logic. One Playwright smoke test is optional.
- **Deploy:** Vercel (static build + `/api` functions). Provide `vercel.json` if needed and exact deploy steps in the README.
- **Env vars:** `GEMINI_API_KEY`, `GEMINI_MODEL`. Provide `.env.example` (no real key in it). For `GEMINI_MODEL`, look up the current Gemini model IDs in Google's docs and pick a fast, low-cost model that supports structured JSON output; make it changeable via the env var.

### Secrets and API key (read carefully)
- I will place a file named `.env` in the project root containing `GEMINI_API_KEY`. (In Google AI Studio my key is labelled "dream"; that label is not part of the key.) Read it only from the environment on the server side.
- Before anything else, create `.gitignore` entries for `.env`, `.env.*` (except `.env.example`), and raw data downloads, and confirm `.env` is not tracked by git.
- Never write the key into source files, this prompt, the README, tests, logs, build output, or the browser bundle. Never print it in the terminal. On Vercel it is set as an environment variable in the project settings, not committed.
- The free Gemini tier has rate limits, so the caching, rate limiting and fallback behaviour in the AI section are essential, not optional.
- Use a pinned lockfile and commit often with clear messages.

---

## 3. Data

**Source:** Cricsheet IPL ball-by-ball data (JSON). Download the IPL JSON archive from the Cricsheet downloads page at `https://cricsheet.org/downloads/` (open that page, find the IPL JSON file listed there, and use its link; do not guess file URLs). Verify the current data format yourself. Check Cricsheet's licence and credit it properly in the app footer and README.

**Step 0 (before designing anything): inspect the real files.** Print the structure of two or three match files (info, registry/people ids, innings, overs, deliveries, runs, extras, wickets with `fielders`). Cricsheet has changed field names over time (e.g. `batter` vs `batsman`), so write the parser against what is actually in the files and handle both. Use the registry's unique player ids as the player key; keep display names for the UI.

**Important data limits — never paper over these in the UI or the AI text:**
- Cricsheet records dismissals and who took the catch. It does **not** record dropped catches, missed chances, or fielder positions. So "the catch that was dropped" can only be modelled by the user picking that ball and editing its outcome. Never state that a drop happened unless it comes from `data/curated_notes.json` that *I* supply.
- Captaincy, tactics, pitch, dew, and form are not in the data. The model only knows batting and bowling outcome rates.

### Data prep output (`public/data/`)
Keep the total payload small (target < 3 MB gzipped), loaded lazily:
1. `league.json` — league-wide outcome rates by phase (powerplay overs 1–6, middle 7–15, death 16–20) and by wickets-in-hand bucket.
2. `players.json` — id, display name, and **per-season counts by phase** for batting and bowling over the delivery-outcome categories (see §4). Per-season storage lets the app build "rates using only seasons *before* the match being replayed" (no hindsight) by summing earlier seasons.
3. `matches/index.json` — list of all IPL chases with metadata (teams, venue, date, season, target, result, margin, final-over finish flag).
4. `matches/<id>.json` — for each **curated** match only: the full ball-by-ball for both innings, both lineups in batting order, the real bowling order by over, and the actual result.
5. `calibration.json` — output of the calibration job (§5).
6. `narratives/<id>.json` — pre-written fallback narratives (see §7).

### Curated matches
Scan the index and shortlist 6–8 dramatic chases (e.g. won/lost off the last over, ≤ 2 wickets or ≤ 2 balls margin, or very large targets). Show me the list with a one-line reason each, and let me approve or swap before building the UI around them. For each, also compute the 3–5 biggest swing balls (§5.4) to feature as suggested moments.

---

## 4. Simulation engine (the core — build this with care)

### 4.1 Ball outcome model
Each delivery produces one outcome from a fixed category set, for example:
`dot, 1, 2, 3, 4, 6, wicket, wide, noball, bye/legbye` (decide the exact set after inspecting the data; keep it small; model extra runs on wides/no-balls simply).

For batter *b*, bowler *w*, phase *p* and wickets-in-hand bucket *h*, compute outcome probabilities with the **odds-ratio method**:

`P(o) ∝ B(o|b,p) · W(o|w,p) / L(o|p,h)`, then normalise.

Where `B`, `W` are the batter's and bowler's observed outcome rates and `L` is the league rate. Apply **shrinkage** to every rate toward the league rate: `rate = (count + k·league) / (n + k)`, with `k` around 60 balls (tune it in calibration). Rookies and low-sample players therefore regress toward average, and the UI must show a **"limited data" badge** when a player has fewer than ~60 balls in a phase.

Add a **chase-pressure adjustment**: batting outcome rates shift with the required run rate (RRR) relative to the current run rate. Fit this from the data (e.g. bucketed multipliers on boundary/dot/wicket probabilities by RRR bucket and phase). This is what makes chases behave like chases. Validate it in calibration; do not keep it if it does not improve the Brier score.

Free hit after a no-ball: a batter cannot be dismissed except by run-out; model wicket probability on free hits as a small run-out rate.

### 4.2 Match mechanics
Implement faithfully and unit-test each:
- Legal-ball counting; wides and no-balls add runs and do not advance the over; 6 legal balls per over; 20-over innings; 10 wickets.
- Strike rotation on odd runs and at the end of each over.
- A wicket brings in the next batter in the batting order; the non-striker stays.
- Bowler cap of 4 overs; a bowler cannot bowl consecutive overs.
- The chase ends immediately when the target is reached or on all out / 20 overs.
- **Bowler selection:** for each over, use the real bowler from the actual match if legal; otherwise (the chase lasted longer or shorter than reality, or a swap occurred) choose from the fielding team's remaining-quota bowlers with a sensible heuristic (e.g. prefer best death-over rates in overs 16–20, spread overs otherwise).
- **Batting order:** use the real order; a swapped-in player takes the swapped-out player's slot.

### 4.3 Counterfactual edits
Define a typed `Edit` (validate with zod):
- `change_ball { over, ball, newOutcome, runs? }` — replace the real outcome of that delivery.
- `reprieve { over, ball, runsInstead }` — the dismissed batter survives; the next batter does not come in.
- `add_wicket { over, ball }`
- `swap_player { role: "bat" | "bowl", outPlayerId, inPlayerId, fromBall?: {over, ball} | "start" }`

To apply an edit: replay the real deliveries as a fixed **prefix** up to the edited ball, apply the edit, then simulate the remainder. For `swap_player` with `"start"`, simulate the whole chase from ball 1 against the real target.

### 4.4 Monte Carlo and outputs
- Default **N = 5,000** simulated remainders, adjustable; run in a Web Worker with progress events.
- Always also run the **baseline** (no edit) from the same starting ball. Use **common random numbers** (same seed stream) for baseline and edited runs to cut noise.
- Report: baseline win % and edited win %, the **delta in percentage points** (the headline number), a 95% interval (`1.96·sqrt(p(1-p)/N)`), the distribution of outcomes (win by wickets / lose by runs bucket), the distribution of final scores, expected final score, and ~40 sample trajectories (cumulative runs vs balls) for animation.
- The headline must be the **delta versus the baseline simulation**, not "the real result flips X%". The real result is a single sample; the baseline is the fair comparison. Also show "Real result: …" for context.

### 4.5 Required engine tests
- Determinism: same seed → identical output.
- Invariants: balls ≤ 120 legal, wickets ≤ 10, no bowler > 4 overs, runs monotonic, innings ends correctly.
- **Replay fidelity:** replaying the full real innings with no edit and prefix = entire innings reproduces the actual final score and result exactly.
- Edit tests: a `reprieve` keeps the batter at the crease and does not consume the next batter; a swap changes the batter at the right slot.

---

## 5. Calibration and swing detection

### 5.1 Calibration job (`scripts/` or a TS script)
For many chases (held out properly: build rates only from matches **before** the evaluated match's date), take states at several points (e.g. after 30, 60, 90, 108 legal balls), predict win probability with the engine, and compare with the real results. Output a **reliability curve** (predicted vs actual in 10 bins), Brier score, and sample size to `calibration.json`. Iterate on `k` and the pressure adjustment until reasonable; report honestly if the model is overconfident.

### 5.2 "How it works" page
Show the reliability diagram, the Brier score, a plain-language model description, and a **limitations list** (no dropped-catch data, fielding and captaincy not modelled, small samples regress to average, simulation is a likelihood, not a prophecy). Credit Cricsheet.

### 5.3 Pre-match no-hindsight rule
When replaying a match, use only seasons strictly before that match's season for player rates (fall back to league rates, with the "limited data" badge, when none exist).

### 5.4 Swing detection
When a match loads, estimate win probability before and after each real ball in the chase using a quick Monte Carlo (≈ 400 sims per state, in the worker). The balls with the largest absolute swing become **glowing markers** on the timeline and the "Suggested moments" list. The win-probability curve itself is only a supporting visual; the product is the counterfactual, not the graph.

---

## 6. UI and design

**Feel:** a premium, modern sports-night product — not a template. Dark "stadium night" theme, confident typography, restrained motion. Avoid generic gradient-purple AI aesthetics and avoid stock icon-grid layouts.

- **Type:** a bold condensed display face for headlines and big numbers (e.g. Bebas Neue, Oswald or similar) plus a clean text face (e.g. Inter). Use Google Fonts with proper fallbacks.
- **Colour:** neutral near-black surfaces, one accent for actions, and **team-colour theming** per match (small config map of IPL team colours with a neutral fallback). Check contrast (WCAG AA).
- **Responsive:** design for 360 px first; use a bottom sheet on mobile and a side panel on desktop.
- **Accessibility:** keyboard operable, ARIA labels on ball chips ("Over 12, ball 3: four runs"), visible focus, respect `prefers-reduced-motion`.
- **Performance:** first load fast on 4G, lazy-load match data, no layout shift.

### Screens
1. **Home.** Hero line (e.g. "Settle cricket's greatest arguments"), a one-line explanation, a carousel/grid of the curated chases (teams, scoreline, a hook such as "Lost off the last ball — was the 14th over the real turning point?"), and a plain-English input ("Ask a what-if…").
2. **Match view.** Scoreboard header with team colours. A horizontally scrollable **over ribbon**: each ball a chip, coloured by outcome (dot, 1–3, four, six, wicket), grouped by over, with glowing swing markers. Tapping a ball opens the **"Rewrite this moment"** sheet.
3. **Rewrite sheet.** Quick actions: *Make it a wicket · Reprieve (batter survives) · Dot ball · Four · Six · Swap a player…*, plus the natural-language box. Show the interpreted edit as an editable chip ("Interpreting as: reprieve, 16.4, Pollard survives") before running.
4. **Swap Player mode.** Pick who to remove and who to add (search by name, only players with data). Show each player's phase rates and data-confidence badges. Explicitly note that this models batting/bowling numbers only.
5. **Run animation.** About 1.5–2 s: the sample trajectories fan out on a canvas (runs vs balls against the target line) while a counter ticks up to N simulations, then converge.
6. **Result card.** Huge delta number (e.g. **+27 pts**), baseline vs changed win %, real result, outcome distribution, score histogram, the AI story, a **tone selector** (Commentator · Hinglish · Plain), the caveat line, and **Share** (renders a clean PNG card, e.g. with `html-to-image`; include the "simulated, not real" wording on the card). Below it: a follow-up input ("and if the bowler were different?").
7. **How it works** page (§5.2) and a footer crediting Cricsheet and stating clearly: *"Simulations use historical data and are estimates, not predictions."*

---

## 7. AI layer (must be visibly central to the product)

All AI calls go through `/api/ai`, which accepts a `mode` and returns validated JSON. Use the Gemini model set in `GEMINI_MODEL`. Use Gemini's structured-output (JSON schema) feature for `parse`, and validate again with zod.

1. **`parse`** — turns the fan's plain-English what-if into an `Edit` (§4.3). The server prompt is given the match context (lineups with player ids, the real ball log for the relevant overs) and the previous edits for follow-ups. It returns strict JSON matching the zod schema, or a single clarifying question if ambiguous. **Validate the result in code** (ball exists, players belong to the right team, role is legal). If invalid, show the clarification, not an error.
2. **`narrate`** — receives only the engine's numbers plus names, and writes an alternate-timeline story of about 100–130 words in the chosen tone (Commentator / Hinglish / Plain), plus one honest caveat line. Hard rules in the system prompt: use **only** the supplied numbers and facts, never invent events, never claim a catch was dropped, never predict, keep a respectful tone toward real players. Add a **number guard**: extract numbers from the output and check they appear in the supplied facts; if not, retry once, then fall back to a template narrative.
3. **`explain_swings`** — a one-sentence plain explanation for each suggested swing moment, using only the computed swing data.
4. **Follow-ups** reuse `parse` with the conversation history so "and if the bowler were different?" becomes a new edit and runs again.

**Resilience (important for the evaluator's experience):**
- If the API fails, is rate-limited, or the key is missing, the app must still work: use **pre-written fallback narratives** generated at build time by a `scripts/generate_narratives` job (cached in `public/data/narratives/`) and template-based explanations, and show a subtle "AI offline — showing saved story" label.
- Server safeguards: cap request body size, cap input text at 300 characters, cap the maximum output tokens, add simple per-IP rate limiting, never log the key, and treat user text as untrusted (the model only ever outputs schema-validated JSON for `parse`).

---

## 8. Repo layout (suggested)

```
/api            serverless functions (ai.ts + shared schema)
/scripts        prepare_data.py, calibration, generate_narratives
/src
  /engine       pure TS simulation (+ tests)
  /workers      sim worker
  /components   UI
  /pages        Home, Match, HowItWorks
  /lib          data loading, formatting, team colours
/public/data    generated JSON
/data           curated_notes.json (only facts I supply), raw downloads (git-ignored)
README.md       architecture, how to run, deploy steps, limitations, future work, 200-word note draft
```

---

## 9. Phases and checkpoints

Stop and report after each phase with what was done, test results, and anything that needs my decision.

- **Phase 0 — Explore.** Ask the §1 questions. Download the Cricsheet IPL JSON data from the downloads page, inspect the format, summarise it, propose the exact outcome categories and the curated-match shortlist.
- **Phase 1 — Data prep.** Build `prepare_data.py`, generate the JSON, report file sizes.
- **Phase 2 — Engine.** Implement the model and mechanics, all tests in §4.5 passing, including replay fidelity.
- **Phase 3 — Calibration.** Run the calibration job, tune, and show me the reliability results and Brier score honestly.
- **Phase 4 — UI.** Build all screens with the engine in a Web Worker, including swing markers and the result card. Deliver a fully working app with AI stubbed using fallback narratives.
- **Phase 5 — AI layer.** Implement `/api/ai` (parse, narrate, explain_swings, follow-ups), the number guard, validation, rate limiting, and the fallback path. Generate the fallback narratives.
- **Phase 6 — Polish and deploy.** Accessibility pass, mobile testing, performance check, README, 200-word note draft, Vercel deployment, and a final end-to-end test of the public link (including with the API key missing, to confirm the fallback works).

---

## 10. Definition of done

- [ ] Public Vercel link works on mobile and desktop; no console errors.
- [ ] 6–8 curated chases load and run both modes.
- [ ] A user can type a plain-English what-if and see an interpreted, editable edit before running.
- [ ] Headline result is the delta versus the no-change baseline, with a confidence interval.
- [ ] Engine tests pass, including replay fidelity and determinism.
- [ ] Calibration page shows a real reliability diagram and Brier score.
- [ ] AI story passes the number guard; the app degrades gracefully with no API.
- [ ] Limitations are stated in the UI (no dropped-catch data, no captaincy/fielding model, estimates not predictions).
- [ ] API key is only server-side; `.env` is git-ignored and was never committed (check git history too).
- [ ] README includes setup, deploy steps, architecture, limitations, future work (Rule Lab, Era Duel, football), and a ≤ 200-word submission note covering: the fan problem, how the solution helps, and the AI tools used (Google Gemini for plain-English parsing and storytelling; Claude Code for building), with a plain statement that simulations are built from historical data and are estimates.

**Rules of engagement:** never invent cricket facts or events; every number shown must come from the data or the engine; prefer simple, readable code; keep dependencies few; and tell me when a requirement is unclear instead of guessing.
