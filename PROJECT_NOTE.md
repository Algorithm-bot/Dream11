# What-If Machine: Project Note

The What-If Machine is an interactive counterfactual simulator for IPL chases. Born from late-night arguments—"What if Dhoni hadn't got run out in 2019?"—it turns speculation into quantified probability shifts.

**Core Innovation**: A ball-level Monte Carlo engine (5,000 runs) in a Web Worker, using an odds-ratio model where batter × bowler rates are shrunken (k=60) toward league averages. Chase pressure adjusts rates via RRR-bucket multipliers validated by calibration—enabled only if they improve Brier score. No-hindsight rule: player rates only from pre-match seasons.

**Four Edit Types** rewrite a moment: change a ball's outcome, reprieve a wicket, force a wicket, or swap a batter. Each edit replays the real prefix, applies the change, then simulates with common random numbers.

**AI Storytelling** (Gemini 3.5 Flash Lite) generates narratives in three voices—Commentator, Hinglish, Plain—with a number guard matching quoted probabilities. Fallback narratives pre-generated at build time work offline.

**Accessibility First**: WCAG AA compliant with ARIA roles (tabs, dialogs, lists, progressbars), skip links, keyboard navigation, live regions, chart text alternatives.

**Deployment**: Static Vite build on Vercel with serverless `/api/ai` (30 req/min/IP). Data pipeline processes Cricsheet JSON into match summaries, player rates, calibration.

A tool that tells the alternate story—honestly, accessibly, with the rigor cricket arguments deserve.