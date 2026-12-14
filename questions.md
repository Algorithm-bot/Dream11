# What-If Machine — Technical Interview Preparation

## 1. Project Overview and Architecture

### 1. Explain the What-If Machine in two minutes. What problem does it solve?

I would like you to imagine a scenario. There are two friends sitting on the couch and watching an IPL match. Lets say they are watching the IPL Final of 2025 between RCB and punjab kings. The 2nd inning is going on. Punjab Kinds are chasing they need 184 runs to win. The last over is happening and Shashank Singh from Punjab Kings does an outstanding batting but they still fall short of 6 runs and fail to win the match. So the friend who is an Punjab kings supporter he starts to debate with you that only if Shashank singh had came a little early in the match instead of coming at the 16th over then we might have won the match or maybe if Josh inglis had hit a four or six  on such an easy ball in the 15th over instead of an dot ball then we might have won the match. he beleives that those were the turning points. If only that thing would have happened then we might have won the match. i have seen many cricket fans talking like that after the match or the next day when i wa in school and college that ki agar usne ye kiya hota ya esa ball ko mara hota agar vo ball pe six mara hota. But the problem is that these debates are endless. Nobody can actually tell us what would have happened if that particular moment had gone differently. Most of the time, we're just making assumptions.

And that's exactly the problem I wanted to solve with my project, 

I wanted to take these cricket debates and answer them using statistical probabilities rather than just opinions and guesses.

In my application, users can load IPL run chases, from 2008-2025 and  navigate through the ball-by-ball timeline, select a particular delivery, and modify what happened in that delivery.

For example, In out RCB vs Punjab Kings match  JP Inglis got out on the fifth ball of the 13th over. A user can go back to that delivery, cancel the wicket, and allow him to continue batting.

Once the user makes the change and clicks on Run Simulation, the application runs two sets of simulations.

The first set recreates the remaining part of the original match 5,000 times. means it will run the  match 5000 times starting from the 13th over. meaning in the baseline simulation  13th over ball 1 the batter made 6 runs. ball 2 3 runs then ball 4, ball5, ball 6 and then so on till  last over it will generate a random delivery this is simulation 1 completed then it will run simulation 2,3,4 and till 5000 with more random outcomes. then  Then the  second set runs another 5,000 simulations in the same manner but the only difference is that  with the user's modification applied. JP inglis will continue batting in the 13th over ball. then the rest of the balls will be again random.  

The outcomes use weighted randomness, based on historical batting and bowling data and the match situation. So if Inglis has a strong record of hitting sixes in a particular phase, the engine takes that into account when calculating the result.

Finally, the application compares the two sets and shows how much the win probability changed, with a confidence interval. It can't tell you what would have happened, but it can estimate how likely each result was under the model.

So, in simple words, my project allows cricket fans to go back to a particular moment in a match, change what happened, and statistically understand how that one change could have affected the final result.

### 2. What was the hardest part of building this project, and what was your personal contribution?

Verbal Answer: The hardest part was building a statistically sound simulation engine that strictly respects cricket's complex rules while remaining deterministic and fast. Specifically, enforcing a strict "No-Hindsight" policy so historical matches only use data available before that match, handling how wides and no-balls interact with legal ball counts for strike rotation, and keeping random number streams aligned when comparing baseline and modified timelines. Personally, I designed and built the entire simulation engine from scratch—including the random number generator, the odds-ratio and pressure models, the T20 state machine, and the counterfactual comparison framework—alongside the Python data pipeline that processes over 13,000 Cricsheet match files into player and league statistics.

Code Reference: Engine architecture in src/engine/ (simulateMatch, processBall, getBallOutcomeProbs). Data ingestion and aggregation pipeline in scripts/prepare_data.py.

### 3. Why did you choose not to have a backend? Under what circumstances would you need one?

Verbal Answer: Because the simulation engine is written in pure TypeScript with zero external dependencies, it runs comfortably inside a browser Web Worker. Going serverless eliminates hosting costs, network latency during simulations, and scaling headaches, while static historical data is served cheaply from a CDN. I would introduce a backend if we needed user accounts and saved scenarios, if we wanted to run massive research-grade simulations with hundreds of thousands of iterations, if we integrated live ball-by-ball match feeds, or if we needed to hide proprietary model weights. For an interactive analytical tool, keeping everything on the client is the right architectural trade-off.


### 4. Why did you keep the simulation engine in pure TypeScript, separate from React?

Verbal Answer: It comes down to strict separation of concerns. My simulation engine has zero knowledge of React, the DOM, or browser APIs—it is just a collection of pure functions that take match state in and return simulation results out. That makes the math easy to unit test with over 50 automated tests, allows the Web Worker to import the engine cleanly without bundling UI libraries, and keeps the core logic completely portable if I ever want to run it in Node or on a server.

Code Reference: Pure functions exported from src/engine/simulate.ts (simulateMatch, processBall) and src/engine/model.ts (getBallOutcomeProbs). Tested via src/engine/simulate.test.ts; consumed by src/pages/Match.tsx via the worker.

### 5. What is the difference between business logic and presentation logic in your architecture?

Verbal Answer: Business logic is everything that governs how a cricket match works and how probabilities are calculated—the odds-ratio math, shrinkage, pressure multipliers, strike rotation, free-hit rules, and counterfactual comparisons. Presentation logic is strictly about how the user interacts with and visualizes that data—rendering the ball-by-ball timeline, opening edit modals, animating score trajectories, and displaying win probability deltas. The engine knows nothing about CSS or user clicks, and the React components know nothing about statistical distributions.

Code Reference: Business logic: src/engine/. Presentation logic: src/pages/Match.tsx (state orchestration), OverRibbon (timeline), RewriteSheet / SwapPlayerSheet (inputs), RunAnimation (trajectories), and ResultCard (CI & delta display).

### 6. What is the difference between an LLM and your Monte Carlo simulation engine?
Verbal Answer: An LLM predicts the next token in a sequence based on language patterns—it is great at understanding intent, not doing rigorous math. My Monte Carlo engine is a mechanistic simulation: it explicitly enforces T20 cricket rules and samples thousands of match outcomes from empirical probability distributions. In this app, the LLM is only used as a natural-language translator—converting a user's plain-English prompt like "what if Kohli hit a six on ball 12.3?" into a structured edit command. Once that command is created, the LLM steps aside and the Monte Carlo engine handles all the quantitative simulation.

Code Reference: LLM prompt stub in src/App.tsx (handleWhatIfSubmit) maps text to the Edit interface defined in src/engine/types.ts, which is then passed into simulateMatch.

## 2. React and Frontend Development

### 7. Why were React hooks sufficient for state management? When would you choose Redux or Zustand?

Verbal Answer: Almost all interactive state in this application lives within a single view—the match simulator page. You fetch the match data once, track which ball is selected, hold a list of pending edits, and store the simulation results. Standard React hooks handle that cleanly with zero boilerplate. I would reach for Zustand or Redux if multiple separate pages needed to share a live simulation cache, if deeply nested components required state without prop drilling, or if we needed time-travel debugging and serializable state for shareable URLs.

Code Reference: State managed locally in src/pages/Match.tsx using useState, useRef, useCallback, and useEffect.

### 8. What is the difference between `useRef` and `useState`? Where did you use each in your application?

Verbal Answer: Updating state triggers a component re-render so the UI stays in sync, whereas updating a ref mutates a persistent container silently without re-rendering. I used state for anything visual—loading flags, the selected ball index, the pending edits list, and the final simulation results. I used refs for two things: holding the active Web Worker instance so I can terminate it cleanly, and storing shadow copies of simulation phases and baseline results so the Web Worker's asynchronous message listener always reads fresh values without falling victim to stale closures.

Code Reference: In src/pages/Match.tsx: useState for matchData, selectedBallIndex, pendingEdits, baselineResult, counterfactualResult. useRef for baselineResultRef, simulationPhaseRef, and the Worker instance inside runSimulation.

### 9. How do you manage pending edits? What happens when two edits target the same ball?

Verbal Answer: Pending edits are stored as an ordered list of user modifications. When a user adds a new ball-level edit, the app checks if an edit already exists for that exact over and legal ball—if it does, the old edit is replaced so the latest change wins. That prevents contradictory instructions on the same delivery.


### 11. Why did you choose native CSS with `@layer` and custom properties instead of Tailwind CSS?

Verbal Answer: Because the app dynamically themes itself to match the colors of whichever two IPL teams are playing, CSS custom properties were a natural fit—I can inject team primary and secondary colors at runtime without fighting utility-class compilation. Pairing custom properties with native @layer rules gives me explicit control over CSS cascade specificity without adding build-step bloat or cluttering my JSX with long strings of utility classes.

Code Reference: Cascade layers (reset, base, components, utilities) and tokens like --color-primary in global CSS; dynamic team variables generated via generateTeamCSSVars in teamColors.ts.


## 3. Web Workers and Performance Optimization

### 13. Why did you use a Web Worker instead of `setTimeout`, Promises or `async/await`?

Verbal Answer: Promises and setTimeout are asynchronous, not parallel—they still execute on the browser's single main thread. Running 5,000 full-innings simulations takes roughly 10 to 15 seconds of heavy CPU work, which would completely freeze animations, block scrolling, and trigger "Page Unresponsive" warnings if run on the main thread. Offloading the loop to a Web Worker moves that computation to a separate OS thread, keeping the UI completely smooth at 60 frames per second while progress updates stream back.
.

### 15. If a simulation takes 10–15 minutes, how would you optimize it?

Verbal Answer: I would tackle it on three fronts: algorithmic, memory layout, and concurrency. Algorithmically, I could use adaptive stopping—halting early once the win-probability confidence interval is narrow enough rather than always forcing 5,000 runs. On the data side, pre-computing probability lookup tables or storing rates in flat typed arrays instead of nested JavaScript objects would drastically reduce garbage collection and object traversal inside the hot loop. Finally, for raw compute speed, I could split the iterations across a pool of Web Workers matching the user's CPU core count, or compile the core simulation loop to WebAssembly.



### 17. What are the biggest performance bottlenecks in your application?

Verbal Answer: The primary bottleneck is CPU-bound object allocation inside the Monte Carlo loop—computing and normalizing probability dictionaries for every single ball across 5,000 iterations. Secondary bottlenecks include downloading and parsing the uncompressed multi-megabyte player statistics JSON on initial load, cloning that player map into the worker, and unnecessary React re-renders across the 120-ball timeline whenever state updates.


### 18. If 10,000 users use your application simultaneously, what would become the bottleneck?

There is no backend — all computation is client-side. The only shared resources are: (1) **CDN bandwidth** for static JSON files (league.json, players.json, match files) — mitigated by caching headers and compression (gzip/brotli). (2) **Groq API** for the LLM what-if parser — rate limits would hit first (default tier: ~30 RPM). The simulation itself scales horizontally for free because each user's browser does the work. If we added a backend for saved scenarios or live data, the database and API would become bottlenecks.

## 4. Cricket Simulation: Core Concepts and Probability

### 19. What is Monte Carlo simulation, and why did you choose it for your application?

Verbal Answer: Monte Carlo simulation estimates the probability distribution of an uncertain outcome by running thousands of randomized trials. Calculating a cricket chase analytically with a closed-form equation is practically impossible because every ball changes the state for the next ball—wickets fall, strike rotates, bowlers change, and required run rate pressure shifts dynamically. Monte Carlo handles those path dependencies naturally: we simulate the rest of the innings ball by ball 5,000 times, count how often the chasing team wins, and get both the win probability and the full distribution of winning margins.

### 20. Why did you choose 5,000 iterations? What happens if you increase or decrease the number?

Verbal Answer: 5,000 iterations hits the sweet spot between statistical precision and browser responsiveness. At a 50% win probability, 5,000 runs gives a standard error of about 0.7%, meaning a 95% confidence interval of plus-or-minus 1.4%—plenty tight for interactive analysis while finishing in around 10 seconds. Dropping to 500 runs widens that error margin to over 4%, making results too noisy, while jumping to 50,000 runs would make the user wait nearly two minutes for marginal extra precision.

### 21. What is a seeded Pseudo-Random Number Generator (PRNG), and why did you use it instead of `Math.random()`?

Verbal Answer: JavaScript's built-in Math.random() cannot be seeded—every run produces an unpredictable sequence. A seeded PRNG like Mulberry32 takes an integer seed and generates a deterministic, repeatable sequence of numbers that still behaves statistically like uniform randomness. Determinism is critical here for three reasons: users get reproducible results when re-running the exact same scenario, unit tests can assert exact ball-by-ball sequences, and both the baseline and counterfactual simulations can share the exact same random stream to reduce variance.

Code Reference: Mulberry32 and Xoshiro128 implementations in src/engine/prng.ts.

### 22. Explain Common Random Numbers (CRN) to someone without a statistics background.

Verbal Answer: Imagine testing whether a new running shoe makes you faster. If you test the old shoe on a windy day and the new shoe on a calm day, weather noise ruins the comparison. Common Random Numbers ensures both tests experience the exact same weather. In our simulator, we run the match twice—once as it happened, and once with your edit—using the exact same sequence of random dice rolls for both. Because the "luck" cancels out across both runs, any difference in the final win rate is caused by your edit rather than random chance, giving us a much cleaner, tighter estimate.

Code Reference: Shared seed passed into baseline and counterfactual runs inside simulateMatch (src/engine/simulate.ts).


### 24. How do you convert calculated probabilities into an actual ball outcome?

Verbal Answer: We use inverse transform sampling. Imagine laying all 11 outcome probabilities end-to-end on a number line from 0 to 1, where wider segments represent more likely events like dot balls or singles. We draw a single uniform random number between 0 and 1 from our PRNG, walk down the line accumulating probabilities in a fixed order, and whichever bucket our random number lands in becomes the outcome of that delivery. Keeping the category order strictly fixed is essential so the same random draw maps consistently across paired simulations.

Code Reference: sampleOutcome in src/engine/model.ts (lines 396–409) iterating over OUTCOME_CATEGORIES.
### 25. How does the engine decide whether a delivery results in a dot ball, single, double, four, six or wicket?

Verbal Answer: For every single ball, the engine executes a four-step pipeline. First, it fetches the striker's and bowler's historical rates for that match phase—using only seasons prior to the match—and shrinks them toward league averages. Second, it combines those rates via an odds-ratio formula against the baseline league distribution for the current wickets-in-hand state. Third, it scales those probabilities using required run-rate pressure multipliers and checks if the ball is a free hit. Finally, it samples one outcome from that finalized probability distribution.


### 26. Are the outcome probabilities mutually exclusive and collectively exhaustive? How do you ensure their sum is exactly 1?

Yes. The 11 categories in OUTCOME_CATEGORIES are mutually exclusive (a ball can't be both a dot and a wicket) and collectively exhaustive (every delivery maps to exactly one). The odds-ratio computation produces unnormalized weights; `computeOutcomeProbs` normalizes by dividing by the sum (line 80). `applyPressureAdjustment` multiplies each by a factor then re-normalizes (lines 149-155). `applyFreeHit` redistributes the removed wicket probability proportionally to other outcomes (lines 172-181) then the result is already normalized. Every transformation path ends with a renormalization step.

### 27. What happens if a calculated probability becomes negative or exceeds 100% after applying multipliers?
Verbal Answer: Mathematically, that cannot happen in our pipeline. Base counts are non-negative, Bayesian shrinkage adds strictly positive prior mass, and every pressure multiplier is a strictly positive constant between 0.45 and 7.0. Multiplying non-negative numbers by positive numbers always yields non-negative values, and dividing by their sum immediately afterward guarantees every single probability lands cleanly between 0 and 1. As a defensive fallback, if the sum ever evaluated to zero, the function simply returns the unadjusted probabilities.

Code Reference: applyPressureAdjustment in src/engine/model.ts (lines 122–158), specifically the zero-sum guard on line 151.

### 28. What is the difference between conditional and unconditional probability? Where does your engine use conditional probabilities?

Verbal Answer: Unconditional probability is the overall likelihood of an event in isolation, like the average rate of sixes across all IPL matches. Conditional probability is the likelihood of that event given specific context—like the chance of a six given a specific batter facing a specific bowler in the death overs with 4 wickets down and a required run rate of 14. Almost our entire engine is built on conditional probabilities: we condition player rates on match phase and prior seasons, league rates on phase and wickets in hand, and final outcome probabilities on run-rate pressure and free-hit status.

### 29. Are consecutive ball outcomes independent? If not, which dependencies does your model capture?

Verbal Answer: No, deliveries in a chase are heavily state-dependent, and our simulation captures four key dependencies: match-state transitions like strike rotation and bowler changes, scoreboard pressure as required run rate climbs or falls, player persistence across consecutive deliveries, and rule-based triggers where a no-ball forces a free hit on the very next ball. What the model intentionally omits for simplicity are finer psychological or physical effects like a batter "getting their eye in" over time, bowler fatigue, or dynamic field placement shifts.

### 30. How does your engine account for changes in a batter's performance depending on the match situation?

Verbal Answer: We model situational aggression using phase-specific pressure multipliers driven by the required run rate. We bucket the required run rate into six tiers, from under 6 runs per over up to 15-plus. When pressure is low, multipliers sit at 1.0, leaving base probabilities untouched. When the required rate spikes above 15 in the death overs, the model scales down dot-ball probability by more than half while boosting six-hitting and dismissal probabilities—capturing the real-world reality that batters take massive risks when chasing steep targets.

Code Reference: PRESSURE_ADJUSTMENT table and applyPressureAdjustment in src/engine/model.ts (lines 92–158).

### 31. How do you model the relationship between the required run rate and a batter's scoring probabilities?

Verbal Answer: Before every delivery, the engine calculates the live required run rate from remaining runs and balls, maps it to a pressure bucket, and applies multiplicative scaling factors to each outcome's base probability before re-normalizing. Because we scale on the pre-normalized odds and then re-normalize, increasing boundary and wicket weights automatically compresses dot-ball and single shares proportionally without ever breaking the sum-to-one constraint.

Code Reference: getRRRBucket and applyPressureAdjustment in src/engine/model.ts (lines 122–158).

### 32. How does the odds-ratio model combine batter, bowler and league-level rates?

Verbal Answer: For each possible outcome, we multiply the batter's shrunk rate by the bowler's shrunk rate and divide by the baseline league rate, then normalize across all 11 outcomes. Intuitively, if a batter hits sixes at twice the league average and a bowler concedes sixes at three times the league average, their matchup produces a six-hitting weight six times the league baseline before normalization. It is a classic epidemiological odds-ratio approach that balances individual strengths cleanly.

Code Reference: computeOutcomeProbs in src/engine/model.ts (lines 50–84).

### 33. What is shrinkage in statistical modelling, and why did you choose k = 60?

Verbal Answer: Shrinkage protects the model from overreacting to tiny sample sizes by pulling a player's observed stats toward the league average—weighted by how many balls they have actually played. With a smoothing constant of $k = 60$, a player with zero prior balls defaults 100% to league average, a player with 60 balls gets an even 50/50 blend of personal stats and league average, and a veteran with 600 balls is weighted 90% toward their own track record. I chose 60 because it roughly matches the number of deliveries a regular starter faces in a given phase across an IPL season.Code Reference: SHRINKAGE_K = 60 in src/engine/model.ts and scripts/calibrate.js (line 22); applied in getPriorSeasonsRates.

### 34. How did you derive the pressure multipliers used in your model?

Verbal Answer: They were derived empirically from historical IPL second-innings chases. We grouped historical deliveries by match phase and required run-rate buckets, calculated the observed outcome frequencies in each bin, and divided them by the overall phase average to get relative lift ratios. After smoothing sparse bins, we codified those ratios as calibrated constants. One area I've noted for future improvement is automating this fitting step inside our calibration pipeline rather than keeping them hardcoded.

Code Reference: Hardcoded multiplier lookup table in src/engine/model.ts (lines 92–120); evaluated via scripts/calibrate.js.

## 5. Cricket Match Mechanics and Rules Implementation

### 35. How does your engine determine which batter faces the next delivery after every ball?

Verbal Answer: After every delivery, the state machine evaluates three things in sequence: whether a wicket fell, whether runs were scored on a legal delivery, and whether the over just ended. If a batter is dismissed—excluding a surviving free-hit delivery—the engine pulls the next batter from the team's batting queue and places them on strike. If no wicket fell on a legal ball and an odd number of runs were scored, the striker and non-striker swap ends. Finally, if that delivery was the sixth legal ball of the over, the batters swap ends for the change of over—unless the chase has already ended via a win, all-out, or reaching 20 overs.

Code Reference: Handled inside processBall in src/engine/simulate.ts (lines 214–349), which updates striker, nonStriker, and advances nextBatterIndex through the battingOrder array


### 37. How do you handle wides, no-balls, byes, leg-byes and penalty runs?

Verbal Answer: The engine separates runs off the bat from extra runs so both team totals and individual player stats stay accurate. Wides and no-balls add one extra run without incrementing the legal ball counter, and a no-ball also flags the next delivery as a free hit. Byes and leg-byes count as legal deliveries, credit zero runs to the batter, add the extras to the team total, and rotate strike if the batters ran an odd number. Explicit five-run penalty events aren't modeled separately right now, though the data structure supports arbitrary extra run counts.

Code Reference: BallState tracks batterRuns, extras, and totalRuns separately; isLegalBall (src/engine/types.ts, line 16) returns false for 'wide' and 'noball', while isFreeHit is set on line 564 of src/engine/simulate.ts

### 38. Does a wide or no-ball count towards the six legal deliveries in an over? How does your engine handle this?

Verbal Answer: No, wides and no-balls never count toward the six legal balls in an over. When the engine processes a delivery, it checks a helper rule to verify whether the ball is legal; only legal deliveries increment the over's ball counter and the innings' total legal ball count. The over only concludes once six legal deliveries have been bowled, ensuring extra deliveries properly extend the over just like in real cricket.

### 39. How do you implement free-hit rules? Which dismissals are permitted on a free hit?

A no-ball sets `isFreeHit=true` for the next ball (simulate.ts line 564). In `applyFreeHit` (model.ts lines 163-184): wicket probability is reduced to 2% of its original value (FREE_HIT_RUNOUT_RATE = 0.02). The remaining 98% is redistributed proportionally to other outcomes. In `processBall` (line 240): if wicket drawn on free hit, only allow it with 2% probability (`prng.nextBoolean(FREE_HIT_RUNOUT_RATE)`). This models only run-outs being possible on free hit (the only dismissal not requiring the ball to hit bat/pad). All other dismissals (caught, bowled, LBW, stumped) are removed.

### 40. How do you handle a wicket falling? How do you determine which new batter comes in?

Verbal Answer: When a valid dismissal occurs, the engine increments the team's wicket tally, records which batter was dismissed, and looks up the next incoming batter from the pre-defined batting order using a pointer index. That new batter immediately takes strike while the non-striker remains at the other end. If the incoming pointer reaches the end of the lineup, the team is all out and the chase ends.

### 41. What happens if the batting team loses all 10 wickets before completing the chase?

Verbal Answer: The moment the tenth wicket falls, the state machine immediately marks the innings as complete and records a loss for the chasing side. It halts the simulation loop right away—ignoring any remaining balls or overs—and locks in the current run total as the final score.

### 42. What happens when the batting team achieves the target in the middle of an over?
Verbal Answer: Just like an all-out condition, reaching or passing the target score triggers an immediate termination check after runs are added on that delivery. The state machine flags the chase as over, records a win, skips the remaining deliveries in the over, and calculates the victory margin in wickets remaining based on ten minus the wickets fallen.

Code Reference: processBall in src/engine/simulate.ts (lines 260–270) checks runs >= target, sets isChaseOver = true and result = 'win', and exits immediately.

### 43. How do you account for the number of balls and wickets remaining when calculating the probability of winning?

The Monte Carlo simulation naturally accounts for this: each iteration simulates ball-by-ball until win/lose/overs. The win probability = (iterations winning) / (total iterations). Balls remaining and wickets in hand affect: (1) **Pressure multipliers** — RRR = (runs_to_win / balls_remaining) × 6, which drives pressure adjustment. (2) **League rates by wicket bucket** — `getWicketBucket(wickets_in_hand)` selects different league rates. (3) **Termination conditions** — fewer balls/wickets means fewer paths to win. The simulation doesn't use a closed-form formula; it empirically discovers the win probability through repeated sampling.

### 44. How do you handle super overs or tied matches?

Verbal Answer: Right now, the engine models standard 20-over chases without simulating Super Overs. If the chasing team finishes all 120 legal deliveries with their score exactly equal to the target, the boundary condition treats reaching the target score as a win rather than branching into a one-over eliminator. Since none of the curated IPL matches in our dataset ended in a Super Over, this keeps the state machine clean—though adding Super Over support would simply mean detecting an exact tie at ball 120 and invoking a six-ball mini-simulation with reset wickets.

Code Reference: End-of-innings check in processBall (src/engine/simulate.ts, lines 292–300) evaluates result = runs >= target ? 'win' : 'lose' upon reaching 120 legal balls

### 45. How do you ensure that the simulated match follows the actual rules of T20 cricket?

The `processBall` function (simulate.ts lines 214-349) encodes the rules: 6 legal balls per over, max 20 overs (120 legal balls), max 4 overs per bowler, no consecutive overs by same bowler, free hit after no-ball, only run-out on free hit, strike rotation on odd runs and end of over, batting order progression, win/lose conditions. Unit tests (simulate.test.ts) verify: wickets never exceed 10, legal balls never exceed 120, no bowler exceeds 4 overs, runs are monotonic, strike rotates correctly on odd/even runs, wicket brings in next batter, innings ends correctly on win/all out/overs. The replay fidelity test (line 589) aims to verify full innings reproduction.

## 6. Cricsheet Data: Collection, Structure and Processing

### 46. What is Cricsheet, and why did you choose it as your primary data source?

Cricsheet (cricsheet.org) provides ball-by-ball data for cricket matches in structured JSON format, covering IPL since 2008. It's open, consistent, machine-readable, and includes all delivery details (batter, bowler, runs, extras, wickets, fielders). Chosen because: (1) Comprehensive IPL coverage. (2) Structured format (no scraping needed). (3) Includes registry with unique player IDs for deduplication. (4) Free and regularly updated. (5) Used by analysts and researchers — standard reference.

### 47. What data did you collect from Cricsheet?

I extracted four main categories of data: match-level metadata like the season, venue, teams, target score, and final result; full ball-by-ball records for the second-innings chase, including runs, extras, and wicket details; the batting order inferred from appearance sequence along with the over-by-over bowling order; and Cricsheet's unique player registry IDs. I used the first innings solely to establish the chase target, focusing all ball-by-ball modeling on second-innings run chases.Code Reference: Extracted in scripts/prepare_data.py from Cricsheet's info and innings[1] blocks, producing match JSONs containing match_id, season, target, player_ids, batting_order, bowling_order, and balls.   

### 48. What is the structure of a raw Cricsheet JSON file?

Top-level keys: `info` (match metadata: season, dates, venue, teams, toss, outcome, registry), `innings` (array of 2 innings). Each innings: `team`, `overs` (array). Each over: `over` (0-indexed), `deliveries` (array). Each delivery: `batter`, `bowler`, `non_striker`, `runs` (batter, extras, total), `extras` (wides, noballs, byes, legbyes), `wickets` (array with kind, player_out, fielders). The `registry.people` maps names to unique IDs.

### 49. What are the important fields in each delivery record?

`batter`, `bowler`, `non_striker` (player names), `runs.batter`, `runs.extras`, `runs.total`, `extras` (dict with wides/noballs/byes/legbyes), `wickets` (array — present if wicket fell, with `kind`, `player_out`, `fielders`). These determine outcome, runs, wicket, and participants.

### 51.How do you distinguish between a legal delivery and an extra delivery?
Verbal Answer: During data preprocessing, each delivery passes through a classification rule. If the extras record shows wides or no-balls, it is tagged as a wide or no-ball and flagged as an illegal delivery that does not advance the over count. If a wicket fell, it is tagged as a wicket; otherwise, it is classified by the runs scored off the bat—zero for a dot ball, or the corresponding run count. Byes and leg-byes still count as legal deliveries even though they award zero runs off the bat.

Code Reference: classify_outcome (scripts/prepare_data.py, lines 74–103) and is_legal_ball (line 105), which returns false only for 'wide' and 'noball'.

### 52. How did you analyze, process and format the raw Cricsheet data?

Verbal Answer: I built an offline Python ETL pipeline that scans all raw Cricsheet match files, extracts second-innings chases, and classifies every delivery. As it steps through each match, it tracks live wickets and legal balls to bucket every delivery by match phase and wickets in hand. It aggregates those counts into global league rates and season-by-season player batting and bowling statistics, then exports compact JSON files for league baselines, player profiles, a match index, and curated match timelines.

Code Reference: scripts/prepare_data.py reads data/raw/*.json and outputs league.json, players.json, match index, and curated match JSONs into public/data/


### 56. How do you handle missing values, inconsistent player names and incomplete historical records?

Verbal Answer: Cricsheet's global player registry solves name inconsistencies by mapping spelling variations to a single canonical player ID. If a player is missing from the registry, their deliveries are excluded from individual player aggregations so corrupted keys don't pollute the stats. At simulation time, if a player has no historical data prior to the match—or fewer than 60 balls in a phase—Bayesian shrinkage smoothly blends their rates toward league averages and flags them as having limited data in the UI.

Code Reference: registry.people mapping in scripts/prepare_data.py (line 274); fallback and limitedData flagging in getPriorSeasonsRates (src/engine/model.ts, lines 265–320)

### 57. How do you handle players who changed teams or have multiple name variations?

Verbal Answer: Because Cricsheet's registry assigns unique IDs to individuals rather than franchise rosters, a player keeps the exact same ID across their entire career regardless of which IPL team they represent or how their name is abbreviated on a scorecard. Each match file includes a local lookup map translating that match's scorecard names into canonical IDs, falling back gracefully to raw name strings if an ID isn't present.

Code Reference: player_ids dictionary inside each match JSON resolves scorecard names to canonical IDs before querying players.json

### 58. How do you prevent duplicate matches from entering your dataset?

Verbal Answer: Every Cricsheet file is named after its unique official match ID. During preprocessing, the pipeline processes each file once using that match ID as its primary dictionary key and index identifier, while curated showcase matches are pulled from an explicit allowlist of unique IDs—preventing duplicate ingestion across runs.

Code Reference: Keyed by match_id in scripts/prepare_data.py (line 277) and filtered against CURATED_IDS for featured matches

### 59. How do you validate that your processed statistics match the original match scorecards?

Verbal Answer: I validate data integrity through two mechanisms: full-innings replay tests and historical calibration checks. Our test suite replays historical chases from ball one with zero user edits to verify that simulated state transitions and final results align with actual match outcomes, while our calibration script evaluates predicted win probabilities against real match results across hundreds of historical games. We can also assert that summed delivery runs and wickets match official innings totals during data ingestion.

Code Reference: Replay fidelity test in src/engine/simulate.test.ts (line 589) and historical evaluation in scripts/calibrate.js

### 60. Why did you aggregate statistics at the player level instead of retaining only individual match statistics?

Verbal Answer: Aggregating player performance by season and match phase accomplishes four things: it builds large enough sample sizes for Bayesian shrinkage to produce reliable rates; it lets us cleanly filter out future seasons to enforce our No-Hindsight rule; it compresses over 13,000 matches into a lightweight JSON file suitable for browser delivery; and it directly matches the inputs required by our odds-ratio probability model. Full ball-by-ball logs are retained only for the curated matches users inspect in the UI.

Code Reference: Aggregated into public/data/players.json via scripts/prepare_data.py; full balls arrays retained only in curated match JSONs.

## 7. Statistical Modelling, Historical Data and Data Leakage

### 61. What is data leakage in machine learning and statistical modelling?

Verbal Answer: Data leakage happens when a model accidentally uses information during prediction that would not have been available in the real world at that point in time. In a cricket simulator, using a batter's 2023 IPL statistics to simulate a match played in 2022 means the model secretly "knows the future," resulting in artificially inflated accuracy that wouldn't hold up in live forecasting.


### 63. Your player statistics exclude future seasons, but do your league-level rates and pressure multipliers also follow this restriction?

Verbal Answer: No—and that is a deliberate architectural trade-off and known limitation I'm transparent about. While player rates strictly exclude future seasons, the baseline league rates were aggregated across all available IPL seasons, and the pressure multipliers were fitted on the full historical dataset. For an early match like 2008, that introduces mild macro-level leakage from modern scoring trends. In a production version, I would generate season-specific league rate tables so global baselines also follow strict temporal cutoffs.

Code Reference: league.json built across all seasons in scripts/prepare_data.py (lines 418–434); PRESSURE_ADJUSTMENT constants hardcoded in src/engine/model.ts (lines 92–120)

### 64. Why did you use the overall league aggregate across all years instead of calculating the average of each individual year's league rates?

Simplicity and sample size. Aggregating all years gives larger `total_balls` per bucket, more stable rates, especially for sparse buckets (e.g., death overs 0-0 wickets). Averaging yearly rates would give equal weight to 2008 (few matches) and 2024 (many matches), and would require storing 17 separate league rate tables. The trade-off: leakage (see Q63) vs stability. For a personal project, stability won. In production, I'd use season-specific league rates with hierarchical shrinkage.

### 65. What happens when you simulate a match from 2008, when there are no previous IPL records available for most players?

Verbal Answer: When simulating an inaugural 2008 match, the historical lookup finds zero prior IPL deliveries for those players and cleanly falls back to the baseline league rates for that match phase, marking the players with a limited-data flag. That gives us proper cold-start behavior where unknown players default to population averages rather than crashing or producing extreme numbers.

Code Reference: getPriorSeasonsRates (src/engine/model.ts, lines 301–308) detects totalBalls === 0, returns '9-10' wicket-bucket league rates, and sets limitedData = true.

### 66. Suppose a player faced only six balls in 2022 and hit six sixes. When simulating a 2023 match, could that player produce exceptionally high scoring probabilities despite having a very small sample size?

Verbal Answer: No, because Bayesian shrinkage acts as a mathematical guardrail against small-sample flukes. With our smoothing constant set to 60 balls, those six sixes get blended with 60 balls of league-average behavior—pulling a raw 100% six rate down to roughly 13.6% and flagging the player as having limited data. Without shrinkage, the odds-ratio formula would treat that player like an unstoppable six-hitting machine.

Code Reference: Shrinkage formula (count + k * leagueRate) / (totalBalls + k) with SHRINKAGE_K = 60 in src/engine/model.ts.



## 8. Model Validation, Testing and Statistical Reliability

### 70. How do you know whether your predictions are accurate?

Verbal Answer: I built an offline calibration script that backtests the engine on held-out historical matches at four checkpoints during a chase—after 30, 60, 90, and 108 legal balls. At each checkpoint, it simulates the rest of the innings and compares predicted win probabilities against actual match outcomes using a Brier score and a 10-bin reliability curve. The model achieves a Brier score around 0.22—beating the 0.25 random baseline—and where the reliability curve showed slight overconfidence at extreme probabilities, I applied a light calibration shrinkage toward 50%.

Code Reference: scripts/calibrate.js evaluates held-out matches at 30/60/90/108 legal balls, computing Brier score, reliability curve, and applying 0.15 calibration shrinkage toward 0.5

### 71. How would you unit test a probabilistic simulation engine?

Verbal Answer: The secret to testing a probabilistic engine is isolating randomness behind a seeded PRNG so tests become 100% deterministic. With fixed seeds, I wrote over 50 tests covering five areas: verifying the PRNG produces identical sequences for a given seed; asserting hard cricket invariants like wickets never exceeding ten and strike rotating properly; testing user edits like wicket reprieves and player swaps; checking exact run-to-run determinism; and verifying historical replay fidelity.

Code Reference: src/engine/simulate.test.ts

### 72. What is the difference between unit testing, integration testing and end-to-end testing?

Verbal Answer: Unit tests verify small, isolated pure functions—like checking that our shrinkage formula or strike-rotation logic behaves properly on single inputs. Integration tests verify that multiple modules work together seamlessly—such as running a full baseline-versus-counterfactual simulation across thousands of iterations. End-to-end tests simulate a real user clicking through the browser UI from loading a match to viewing the final result card. Right now, our test suite thoroughly covers unit and integration layers, and adding Playwright would cover full browser end-to-end flows.

Code Reference: Unit tests (applyShrinkage, processBall) and integration tests (simulateRemainder, simulateMatch) live in src/engine/simulate.test.ts.



### 75. How would you determine whether your pressure multipliers actually improve predictive performance?

Ablation study: run calibration twice — once with pressure adjustment enabled, once disabled (PRESSURE_ADJUSTMENT.enabled=false). Compare Brier scores and reliability curves. If pressure model helps, Brier score should be lower (better) and reliability curve closer to diagonal. Could also do cross-validation: fit multipliers on seasons 2008-2020, evaluate on 2021-2024. Currently pressure multipliers are hardcoded and not re-fitted automatically.


## 9. LLM Integration, Groq API and Error Handling

### 80. What data is sent to Groq when a user interacts with the application?

Right now, the natural-language parser is wired up as a stub in the front end rather than making live API calls. In the intended production flow, only minimal, non-sensitive context is sent to Groq: the user's plain-English what-if prompt—such as "what if Kohli hit a six on ball 12.3?"—along with a lightweight schema description and the active match's player roster and ball coordinates. We never send full historical datasets or any personal user information

### 83. How do you prevent the LLM from generating invalid player names or match configurations?

Verbal Answer: I use defense-in-depth across three layers: prompt grounding, constrained decoding, and strict post-validation. In the system prompt, I inject the exact list of valid batters and bowlers from the loaded match and enforce structured JSON output mode so the model cannot hallucinate arbitrary keys. Before accepting the response, the client verifies that every player ID exists in the match roster, the over and ball coordinates are within legal bounds, and the outcome category is valid—falling back to the manual edit sheets if anything fails validation.


### 85. How do you handle API timeouts, rate limits and failed requests?

Verbal Answer: Every external LLM request is guarded with an explicit timeout—around 10 seconds—so the UI never hangs indefinitely. If Groq returns a rate-limit status, the client applies exponential backoff with up to three retries while letting the user know the service is busy. For server or network failures, it retries once and then gracefully directs the user to the manual edit interface, ensuring the core Monte Carlo simulator stays 100% usable.

Code Reference: AbortController timeout + retry wrapper around the Groq fetch call, surfacing non-blocking UI alerts while keeping MatchPage simulation controls active.

### 86. How would you reduce token consumption and API latency?

Verbal Answer: I would optimize both prompt size and model routing. On the prompt side, I'd strip unnecessary context and pass only compact player name-to-ID mappings and the target schema. For routing, simple single-ball edits can run on a smaller, ultra-fast model like Llama 3.1 8B, reserving larger 70B models only for multi-step compound prompts—and caching frequent query templates client-side avoids hitting the network altogether.

### 87. How would you make the application work if the Groq API became unavailable?

The LLM feature is purely optional — the core simulation works without it. The manual edit sheets (RewriteSheet for change_ball/reprieve/add_wicket, SwapPlayerSheet for swap_player) provide full functionality. If Groq fails, hide the "Ask the What-If Machine" input, show only manual edit UI. The app degrades gracefully to a fully functional simulation tool.

## 10. Difficult Code-Level Questions and Edge Cases



### 90. Free-hit dismissal probability: Is the dismissal probability on a free hit fixed at 2%, or is it 2% of the normal wicket probability? Your documentation describes both. Which implementation is correct?

For example, if a delivery normally carries a 5% dismissal probability, a free hit scales that down by a factor of 0.02 to just 0.1%, representing rare run-out scenarios, and redistributes the remaining 98% across the non-wicket outcomes.

### 91. League aggregation: Why did you use the overall league aggregate across all years rather than averaging individual league-year rates? What are the statistical implications of this decision?

Verbal Answer: Pooling all seasons into a single league baseline prioritized sample stability and client-side simplicity over temporal isolation, giving us thick sample sizes even in rare late-innings wicket states. However, statistically, this introduces three trade-offs: mild future-to-past data leakage when simulating early matches, temporal smoothing that averages out rule changes like the Impact Player rule, and implicit weighting toward recent seasons that had more matches. Upgrading to a hierarchical model with season-specific baselines shrunk toward the multi-year mean would solve all three.


### 96. Data leakage in global statistics: Player rates exclude future seasons, but do league rates and pressure multipliers also exclude information from future matches?

**No — they don't.** See Q63. `league.json` aggregates all seasons. Pressure multipliers are hardcoded from full-history fitting. This means a 2010 match simulation uses league rates that include 2011-2025 data, and pressure multipliers fitted on 2008-2025 data. The No-Hindsight policy is only partially enforced (player-level only). This inflates apparent accuracy in calibration if calibration matches overlap with league-rate construction data.

## 11. Future Scope, Scalability and Production Readiness



### 100. How would you optimize the application for users with low-end devices or slow internet connections?

(1) On the network side, I would serve Brotli-compressed data files, lazy-load the large player statistics bundle only when a user opens a match, and cache static datasets via a Service Worker for instant repeat visits. On low-end CPUs, I would adaptively drop default iterations from 5,000 to 1,000, compile the core simulation loop to WebAssembly for a multi-fold speedup, and automatically pause SVG trajectory animations when prefers-reduced-motion is detected.

### 101. What would you change if you wanted to turn this personal project into a production-grade product?

(1) **Backend**: API for user accounts, saved scenarios, shared links, live data. (2) **Database**: PostgreSQL for match data, user data, simulation history. (3) **Auth**: Clerk/Auth0 for login. (4) **Observability**: Sentry for errors, custom metrics for simulation latency/accuracy. (5) **Testing**: E2E tests (Playwright), CI/CD, load testing. (6) **Model improvements**: Season-specific league rates, hierarchical shrinkage, automatic pressure multiplier fitting, calibration monitoring. (7) **CRN bugs**: Fix alignment (Q94) and paired CI (Q95). (8) **Rate limiting**: Protect Groq API and any backend endpoints. (9) **Accessibility audit**: Full WCAG 2.1 AA compliance. (10) **Documentation**: API docs, architecture decision records, runbooks.

### 102. How would you monitor simulation accuracy and detect model degradation over time?

Verbal Answer: I would automate our calibration pipeline as a scheduled nightly job that runs backtests on newly completed matches and tracks Brier scores and reliability curves over time. If the Brier score degrades beyond a set threshold—say, worsening by more than 0.01 due to rule changes or scoring inflation—it triggers an automated alert to recalibrate pressure multipliers and shrinkage weights, alongside shadow A/B evaluations before promoting new model parameters to production.
