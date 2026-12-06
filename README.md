# What-If Machine: IPL Chase Counterfactual Simulator

Interactive app to explore "what if" scenarios in famous IPL chases. Pick a match, change one moment, and see how the story rewrites through 5,000-iteration Monte Carlo simulation.

## Features

- **Ball-by-ball Timeline** — Interactive over ribbon with outcomes, wickets, boundaries, swing markers
- **Three Edit Types**:
  - **Change Ball** — Replace outcome (dot, 1–6, wicket, wide, no-ball)
  - **Reprieve** — Turn a wicket into a dot (batter survives)
  - **Add Wicket** — Force a dismissal on any ball
- **Monte Carlo Simulation** — 5,000 iterations, odds-ratio model with shrinkage (k=60)
- **Chase Pressure Adjustment** — RRR bucket multipliers, validated via calibration
- **No-Hindsight Rule** — Player rates only from seasons before match date
- **AI Storytelling** — Gemini generates narratives (Commentator, Hinglish, Plain)
- **Off-main-thread** — Web Worker keeps UI responsive
- **Accessible** — WCAG AA, keyboard nav, ARIA, screen reader support

## Tech Stack

React 18 + TypeScript + Vite • Tailwind CSS • Web Worker (Mulberry32 PRNG) • Google Gemini API • Custom SVG/Canvas charts • Vercel deployment

## Quick Start

```bash
git clone <repo>
cd what-if-machine
npm install
cp .env.example .env   # Add GEMINI_API_KEY
npm run prepare:data   # Requires Python 3
npm run calibrate
npm run dev
```

## Project Structure

```
├── api/ai.ts                 # Vercel function for AI narratives
├── public/data/              # Pre-built match data & narratives
├── scripts/
│   ├── prepare_data.py       # Process Cricsheet JSON
│   ├── calibrate.js          # Model calibration & Brier scoring
│   └── generate_narratives.ts
├── src/
│   ├── components/           # UI components
│   ├── engine/               # Simulation core
│   ├── lib/                  # Data, formatting, team colors
│   ├── pages/                # Home, Match, HowItWorks
│   ├── App.tsx               # Routing
│   └── index.css
├── vercel.json
└── package.json
```

## Simulation Model

**Outcome probability** (odds-ratio):
```
P(outcome) ∝ B(batter, phase) × W(bowler, phase) / L(phase, wickets)
```
Rates shrunken toward league average with `k=60`. Pressure adjustment shifts rates by RRR bucket (only if Brier score improves).

**Match mechanics**: Legal-ball counting, strike rotation, 4-over bowler cap, real batting/bowling orders, chase ends on target/all-out/20 overs.

**Counterfactuals**: Replay real prefix → apply edit → simulate remainder with common random numbers.

## API

| Endpoint | Types |
|----------|-------|
| `POST /api/ai` | `parse`, `narrate`, `explain_swings`, `followup` |

Rate limited (30 req/min/IP). Falls back to pre-generated narratives.

## Deployment

```bash
vercel --prod
```
Set `GEMINI_API_KEY` in Vercel dashboard.

## Limitations

- No dropped-catch/fielding/captaincy data (Cricsheet doesn't record)
- Small samples (<60 balls/phase) regress heavily
- Simulation = likelihood, not prophecy
- No dew/pitch/weather effects
- Second innings only

## License

MIT — Data from [Cricsheet](https://cricsheet.org/), AI via Google Gemini.