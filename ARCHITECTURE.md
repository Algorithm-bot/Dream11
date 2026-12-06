# What-If Machine: Architecture Documentation

> **End-to-end technical specification for the IPL Chase What-If Simulator**  
> Version: 2.1 | Last Updated: 2026-12-06

---

## 1. Project Overview & Tech Stack

### 1.1 Purpose
The What-If Machine is an interactive web application that lets users explore counterfactual scenarios in famous IPL second-innings chases. Users select a historical match, edit specific balls (change outcome, add wicket, reprieve a batter, swap players), and the system runs 5,000 Monte Carlo simulations using a probabilistic cricket model to show how that moment rewrites history.

### 1.2 Tech Stack

| Layer | Technology | Version |
|-------|------------|---------|
| **Frontend Framework** | React | 18.2+ |
| **Build Tool** | Vite | 5.x |
| **Language** | TypeScript | 5.x (strict mode) |
| **Styling** | CSS Custom Properties + CSS Layers | Native CSS |
| **Design System** | Warm Retro-Minimalist / Soft Neo-Brutalist | Custom |
| **State Management** | React Hooks (useState, useRef, useCallback, useEffect) | Built-in |
| **Off-thread Compute** | Web Workers | Native Web API |
| **Random Number Generation** | Mulberry32 (seeded PRNG) | Custom |
| **Data Source** | Cricsheet (JSON static files) | Open data |
| **Deployment Target** | Static hosting (Vercel/Netlify/GitHub Pages) | — |

### 1.3 Key Architectural Decisions

1. **Engine in Pure TypeScript** — Simulation logic (`src/engine/`) has zero React/UI dependencies. Enables testing, Web Worker portability, and potential Node.js reuse.
2. **Common Random Numbers (CRN)** — Baseline and counterfactual simulations share the same seed per iteration. Dramatically reduces variance; the delta (swing) is estimated with ~10× fewer iterations than independent runs.
3. **Web Worker Offloading** — 5,000 iterations × full innings simulation runs in a dedicated Web Worker. Main thread stays responsive; progress updates via `postMessage`.
4. **Design Tokens as CSS Custom Properties** — All colors, spacing, typography, shadows, radii defined in `:root` in `src/index.css`. Components consume via `var(--token)`. Single source of truth; themeable.
5. **CSS @layer Architecture** — Three layers: `base`, `components`, `utilities`. Predictable cascade; no specificity wars.
6. **No-Hindsight Data Policy** — Player rates use only seasons *strictly before* the match season. Prevents leakage; matches real-world decision context.

---

## 2. End-to-End System Architecture & Data Flow

### 2.1 High-Level Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            USER INTERACTION                                 │
│  (Select match → Click ball → Choose edit → Run simulation → View results) │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        REACT APPLICATION (Main Thread)                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌────────────────┐ │
│  │  Home Page   │  │ Match Page   │  │  Components  │  │   UI State     │ │
│  │  (MatchPicker)│─▶│  (OverRibbon,│  │  (Cards,     │  │  (pendingEdits,│ │
│  │              │  │   RewriteSheet,│  │   Tabs,      │  │   simulation,  │ │
│  │              │  │   ResultCard)  │  │   Badges)    │  │   trajectories)│ │
│  └──────────────┘  └──────┬───────┘  └──────────────┘  └────────────────┘ │
│                           │                                                │
│                    transformMatchDataForEngine()                          │
│                           │                                                │
│                           ▼                                                │
│                  ┌──────────────────┐                                    │
│                  │  Web Worker      │                                    │
│                  │  (simWorker.ts)  │                                    │
│                  └────────┬─────────┘                                    │
└───────────────────────────│──────────────────────────────────────────────┘
                            │ postMessage: {type: 'simulate', payload}
                            ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      SIMULATION ENGINE (Worker Thread)                      │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    simulateMatch()                                    │  │
│  │  1. Parse edits → find earliest edit point                          │  │
│  │  2. Run BASELINE: replay prefix, simulate remainder (NO edits)      │  │
│  │  3. Run EDITED:   same seed, same prefix, ALL edits applied         │  │
│  │  4. Aggregate: win%, distributions, trajectories, 95% CI            │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                           │                                                │
│              ┌────────────┼────────────┐                                  │
│              ▼            ▼            ▼                                  │
│       ┌────────────┐ ┌──────────┐ ┌────────────┐                         │
│       │ simulate   │ │ process  │ │   model    │                         │
│       │ Remainder  │ │ Ball     │ │ (odds-ratio│                         │
│       │ (loop)     │ │ (state)  │ │  + shrink) │                         │
│       └────────────┘ └──────────┘ └────────────┘                         │
│              │            │            │                                  │
│              ▼            ▼            ▼                                  │
│       ┌────────────┐ ┌──────────┐ ┌────────────┐                         │
│       │  Mulberry32│ │  League  │ │  Player    │                         │
│       │  (PRNG)    │ │  Rates   │ │  Rates     │                         │
│       └────────────┘ └──────────┘ └────────────┘                         │
└─────────────────────────────────────────────────────────────────────────────┘
                            │ postMessage: {type: 'result', payload}
                            ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        REACT APPLICATION (Main Thread)                      │
│  ResultCard renders: win probability, swing, confidence interval,          │
│  distributions, trajectories, narrative                                    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 File Structure

```
src/
├── components/
│   ├── Header.tsx              # Top navigation, brand
│   ├── MatchPicker.tsx         # Match browser with filters (curated + all)
│   ├── OverRibbon.tsx          # Ball-by-ball timeline, clickable chips
│   ├── RewriteSheet.tsx        # Bottom/side panel: change ball, reprieve, add wicket
│   ├── SwapPlayerSheet.tsx     # Player swap panel (batter/bowler)
│   ├── RunAnimation.tsx        # Doctor GIF + progress bar during simulation
│   ├── ResultCard.tsx          # Results dashboard (tabs: Summary, Distributions, Trajectories)
│   ├── WelcomeOverlay.tsx      # First-time user onboarding modal
│   └── index.ts                # Barrel exports
├── engine/                     # PURE TYPESCRIPT - NO REACT DEPENDENCIES
│   ├── simulate.ts             # Core simulation: state machine, Monte Carlo loop
│   ├── model.ts                # Odds-ratio model, shrinkage, pressure adjustment
│   ├── prng.ts                 # Mulberry32 (seeded PRNG) + Xoshiro128**
│   └── types.ts                # Engine types: BallState, InningsState, Edit, LeagueRates, etc.
├── pages/
│   ├── Home.tsx                # Landing: hero, what-if input, MatchPicker
│   └── Match.tsx               # Match view: timeline, pending edits, simulation, results
├── workers/
│   └── simWorker.ts            # Web Worker: deserializes data, runs simulateMatch, posts results
├── lib/
│   ├── data.ts                 # loadMatchData, loadLeagueRates, loadPlayersData (fetch JSON)
│   ├── teamColors.ts           # Team color palette, CSS var generator
│   └── format.ts               # Date formatting utilities
├── types.ts                    # UI types: MatchSummary, FullMatchData, Edit (UI format), SimResult (UI format)
├── index.css                   # DESIGN SYSTEM: tokens, layers, components, utilities
├── main.tsx                    # React entry point
└── App.tsx                     # Routing: Home ↔ Match
```

### 2.3 Data Flow Details

#### 2.3.1 Static Data Loading (Build/Load Time)
| File | Source | Purpose |
|------|--------|---------|
| `/data/matches/index.json` | Cricsheet processed | List of all chases (MatchSummary[]) |
| `/data/matches/{match_id}.json` | Cricsheet processed | Full ball-by-ball data (FullMatchData) |
| `/data/league.json` | Aggregated from Cricsheet | League rates by phase/wicket bucket |
| `/data/players.json` | Aggregated from Cricsheet | Player rates by season/phase/role |

#### 2.3.2 Runtime Data Transformation

**MatchPage → Engine Format** (`transformMatchDataForEngine` in `Match.tsx:110-146`):
```typescript
// Input: FullMatchData (UI format with snake_case, ballIndex)
// Output: Engine matchData (camelCase, over/ball for edits)
{
  target: number,
  battingTeam: string,      // team2 (chasing)
  bowlingTeam: string,      // team1 (defending)
  battingOrder: string[],   // from data.batting_order
  bowlingOrder: Record<number, string>, // over -> bowler
  availableBowlers: string[],
  playerIds: Record<string, string>,   // name -> ID mapping
  ballLog: BallState[],     // transformed from data.balls
  season: string | number,
}
```

**UI Rates → Engine Rates** (`simWorker.ts:67-131`):
- `total_balls` → `totalBalls`
- `balls_faced` → `ballsFaced`
- `balls_bowled` → `ballsBowled`
- Nested structure reorganized for O(1) lookup by `playerId` + `season` + `phase` + `role`

---

## 3. Core Features & User Workflows

### 3.1 User Journey

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   HOME      │───▶│  MATCH      │───▶│  EDIT       │───▶│  SIMULATE   │───▶│  RESULTS    │
│  (MatchPicker)   │  (Timeline) │    │  (Sheets)   │    │  (Worker)   │    │  (ResultCard)│
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
      │                  │                  │                  │                  │
      ▼                  ▼                  ▼                  ▼                  ▼
  • Search/Filter   • Click ball      • Change outcome   • 5000 iterations   • Win% baseline
  • Curated list    • See context     • Reprieve          • CRN variance       • Win% edited
  • What-if input   • Pending edits   • Add wicket        • Progress bar       • Swing (delta)
  • Hero + cursor   • Swap player     • Swap player       • Doctor GIF         • 95% CI
                                         • Multi-edit list   • Same seed          • Distributions
                                                                      • Trajectories
```

### 3.2 Key Features

| Feature | Component | Description |
|---------|-----------|-------------|
| **Match Discovery** | `MatchPicker` | Curated famous chases + full archive with search (team, venue, season), filters (season, team, result) |
| **Plain-English What-If** | `Home` | Text input → future: NLP parse → auto-fill edit sheet |
| **Ball-by-Ball Timeline** | `OverRibbon` | Visual over/ball chips; color-coded outcomes; wicket highlights; click → edit |
| **Counterfactual Edits** | `RewriteSheet` | 4 types: Change Outcome, Reprieve (save batter), Add Wicket, Swap Player |
| **Multi-Edit Scenarios** | `Match.tsx` | Build a list of edits (one per ball max); latest edit on same ball wins; run all together |
| **Off-Thread Simulation** | `simWorker` + `RunAnimation` | 5000 iterations in Web Worker; progress bar + Doctor GIF; main thread free |
| **Statistical Results** | `ResultCard` | Tabs: Summary (win%, swing, CI), Distributions (runs/wickets), Trajectories (40 sample paths) |
| **First-Time Onboarding** | `WelcomeOverlay` | 3-step modal explaining concept, edits, simulation; persists dismissal in localStorage |

### 3.3 Edit Types (Engine Format)

| Type | Fields | Description |
|------|--------|-------------|
| `change_ball` | `over`, `ball`, `newOutcome`, `runs?` | Replace ball outcome (dot, 1, 2, 3, 4, 6, wicket, wide, noball) |
| `reprieve` | `over`, `ball`, `runsInstead` | Ball had wicket; batter survives, scores `runsInstead` (0-6) |
| `add_wicket` | `over`, `ball` | Force wicket on a non-wicket ball |
| `swap_player` | `role` ('bat'/'bowl'), `outPlayerId`, `inPlayerId`, `fromBall` | Replace batter/bowler from specific ball or `start` |

**Constraint**: Only one edit per (over, ball) for `change_ball`/`reprieve`/`add_wicket`. Latest replaces previous. `swap_player` can stack at different `fromBall` points.

---

## 4. Simulation Engine Logic & State Machine

### 4.1 Core Loop: `simulateRemainder` (engine/simulate.ts:356-549)

```typescript
simulateRemainder(options) {
  // 1. Initialize PRNG with iteration-specific seed (seed + i * 1000)
  // 2. Replay prefixBalls (historical balls BEFORE earliest edit)
  //    → Deterministic replay using actual outcomes
  // 3. Loop while innings in progress:
  //    a. Check for swap_player edits at this delivery
  //    b. Check for ball edits (change_ball, reprieve, add_wicket) at this (over, ball)
  //    c. If edit exists: use forced outcome
  //       Else: sample outcome probabilistically via getBallOutcomeProbs()
  //    d. processBall() → update InningsState, create BallState record
  //    e. Check termination: win / all out / overs complete
  //    f. Handle over boundary: swap strike, select next bowler
  //    g. Update RRR/CRR
  // 4. Return { result, finalRuns, finalWickets, ballLog }
}
```

### 4.2 Innings State Machine (`InningsState` in engine/types.ts:120-143)

```
INITIAL STATE (createInitialInningsState)
    │
    ▼
┌──────────────────────────────────────────┐
│         processBall() per delivery       │
│  1. Apply outcome (runs, wicket, extras) │
│  2. Check WIN (runs >= target)           │
│  3. Check ALL OUT (wickets >= 10)        │
│  4. Check OVERS DONE (legalBalls >= 120) │
│  5. If legal ball: legalBalls++, ballInOver++     │
│  6. If over complete (ballInOver >= 6):           │
│       - over++, ballInOver = 0             │
│       - Swap striker/non-striker           │
│       - Select next bowler (no consecutive, │
│         max 4 overs, death-over specialists) │
│  7. Else if legal ball: rotate strike on odd runs  │
│  8. Update RRR = (runsToWin / ballsRemaining) * 6  │
│     Update CRR = (runs / legalBalls) * 6           │
│  9. If wicket: new striker = next batter          │
└──────────────────────────────────────────┘
    │
    ├──▶ WIN  → isChaseOver=true, result='win'
    ├──▶ LOSE → isChaseOver=true, result='lose'
    └──▶ CONTINUE → next ball
```

### 4.3 Bowler Selection Logic (`selectNextBowler` in simulate.ts:77-164)

1. **Real bowling order**: If `bowlingOrder[nextOver]` exists, is not last bowler, and has < 4 overs → use it.
2. **Heuristic candidates**: Available bowlers with < 4 overs, not last bowler.
3. **Death overs (16-20)**: Score candidates by historical death bowling (dots ↑, boundaries ↓, wickets ↓). Weighted random from top 3.
4. **Fallback**: Random from candidates.

### 4.4 Common Random Numbers (CRN) Implementation

```typescript
// In simulateMatch() (simulate.ts:553-698)
// SAME seed for baseline and edited runs
const seed = config.seed ?? 12345;

// Per-iteration seed deterministically derived
for (let i = 0; i < iterations; i++) {
  const iterSeed = seed + i * 1000;  // ← CRN: same i = same random stream
  
  // Baseline: NO edits
  baseResult = simulateRemainder({ ..., seed: iterSeed, edits: [] });
  
  // Edited: SAME iterSeed, ALL edits
  editedResult = simulateRemainder({ ..., seed: iterSeed, edits: allEdits });
}
```

**Why CRN matters**: Variance of `delta = edited - baseline` is reduced because shared randomness cancels out. Standard error of delta ≈ √(p₁(1-p₁)/n + p₂(1-p₂)/n - 2ρ√(...)). With CRN, ρ ≈ 0.9 → 10× variance reduction vs independent runs.

---

## 5. Mathematical & Statistical Calculations

### 5.1 Outcome Probability Model: Odds-Ratio Method

For each ball, compute probability of each outcome category:

```
P(outcome) ∝ P(outcome | batter) × P(outcome | bowler) / P(outcome | league, phase, wickets)
```

**Steps** (model.ts:50-84):
1. Get batter rates (shrunk toward league) for phase/wicket bucket
2. Get bowler rates (shrunk toward league) for phase/wicket bucket
3. Get league rates for phase/wicket bucket
4. For each outcome: `unnorm = (batterRate × bowlerRate) / leagueRate`
5. Normalize: `P = unnorm / Σ(unnorm)`

**Why odds-ratio**: 
- Captures batter-bowler matchup (Log5-style)
- Naturally handles sparse player data via shrinkage
- League rates act as prior; player data updates toward specialization

### 5.2 Empirical Bayes Shrinkage (model.ts:26-42)

```typescript
// Shrink raw counts toward league rates
shrunkRate = (count + k × leagueRate) / (totalBalls + k)

// k = 60 (DEFAULT_SHRINKAGE_K)
// Interpretation: league rates act as 60 "pseudo-balls" of prior evidence
// Player with 0 balls → pure league rates
// Player with 60 balls → 50% player, 50% league
// Player with 600 balls → ~91% player, ~9% league
```

**No-Hindsight Policy** (model.ts:259-320):
- Player rates aggregate **only seasons strictly before match season**
- `matchSeason = "2023"` → use 2008-2022 data only
- Prevents leakage: can't use future performance to predict past match

### 5.3 Chase Pressure Adjustment (model.ts:92-158)

RRR (Required Run Rate) buckets multiply base probabilities:

| Phase | RRR Bucket | Dot | 1 | 2 | 3 | 4 | 6 | Wicket |
|-------|------------|-----|---|---|---|---|---|--------|
| **Death** | 0-6 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| | 6-8 | 0.88 | 1.05 | 1.15 | 1.25 | 1.40 | 1.60 | 1.15 |
| | 8-10 | 0.78 | 1.12 | 1.30 | 1.50 | 1.90 | 2.50 | 1.30 |
| | 10-12 | 0.68 | 1.18 | 1.45 | 1.80 | 2.50 | 3.50 | 1.50 |
| | 12-15 | 0.55 | 1.25 | 1.65 | 2.20 | 3.50 | 5.00 | 1.80 |
| | 15+ | 0.45 | 1.35 | 1.90 | 2.70 | 4.50 | 7.00 | 2.20 |

**Effect**: High RRR → dot probability crushed, boundary probability boosted. Wicket probability also rises (pressure induces risk). Fitted from historical IPL chase data.

### 5.4 Free Hit Model (model.ts:163-184)

On no-ball → next ball is free hit:
- Wicket probability × 0.02 (runout only)
- Remaining wicket probability redistributed proportionally to other outcomes
- Reflects Law 41.7: batter can only be run out on free hit

### 5.5 Monte Carlo Aggregation (simulate.ts:699-782)

Per iteration: track win/loss, final runs, wickets in hand, run deficit bucket.

```typescript
// After 5000 iterations:
baselineWinPct = (baseWins / 5000) × 100
editedWinPct   = (editedWins / 5000) × 100
deltaPct       = editedWinPct - baselineWinPct

// 95% CI for delta (normal approximation)
se = √[ p₁(1-p₁)/n + p₂(1-p₂)/n ]
CI = [delta - 1.96×se×100, delta + 1.96×se×100]

// Distributions
outcomeDistribution = { winByWickets, loseByRuns }
finalScoreDistribution = { score: count }
sampleTrajectories = first 40 trajectories (cumulative runs per ball)
```

### 5.6 Statistical Significance (Match.tsx:193-208)

```typescript
swing = deltaPct / 100
p1 = baseline.winProb
p2 = counterfactual.winProb
se = √[p1(1-p1)/n + p2(1-p2)/n]
z = |swing| / se
pValue = 2 × (1 - Φ(z))  // two-tailed, Φ = normal CDF via erf approximation
```

---

## 6. Graphs/Charts/Visual Components

### 6.1 Visual Components Inventory

| Component | File | Visualization Type | Data Source |
|-----------|------|-------------------|-------------|
| **OverRibbon** | `OverRibbon.tsx` | Ball-by-ball timeline (horizontal scroll) | `matchData.balls` + `pendingEdits` + `swingMarkers` |
| **RunAnimation** | `RunAnimation.tsx` | Progress bar + animated GIF (Doctor) | `simulationPhase`, `trajectories` |
| **ResultCard - Summary** | `ResultCard.tsx` | Stat tiles (win%, swing, CI) + momentum gauge | `baseline`, `counterfactual`, `swing` |
| **ResultCard - Distributions** | `ResultCard.tsx` | Horizontal bar charts (final score, wickets, run deficit) | `finalScoreDistribution`, `outcomeDistribution` |
| **ResultCard - Trajectories** | `ResultCard.tsx` | Line chart: 40 sample paths + target line | `sampleTrajectories` |
| **Ball Chips** | `OverRibbon.tsx`, `index.css` | Color-coded outcome pills | `ball.outcome`, `ball.wicket` |

### 6.2 OverRibbon: Ball Timeline

**Structure**: Horizontal scroll container → overs as columns → 6 balls per over as chips.

```tsx
// OverRibbon.tsx render per ball
<div className="ball-chip [outcome-class]">
  {ball.wicket ? 'W' : ball.total_runs === 4 ? '4' : ball.total_runs === 6 ? '6' : ball.total_runs === 0 ? '•' : ball.total_runs}
  {ball.extras > 0 && <sup>+{ball.extras}</sup>}
</div>
```

**CSS Classes** (index.css:245-320):
| Outcome | Class | Visual |
|---------|-------|--------|
| Dot | `.ball-chip.dot` | Cream bg, muted text, `•` |
| 1-3 runs | `.ball-chip.run-1/2/3` | Warm bg, mono number |
| 4 | `.ball-chip.four` | Primary bg, white text, `4` |
| 6 | `.ball-chip.six` | Accent bg, white text, `6` |
| Wicket | `.ball-chip.wicket` | Error bg, white text, `W` |
| Wide/No-ball | `.ball-chip.wide`/`.noball` | Warning bg, `WD`/`NB` |
| Pending edit | `.ball-chip.pending-edit` | Primary border, `✎` badge |
| Swing marker | `.swing-marker` | Pulsing dot on over label |

**Interactions**:
- Click ball → `onBallClick(index)` → opens `RewriteSheet`
- Hover → tooltip with batter, bowler, outcome details
- Keyboard: `Tab` to focus, `Enter/Space` to select

### 6.3 ResultCard: Three Tabs

#### Tab 1: Summary (Stat Tiles + Momentum Gauge)
```tsx
// Stat tiles: Baseline Win%, Edited Win%, Swing, 95% CI
// Momentum gauge: SVG arc showing swing magnitude/direction
<svg viewBox="0 0 100 100">
  <circle className="gauge-bg" cx="50" cy="50" r="40" />
  <circle className="gauge-fill" 
    strokeDasharray={circumference} 
    strokeDashoffset={circumference * (1 - progress)} 
  />
</svg>
```

#### Tab 2: Distributions (Horizontal Bar Charts)
```tsx
// Final Score Distribution
{Object.entries(finalScoreDist).sort((a,b)=>a[0]-b[0]).map(([score, count]) => (
  <div className="dist-bar" key={score}>
    <span className="dist-label">{score}</span>
    <div className="dist-track">
      <div className="dist-fill" style={{width: `${(count/max)*100}%`}} />
    </div>
    <span className="dist-value">{((count/iterations)*100).toFixed(1)}%</span>
  </div>
))}

// Wickets in Hand (wins only)
// Run Deficit Buckets (losses only): 1-5, 6-10, 11-20, 20+
```

#### Tab 3: Trajectories (Line Chart)
```tsx
// 40 sample paths from simulation
// X-axis: ball number (0-120), Y-axis: cumulative runs
// Target line: horizontal at y=target
// Win paths: primary color; Loss paths: muted color
<svg viewBox="0 0 800 400">
  {trajectories.map((traj, i) => (
    <path d={pointsToPath(traj)} 
      stroke={traj[traj.length-1] >= target ? 'var(--color-primary)' : 'var(--color-muted)'}
      strokeWidth="1.5" fill="none" opacity="0.6" />
  ))}
  <line y1={yScale(target)} y2={yScale(target)} className="target-line" />
</svg>
```

### 6.4 Design System Visual Language (index.css)

**Color Tokens** (index.css:14-38):
```css
:root {
  --color-bg: #FAF4E8;           /* Warm paper */
  --color-bg-card: #FFFDF9;      /* Card surface */
  --color-bg-hover: #F5ECD8;     /* Hover state */
  --color-primary: #DF633A;      /* Terracotta */
  --color-primary-hover: #B54925;
  --color-primary-light: #FDF3ED;
  --color-secondary: #3D3A35;    /* Near-black */
  --color-muted: #8C857B;        /* Muted text */
  --color-border: #E5D8C0;       /* Sand border */
  --color-accent: #C47A2F;       /* Gold */
  --color-success: #2E7D32;      /* Green */
  --color-warning: #B54925;      /* Deep terracotta */
  --color-error: #C62828;        /* Red */
  --color-info: #1565C0;         /* Blue */
}
```

**Neo-Brutalist Shadows** (index.css:47-52):
```css
--shadow-elevated: 5px 5px 0px #E5D8C0;    /* Card lift */
--shadow-primary: 5px 5px 0px #DF633A;     /* Primary action */
--shadow-warning: 5px 5px 0px #B54925;     /* Warning */
--shadow-inset: inset 3px 3px 0px #E5D8C0; /* Pressed */
```

**Typography** (index.css:54-72):
```css
--font-ui: 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif;
--font-brand: 'JetBrains Mono', 'IBM Plex Mono', 'Fira Code', monospace;
--font-mono: 'JetBrains Mono', 'IBM Plex Mono', 'Fira Code', monospace;
```

**Border Radius** (index.css:74-80):
```css
--radius-sm: 2px;      /* Buttons, chips, inputs */
--radius-md: 4px;      /* Cards, badges */
--radius-lg: 8px;      /* Modals, sheets */
```

**Spacing Scale** (index.css:82-92):
```css
--space-1: 0.25rem;  --space-2: 0.5rem;  --space-3: 0.75rem;
--space-4: 1rem;     --space-5: 1.25rem; --space-6: 1.5rem;
--space-8: 2rem;     --space-10: 2.5rem; --space-12: 3rem;
--space-16: 4rem;    --space-20: 5rem;
```

**Component Classes** (index.css:180-480):
- `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger`
- `.card`, `.card-elevated`, `.card-interactive`, `.hover-lift`
- `.badge`, `.badge-primary`, `.badge-success`, `.badge-warning`, `.badge-error`
- `.input`, `.tabs`, `.nav-link`
- `.hero-cursor` (blinking terminal cursor)
- `.section-eyebrow` (+ Section Title +)
- `.ball-chip.dot/.run-1/.run-2/.../.wicket/.wide/.noball`
- `.phase-badge.powerplay/.middle/.death`
- `.sim-progress-bar`, `.sim-progress-fill`

---

## 7. Data Schemas & Known Constraints

### 7.1 Core Data Schemas

#### MatchSummary (types.ts:1-17) — `/data/matches/index.json`
```typescript
interface MatchSummary {
  match_id: string;           // e.g. "1359471"
  season: string | number;    // "2023" or "2023/24"
  date: string;               // "2023-05-28"
  venue: string;              // "Narendra Modi Stadium, Ahmedabad"
  team1: string;              // "Chennai Super Kings" (bowling first)
  team2: string;              // "Gujarat Titans" (batting second)
  first_runs: number;         // 125
  first_wickets: number;      // 8
  target: number;             // 126
  winner: string;             // "Gujarat Titans"
  result: string;             // "won by 7 wickets"
  second_balls_legal: number; // 118
  margin_wickets?: number;    // 7 (if chase won)
  margin_runs?: number;       // 12 (if chase failed)
  is_curated: boolean;        // true = featured on home page
}
```

#### FullMatchData (types.ts:35-52) — `/data/matches/{match_id}.json`
```typescript
interface FullMatchData {
  match_id: string;
  season: string | number;
  date: string;
  venue: string;
  team1: string;
  team2: string;
  first_runs: number;
  first_wickets: number;
  target: number;
  winner: string;
  result: string;
  toss: { decision: string; winner: string };
  player_ids: Record<string, string>;  // "Shubman Gill" -> "player_12345"
  batting_order: string[];             // ["Shubman Gill", "Wriddhiman Saha", ...]
  bowling_order: Record<string, string>; // "1" -> "Mohammed Shami", "2" -> ...
  balls: BallData[];
}

interface BallData {
  over: number;           // 1-20
  ball: number;           // 1-6 (legal ball number)
  batter: string;         // "Shubman Gill"
  bowler: string;         // "Mohammed Shami"
  non_striker: string;    // "Wriddhiman Saha"
  outcome: string;        // "dot" | "1" | "2" | "3" | "4" | "6" | "wicket" | "wide" | "noball"
  batter_runs: number;    // 0-6
  extras: number;         // 0-1 (wides/noballs)
  total_runs: number;     // batter_runs + extras
  wicket: boolean;
  wicket_kind: string | null;  // "caught", "bowled", "lbw", "run out", "stumped"
  player_out: string | null;   // batter name if wicket
  fielders: string[];          // fielder names for catches/runouts
}
```

#### LeagueRates (engine/types.ts:67-71) — `/data/league.json`
```typescript
interface LeagueRates {
  powerplay: Record<WicketBucket, PhaseBucketRates>;
  middle: Record<WicketBucket, PhaseBucketRates>;
  death: Record<WicketBucket, PhaseBucketRates>;
}

interface PhaseBucketRates {
  rates: Record<OutcomeCategory, number>;  // probabilities summing to 1
  totalBalls: number;                       // sample size for this bucket
}

type WicketBucket = '9-10' | '7-8' | '5-6' | '3-4' | '1-2' | '0-0';
```

#### PlayerRates (engine/types.ts:85-89) — `/data/players.json`
```typescript
interface PlayerRates {
  id: string;              // "player_12345"
  name: string;            // "Virat Kohli"
  seasons: Record<string, PlayerSeasonRates>;  // "2022/23" -> season data
}

interface PlayerSeasonRates {
  powerplay: { bat: PlayerPhaseRoleRates; bowl: PlayerPhaseRoleRates };
  middle: { bat: PlayerPhaseRoleRates; bowl: PlayerPhaseRoleRates };
  death: { bat: PlayerPhaseRoleRates; bowl: PlayerPhaseRoleRates };
}

interface PlayerPhaseRoleRates {
  counts: Record<OutcomeCategory, number>;
  ballsFaced: number;   // batting
  ballsBowled: number;  // bowling
}
```

#### SimResult (engine/types.ts:192-208) — Engine Output
```typescript
interface SimResult {
  baselineWinPct: number;           // 0-100
  editedWinPct: number;             // 0-100
  deltaPct: number;                 // edited - baseline (can be negative)
  confidenceInterval: [number, number];  // 95% CI for delta
  outcomeDistribution: {
    winByWickets: Record<number, number>;  // wickets in hand -> count
    loseByRuns: Record<string, number>;    // "1-5"|"6-10"|"11-20"|"20+" -> count
  };
  finalScoreDistribution: Record<number, number>;  // finalScore -> count
  expectedFinalScore: number;
  sampleTrajectories: number[][];   // 40 paths: cumulative runs per ball
  realResult: {
    winner: string;
    margin: string;  // "7 wickets" or "12 runs"
  };
}
```

### 7.2 Edit Schemas

#### UI Edit (types.ts:149-155) — What user creates in sheets
```typescript
interface Edit {
  type: EditType;           // 'change_ball' | 'reprieve' | 'add_wicket' | 'swap_player'
  ballIndex: number;        // Index in matchData.balls array
  newOutcome?: string;      // For change_ball
  batterId?: string;        // For reprieve/add_wicket (deprecated)
  replacementPlayerId?: string;  // For swap_player
}
```

#### Engine Edit (engine/types.ts:151-182) — What simulation consumes
```typescript
type Edit = ChangeBallEdit | ReprieveEdit | AddWicketEdit | SwapPlayerEdit;

interface ChangeBallEdit {
  type: 'change_ball';
  over: number;             // 1-20
  ball: number;             // 1-6
  newOutcome: OutcomeCategory;
  runs?: number;
}

interface ReprieveEdit {
  type: 'reprieve';
  over: number;
  ball: number;
  runsInstead: number;      // 0-6
}

interface AddWicketEdit {
  type: 'add_wicket';
  over: number;
  ball: number;
}

interface SwapPlayerEdit {
  type: 'swap_player';
  role: 'bat' | 'bowl';
  outPlayerId: string;      // Player ID being replaced
  inPlayerId: string;       // Player ID coming in
  fromBall?: { over: number; ball: number } | 'start';
}
```

**Transformation**: `Match.tsx:234-253` converts UI `ballIndex` → engine `over`/`ball` using `matchData.balls[ballIndex]`.

### 7.3 Known Constraints & Limitations

| Area | Constraint | Impact | Mitigation |
|------|------------|--------|------------|
| **Data Coverage** | Only matches with ≥30 legal balls in 2nd innings | Excludes rain-affected, abandoned, or very short chases | Filter at load time (`second_balls_legal > 30`) |
| **Player IDs** | Cricsheet IDs not always stable across seasons | `player_ids` mapping in match data resolves names → IDs | Manual curation for key players; fallback to name matching |
| **No-Hindsight** | Player rates use only prior seasons | Rookies in debut season have no data → pure league rates | Shrinkage (k=60) handles gracefully; `limitedData` flag |
| **Bowler Selection** | Heuristic for overs not in `bowling_order` | May not match actual captaincy decisions | Real order used where available; death-over specialist logic |
| **Wicket Types** | All wickets treated as "caught" in simulation | No distinction between bowled, LBW, run out, stumped | Simplified model; wicket probability captures overall risk |
| **Extras** | Byes/legbyes not modeled separately | Grouped into `dot`/`1`/`2`/`3`/`4` outcomes | Minor impact; wides/noballs handled explicitly |
| **Strike Rotation** | Odd runs rotate strike; wicket on legal ball rotates | Simplified; doesn't model runner's end, overthrow runs | Acceptable for Monte Carlo aggregate |
| **Free Hit** | 2% runout rate on free hit | Fixed parameter; not phase/RRR dependent | Could be calibrated from data |
| **PRNG** | Mulberry32 (32-bit state) | Period ~4.3B; sufficient for 5000×120 balls | Xoshiro128** available for higher quality |
| **Worker Transfer** | `playerRates` serialized via `Object.fromEntries(Map)` | Large payload (~5-10MB); structured clone overhead | Acceptable for 5000 iterations; could use Comlink/transferables |
| **Confidence Interval** | Normal approximation for binomial delta | Conservative for extreme probabilities (near 0/100%) | Wilson score interval would be more accurate |
| **Calibration** | No built-in calibration/reliability plots | Model may be over/under-confident | `CalibrationData` schema exists; run offline evaluation |
| **Browser Support** | Requires Web Workers, ES Modules, CSS Custom Properties | IE11 not supported; Safari 14+ | Modern browser baseline |

### 7.4 Performance Characteristics

| Metric | Value | Notes |
|--------|-------|-------|
| **Simulation Time** | ~10-15 seconds | 5000 iterations × ~120 balls in Web Worker |
| **Worker Payload** | ~5-10 MB | playerRates + leagueRates + matchData |
| **Main Thread Blocking** | < 16ms | Only progress updates via `postMessage` |
| **Memory (Worker)** | ~50-100 MB | Ball logs (5000 × 120 × ~200 bytes) |
| **Bundle Size** | ~150 KB gzipped | React + engine + components |
| **First Paint** | < 1s | Static assets + minimal JS |

### 7.5 Extensibility Points

| Extension | Location | Description |
|-----------|----------|-------------|
| **New Edit Types** | `engine/types.ts` + `simulate.ts` | Add to `Edit` union; handle in `simulateRemainder` edit loop |
| **Pressure Model** | `model.ts:122-158` | Replace `DEFAULT_PRESSURE_ADJUSTMENT` with calibrated data |
| **Outcome Categories** | `engine/types.ts:7-14` | Add `5`, `bye`, `legbye` as separate; update model + simulation |
| **Bowler Selection** | `simulate.ts:77-164` | Plug in ML model for bowler choice |
| **Narrative Generation** | `types.ts:165-172` + `ResultCard` | Add LLM-generated commentary per swing moment |
| **Multi-Match Analysis** | New page + worker | Batch simulate across matches for meta-analysis |
| **Real-Time Updates** | WebSocket + server | Live match what-if during actual games |

---

## Appendix: Key Functions Reference

### Engine Entry Points
| Function | File | Purpose |
|----------|------|---------|
| `simulateMatch()` | `simulate.ts:553` | Full simulation: baseline + edited, returns `SimResult` |
| `simulateRemainder()` | `simulate.ts:356` | Single simulation from prefix + edits |
| `processBall()` | `simulate.ts:174` | State transition for one ball |
| `selectNextBowler()` | `simulate.ts:77` | Bowler choice logic |
| `getBallOutcomeProbs()` | `model.ts:334` | Core probability computation |
| `computeOutcomeProbs()` | `model.ts:50` | Odds-ratio combination |
| `applyShrinkage()` | `model.ts:26` | Empirical Bayes shrinkage |
| `applyPressureAdjustment()` | `model.ts:131` | RRR-based probability multipliers |
| `sampleOutcome()` | `model.ts:396` | PRNG sampling from distribution |

### UI Entry Points
| Function | File | Purpose |
|----------|------|---------|
| `transformMatchDataForEngine()` | `Match.tsx:110` | UI → Engine data format |
| `convertEditForEngine()` | `Match.tsx:234` | UI Edit → Engine Edit |
| `runSimulation()` | `Match.tsx:149` | Spawns Web Worker, handles messages |
| `addPendingEdit()` | `Match.tsx:285` | Manages multi-edit list (dedup by ball) |
| `getEditDescription()` | `Match.tsx:256` | Human-readable edit summary |

---

*Generated from source code analysis. Update when engine/schema changes.*