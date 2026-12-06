import { useEffect, useState } from 'react';
import { GridQuestionLogo } from './GridQuestionLogo';

interface HowItWorksOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'overview' | 'edits' | 'math' | 'charts';

export function HowItWorksOverlay({ isOpen, onClose }: HowItWorksOverlayProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>('overview');

  // Close on Escape key & lock background scroll while open
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tabs: { id: GuideTab; label: string; step: string }[] = [
    { id: 'overview', step: '01', label: 'How It Works' },
    { id: 'edits', step: '02', label: 'Edit Tools' },
    { id: 'math', step: '03', label: 'Engine & Math' },
    { id: 'charts', step: '04', label: 'Reading Results' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
      onClick={onClose}
      style={{ backgroundColor: 'rgba(31, 30, 28, 0.65)', backdropFilter: 'blur(2px)' }}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--color-bg-card, #FFFDF9)',
          border: '2.5px solid var(--color-secondary, #3D3A35)',
          borderRadius: 'var(--radius-lg, 8px)',
          boxShadow: '8px 8px 0px var(--color-primary, #DF633A)',
        }}
      >
        {/* Modal Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b-2"
          style={{
            backgroundColor: 'var(--color-bg, #FAF4E8)',
            borderColor: 'var(--color-border, #E5D8C0)',
          }}
        >
          <div className="flex items-center gap-3">
            <GridQuestionLogo size={36} className="shrink-0" />
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-muted block">
                + System Architecture & Guide +
              </span>
              <h2
                id="how-it-works-title"
                className="font-bold text-lg sm:text-xl text-secondary leading-tight"
              >
                Inside the What-If Machine
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="btn-secondary font-mono text-sm px-3 py-1.5 cursor-pointer"
          >
            ESC ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 border-b-2"
          role="tablist"
          style={{
            backgroundColor: 'var(--color-bg-hover, #F5ECD8)',
            borderColor: 'var(--color-border, #E5D8C0)',
          }}
        >
          {tabs.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className="px-3 py-3 text-left sm:text-center font-mono text-xs sm:text-sm transition-colors cursor-pointer border-b-2 sm:border-b-0 sm:border-r last:border-r-0"
                style={{
                  backgroundColor: isActive ? 'var(--color-bg-card, #FFFDF9)' : 'transparent',
                  borderColor: 'var(--color-border, #E5D8C0)',
                  color: isActive ? 'var(--color-primary, #DF633A)' : 'var(--color-secondary, #3D3A35)',
                  fontWeight: isActive ? 700 : 500,
                }}
              >
                <span className="opacity-60 mr-1.5">{tab.step}.</span>
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6 text-secondary leading-relaxed">
          {activeTab === 'overview' && (
            <>
              <div
                className="p-4 rounded"
                style={{
                  backgroundColor: 'var(--color-primary-light, #FDF3ED)',
                  border: '1.5px solid var(--color-primary, #DF633A)',
                }}
              >
                <p className="font-semibold text-secondary mb-1">
                  Think of this app as a parallel-universe simulator for IPL chases.
                </p>
                <p className="text-sm">
                  Instead of guessing what might have happened after a dropped catch, a
                  controversial wicket, or a bowling change, the engine rewinds the real
                  Cricsheet ball-by-ball scorecard, applies your edit, and plays out the
                  remaining deliveries <strong>5,000 times</strong> to measure how often
                  the chasing team wins[cite: 1].
                </p>
              </div>

              {/* 4-Stage Pipeline */}
              <div className="space-y-3">
                <h3 className="font-mono text-xs uppercase tracking-wider text-primary font-bold">
                  End-to-End Simulation Pipeline
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="card p-4">
                    <div className="font-mono text-xs font-bold text-primary mb-1">
                      STAGE 1 · HISTORICAL REPLAY
                    </div>
                    <p className="text-sm">
                      Every delivery <em>before</em> your earliest edit is replayed
                      deterministically using what actually happened in the real match—so
                      the score, wickets lost, batters at the crease, and bowler overs
                      match reality up to that exact ball[cite: 1].
                    </p>
                  </div>

                  <div className="card p-4">
                    <div className="font-mono text-xs font-bold text-primary mb-1">
                      STAGE 2 · COUNTERFACTUAL INJECTION
                    </div>
                    <p className="text-sm">
                      At your edited delivery (or lineup swap), the engine overrides the
                      match state—changing runs, saving a dismissed batter, adding a
                      wicket, or swapping players—and updates strike rotation and the
                      required run rate[cite: 1].
                    </p>
                  </div>

                  <div className="card p-4">
                    <div className="font-mono text-xs font-bold text-primary mb-1">
                      STAGE 3 · 10,000 MONTE CARLO RUNS
                    </div>
                    <p className="text-sm">
                      Inside a background Web Worker (so the UI never freezes), the engine
                      runs <strong>5,000 Baseline simulations</strong> (original timeline)
                      and <strong>5,000 Edited simulations</strong> (your timeline) ball
                      by ball until a team wins, gets bowled out, or finishes 20 overs[cite: 1].
                    </p>
                  </div>

                  <div className="card p-4">
                    <div className="font-mono text-xs font-bold text-primary mb-1">
                      STAGE 4 · CAUSAL SWING VERDICT
                    </div>
                    <p className="text-sm">
                      By pairing both timelines with identical random number streams
                      (<strong>Common Random Numbers</strong>), random luck cancels out—isolating
                      the true net win-probability swing caused by your edit[cite: 1].
                    </p>
                  </div>
                </div>
              </div>

              {/* Why 5,000 Simulations */}
              <div className="card p-4" style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}>
                <h4 className="font-mono text-xs uppercase tracking-wider font-bold text-secondary mb-1.5">
                  Why run 5,000 simulations instead of 1?
                </h4>
                <p className="text-sm">
                  Cricket has variance: an inside edge can miss the stumps or hit them; a
                  lofted drive can clear the rope or find deep mid-wicket. Playing the
                  remainder of the match 5,000 times turns single-game luck into a reliable
                  probability distribution—showing not just <em>who</em> wins most often,
                  but by how many wickets or runs[cite: 1].
                </p>
              </div>
            </>
          )}

          {activeTab === 'edits' && (
            <>
              <p className="text-sm">
                Click any delivery chip on the match timeline (or open the player swap
                drawer) to queue counterfactual changes[cite: 1]. You can stack multiple edits across
                different overs and run them all together[cite: 1].
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="card-elevated p-4">
                  <span className="badge badge-primary font-mono text-xs mb-2 inline-block">
                    CHANGE_BALL
                  </span>
                  <h3 className="font-bold text-base mb-1">Change Ball Outcome</h3>
                  <p className="text-sm">
                    Turn any delivery into a dot, 1, 2, 3, 4, 6, wicket, wide, or no-ball[cite: 1].
                    Wides and no-balls add 1 extra run without consuming a legal ball—and a
                    no-ball automatically turns the next delivery into a Free Hit[cite: 1].
                  </p>
                </div>

                <div className="card-elevated p-4">
                  <span className="badge badge-success font-mono text-xs mb-2 inline-block">
                    REPRIEVE
                  </span>
                  <h3 className="font-bold text-base mb-1">Reprieve a Dismissed Batter</h3>
                  <p className="text-sm">
                    Imagine a dropped catch or an overturned LBW[cite: 1]. The batter stays at the
                    crease with 0–6 runs scored on that ball, keeping their batting order
                    intact for the rest of the chase[cite: 1].
                  </p>
                </div>

                <div className="card-elevated p-4">
                  <span className="badge badge-error font-mono text-xs mb-2 inline-block">
                    ADD_WICKET
                  </span>
                  <h3 className="font-bold text-base mb-1">Force a Wicket</h3>
                  <p className="text-sm">
                    Dismiss the current striker on a ball they originally survived[cite: 1]. The
                    next batter in the lineup walks in immediately (and if wickets reach 10,
                    the innings ends all-out on the spot)[cite: 1].
                  </p>
                </div>

                <div className="card-elevated p-4">
                  <span className="badge badge-warning font-mono text-xs mb-2 inline-block">
                    SWAP_PLAYER
                  </span>
                  <h3 className="font-bold text-base mb-1">Swap Batter or Bowler</h3>
                  <p className="text-sm">
                    Substitute a different batter or bowler from the start of the innings or
                    from a chosen delivery onward—substituting their historical phase-by-phase
                    scoring or bowling profile into every remaining ball[cite: 1].
                  </p>
                </div>
              </div>

              <div className="card p-4" style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}>
                <h4 className="font-mono text-xs uppercase tracking-wider font-bold mb-1">
                  Cricket Rules Enforced Automatically
                </h4>
                <ul className="text-sm list-disc pl-5 space-y-1">
                  <li>
                    <strong>Strike Rotation:</strong> Batters cross ends on odd runs (1, 3),
                    when a non-free-hit wicket falls, and at the end of every 6-ball over[cite: 1].
                  </li>
                  <li>
                    <strong>Bowler Constraints:</strong> No bowler can bowl consecutive overs
                    or exceed 4 overs; if a simulated chase deviates from the recorded
                    bowling plan in the death overs (16–20), the engine weights top
                    death-economy specialists[cite: 1].
                  </li>
                  <li>
                    <strong>Free Hits:</strong> After a no-ball, dismissal probability drops
                    to a 2% run-out rate, redistributing the remaining chance across scoring
                    shots[cite: 1].
                  </li>
                </ul>
              </div>
            </>
          )}

          {activeTab === 'math' && (
            <>
              <p className="text-sm">
                For every simulated delivery, the engine calculates custom probabilities across
                11 outcomes (<code>dot, 1, 2, 3, 4, 6, wicket, wide, noball, bye, legbye</code>)[cite: 1]
                using five statistical steps:
              </p>

              <div className="space-y-3">
                <div className="card p-4">
                  <h3 className="font-mono text-xs font-bold uppercase text-primary mb-1">
                    1. Strict No-Hindsight History
                  </h3>
                  <p className="text-sm">
                    When simulating a match from season <em>S</em> (e.g., 2016), the engine
                    aggregates player stats <strong>only from seasons strictly before <em>S</em></strong>{' '}
                    (2008–2015), split by phase (Powerplay 1–6, Middle 7–15, Death 16–20) and
                    role (batting vs. bowling)[cite: 1]. Future career peaks never leak into past matches[cite: 1].
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-mono text-xs font-bold uppercase text-primary mb-1">
                    2. Empirical Bayes Shrinkage (k = 60)
                  </h3>
                  <p className="text-sm mb-2">
                    To stop small sample sizes (e.g., a batter hitting two sixes in 5 career
                    balls) from creating unrealistic 40% boundary rates, raw counts are smoothed
                    toward the IPL league average using 60 pseudo-balls of prior weight[cite: 1]:
                  </p>
                  <div
                    className="font-mono text-xs p-2.5 rounded overflow-x-auto"
                    style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}
                  >
                    rate(outcome) = (playerCount + 60 × leagueRate) / (totalBalls + 60)
                  </div>
                </div>

                <div className="card p-4">
                  <h3 className="font-mono text-xs font-bold uppercase text-primary mb-1">
                    3. Log5 / Odds-Ratio Matchup Blending
                  </h3>
                  <p className="text-sm mb-2">
                    The batter’s shrunk rate <em>B</em> and bowler’s shrunk rate <em>W</em> are
                    combined relative to the league baseline <em>L</em> conditioned on both the
                    match phase and current wickets-in-hand bucket (9–10 down to 1–2):
                  </p>
                  <div
                    className="font-mono text-xs p-2.5 rounded overflow-x-auto"
                    style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}
                  >
                    P(outcome) ∝ [ B(outcome | batter, phase) × W(outcome | bowler, phase) ] / L(outcome | phase, wicketsInHand)
                  </div>
                </div>

                <div className="card p-4">
                  <h3 className="font-mono text-xs font-bold uppercase text-primary mb-1">
                    4. Chase Pressure & Common Random Numbers (CRN)
                  </h3>
                  <p className="text-sm">
                    When chase pressure is active, Required Run Rate (RRR) buckets scale up
                    boundaries and wickets under high scoreboard pressure[cite: 1]. Finally, paired{' '}
                    <code>Mulberry32</code> PRNG seeds (<code>seed + i × 1000</code>) feed the
                    exact same random stream into baseline iteration <em>i</em> and edited
                    iteration <em>i</em>, slashing Monte Carlo noise by ~10×[cite: 1].
                  </p>
                </div>
              </div>
            </>
          )}

          {activeTab === 'charts' && (
            <>
              <p className="text-sm">
                Once all 10,000 simulations finish, the results dashboard summarizes how your
                counterfactual timeline compares against the original match state[cite: 1]:
              </p>

              <div className="space-y-3">
                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-1">
                    Baseline vs. Edited Win Probability & Net Swing (pp)
                  </h3>
                  <p className="text-sm">
                    <strong>Original Win Prob</strong> is the chasing team’s mathematical
                    win rate across 5,000 simulations <em>without</em> your edit (stripping
                    away hindsight)[cite: 1]. <strong>New Win Prob</strong> is their win rate across
                    5,000 simulations <em>with</em> your edit[cite: 1]. <strong>Swing</strong> is the
                    difference in percentage points (<code>Edited − Baseline</code>)[cite: 1].
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-1">
                    95% Confidence Interval & P-Value
                  </h3>
                  <p className="text-sm">
                    Because Monte Carlo simulation relies on finite random sampling, the{' '}
                    <strong>95% Confidence Interval</strong> shows the statistical margin of
                    error around the swing, while the two-tailed <strong>P-Value</strong> tests
                    whether the shift is statistically meaningful (<code>p &lt; 0.05</code>) or
                    indistinguishable from simulation noise[cite: 1].
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-1">
                    Outcome & Final Score Distributions
                  </h3>
                  <p className="text-sm">
                    Breaks down all 5,000 counterfactual endings into histograms: final total
                    scores reached, wins grouped by wickets remaining, and losses grouped by run
                    deficit (<code>1–5</code>, <code>6–10</code>, <code>11–20</code>,{' '}
                    <code>20+</code> runs short)[cite: 1].
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-1">
                    Sample Cumulative Run Trajectories
                  </h3>
                  <p className="text-sm">
                    Plots 40 individual simulated chases ball-by-ball against the horizontal
                    target line—letting you visually see how often the chase crosses the
                    target early versus stalling under wicket collapses[cite: 1].
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-t-2"
          style={{
            backgroundColor: 'var(--color-bg, #FAF4E8)',
            borderColor: 'var(--color-border, #E5D8C0)',
          }}
        >
          <span className="font-mono text-xs text-muted">
            5,000 Baseline + 5,000 Counterfactual · Cricsheet Data
          </span>
          <button
            type="button"
            onClick={onClose}
            className="btn-primary font-mono text-xs sm:text-sm px-5 py-2 cursor-pointer"
          >
            Got It — Back to App
          </button>
        </div>
      </div>
    </div>
  );
}