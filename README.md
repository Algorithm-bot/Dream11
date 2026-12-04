# What-If Machine: IPL Chase Counterfactual Simulator

An interactive web application that lets you explore "what if" scenarios in famous IPL run chases. Pick a match, change one moment, and see how the story rewrites itself through Monte Carlo simulation.

## Features

- **Ball-by-ball Timeline**: Interactive over ribbon showing every delivery with outcomes, wickets, boundaries, and swing markers
- **Four Edit Types**:
  - **Change Ball**: Replace a ball's outcome (dot, 1, 2, 3, 4, 6, wicket, wide, no-ball)
  - **Reprieve**: Turn a wicket into a dot ball (batter survives)
  - **Add Wicket**: Force a dismissal on any ball
  - **Swap Player**: Replace a batter with another player from the batting order
- **Monte Carlo Simulation**: 5,000 iterations per scenario using odds-ratio outcome model with shrinkage (k=60)
- **Chase Pressure Adjustment**: Required run rate bucket multipliers by phase, validated via calibration
- **No-Hindsight Rule**: Player rates only from seasons before the match date
- **AI Storytelling**: Google Gemini generates narratives in Commentator, Hinglish, and Plain styles
- **Off-main-thread**: Web Worker simulation keeps UI responsive
- **Accessible**: WCAG AA compliant with keyboard navigation, ARIA roles, and screen reader support

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS (mobile-first)
- **Simulation**: Web Worker with seeded Mulberry32 PRNG
- **AI**: Google Gemini API (gemini-3.5-flash-lite) with structured JSON output
- **Charts**: Custom SVG + Canvas visualizations
- **Deployment**: Vercel (static + serverless functions)

## Getting Started

### Prerequisites

- Node.js 18+
- Google Gemini API key (for AI narratives)

### Installation

```bash
# Clone and install
git clone <repository-url>
cd what-if-machine
npm install

# Configure environment
cp .env.example .env
# Add your GEMINI_API_KEY to .env

# Prepare data (requires Python 3)
npm run prepare:data

# Run calibration
npm run calibrate

# Generate pre-built narratives (optional)
npm run generate:narratives

# Development server
npm run dev
```

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GEMINI_API_KEY` | Google Gemini API key | Yes (for AI narratives) |
| `GEMINI_MODEL` | Model to use (default: gemini-3.5-flash-lite) | No |

## Project Structure

```
├── api/
│   └── ai.ts              # Vercel serverless function for AI narratives
├── public/
│   └── data/              # Pre-built match data & narratives
├── scripts/
│   ├── prepare_data.py    # Process Cricsheet JSON into app format
│   ├── calibrate.js       # Model calibration & Brier scoring
│   └── generate_narratives.ts  # Build-time narrative generation
├── src/
│   ├── components/        # React components
│   │   ├── Header.tsx
│   │   ├── OverRibbon.tsx       # Ball-by-ball timeline
│   │   ├── RewriteSheet.tsx     # Edit selection modal
│   │   ├── SwapPlayerSheet.tsx  # Player swap UI
│   │   ├── RunAnimation.tsx     # Canvas trajectory animation
│   │   ├── ResultCard.tsx       # Results with tabs
│   │   ├── SwingChart.tsx       # Win probability timeline
│   │   ├── DistributionChart.tsx # Runs/wickets histograms
│   │   └── NarrativeDisplay.tsx # AI narratives + follow-up Q&A
│   ├── engine/            # Simulation engine
│   │   ├── simulate.ts    # Core Monte Carlo simulation
│   │   ├── model.ts       # Odds-ratio outcome model
│   │   ├── worker.ts      # Web Worker entry point
│   │   └── types.ts       # Shared TypeScript types
│   ├── lib/
│   │   ├── data.ts        # Data loading with caching
│   │   ├── format.ts      # Formatting utilities
│   │   └── teamColors.ts  # IPL team theming
│   ├── pages/
│   │   ├── Home.tsx       # Curated matches + what-if input
│   │   ├── Match.tsx      # Match view with simulation
│   │   └── HowItWorks.tsx # Methodology & calibration
│   ├── App.tsx            # Routing & state
│   └── index.css          # Global styles
├── .env                   # Environment variables
├── vercel.json            # Vercel deployment config
└── package.json
```

## Data Pipeline

1. **Source**: Cricsheet IPL JSON archives (ball-by-ball data)
2. **Preparation** (`scripts/prepare_data.py`):
   - Filters to completed second-innings chases only
   - Computes per-player, per-season, per-phase batting/bowling rates
   - Calculates league rates and pressure adjustment multipliers
   - Outputs match summaries, full match data, player rates, league rates
3. **Calibration** (`scripts/calibrate.js`):
   - Evaluates model on held-out matches (no hindsight)
   - Reliability diagram & Brier score at 30/60/90/108 legal balls
   - Validates pressure adjustment improves calibration
4. **Build-time Narratives** (`scripts/generate_narratives.ts`):
   - Runs simulations for curated matches + common edits
   - Generates fallback narratives for offline/rate-limited use

## Simulation Model

### Outcome Probability (Odds-Ratio Method)

For each delivery, outcome probability is proportional to:

```
P(outcome) ∝ B(outcome | batter, phase) × W(outcome | bowler, phase) / L(outcome | phase, wickets)
```

Where:
- **B** = batter's empirical rate for that outcome in that phase
- **W** = bowler's empirical rate for that outcome in that phase
- **L** = league rate for that outcome in that phase and wickets bucket

### Shrinkage

All rates are shrunken toward league average using `k = 60` balls:

```
rate = (count + k × league_rate) / (n + k)
```

### Chase Pressure Adjustment

Batting outcome rates shift with required run rate (RRR) relative to current run rate. Bucketed multipliers fitted on boundary/dot/wicket probabilities by RRR bucket and phase. Only enabled if it improves Brier score.

### Match Mechanics

- Legal-ball counting: wides/no-balls add runs, don't advance ball count
- Strike rotation on odd runs and end of over
- Wicket brings in next batter; non-striker stays
- Bowler cap: 4 overs max, no consecutive overs
- Chase ends immediately on target reached, all out, or 20 overs
- Bowler selection: real bowler if legal; otherwise picks by phase strength
- Batting order: real order; swapped players take replaced player's slot

### Counterfactual Edits

Edits are applied by replaying real deliveries up to the edit point as a fixed prefix, applying the edit, then simulating the remainder. Common random numbers (same seed) used for baseline and counterfactual to reduce noise.

## API Endpoints

### `POST /api/ai`

Unified endpoint for AI interactions:

| Type | Description |
|------|-------------|
| `parse` | Convert plain English to structured Edit |
| `narrate` | Generate 3-style narrative + caveat |
| `explain_swings` | One-sentence explanations for swing moments |
| `followup` | Answer follow-up questions about results |

Rate limited to 30 req/min per IP. Falls back to pre-generated narratives if AI unavailable.

## Accessibility

- **Keyboard Navigation**: Full tab order, focus indicators, skip links
- **ARIA**: Proper roles for tabs, dialogs, lists, progress bars, charts
- **Color Contrast**: WCAG AA compliant (4.5:1 minimum)
- **Screen Readers**: Descriptive labels, live regions for simulation progress
- **Motion**: Respects `prefers-reduced-motion`

## Deployment

### Vercel (Recommended)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

Environment variables must be set in Vercel dashboard:
- `GEMINI_API_KEY`
- `GEMINI_MODEL` (optional)

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "preview"]
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check + production build |
| `npm run preview` | Preview production build |
| `npm test` | Run Vitest unit tests |
| `npm run prepare:data` | Process Cricsheet data (Python) |
| `npm run calibrate` | Run model calibration |
| `npm run generate:narratives` | Pre-generate AI narratives |
| `npm run vercel:dev` | Local Vercel dev server |

## Limitations

- **No dropped-catch data**: Cricsheet doesn't record missed chances
- **No fielding/captaincy model**: Tactics, field placements, bowler changes not simulated
- **Small samples regress to average**: Players with <60 balls in a phase heavily shrunken
- **Simulation is likelihood, not prophecy**: Shows what *would likely* happen, not what *would have* happened
- **No dew/pitch/weather effects**: Contextual factors not in data
- **Second innings only**: First innings chases not supported

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes with tests
4. Ensure `npm run build` and `npm test` pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Credits

- **Data**: [Cricsheet](https://cricsheet.org/) under their open data licence
- **AI**: Google Gemini API
- **Icons**: Custom SVG
- **Inspiration**: Cricket analytics community

---

*Simulations use historical data and are estimates, not predictions.*