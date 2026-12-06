import { useState, useEffect, useRef } from 'react';
import { Header } from '../components/Header';
import { loadCalibrationData } from '../lib/data';

export function HowItWorks({ onBack }: { onBack: () => void }) {
  const [calibration, setCalibration] = useState<any>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    loadCalibrationData().then(setCalibration);
  }, []);

  // Draw reliability diagram
  useEffect(() => {
    if (!calibration || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = 400;
    const height = 300;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const margin = { top: 30, right: 30, bottom: 50, left: 50 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Background - Liva AI light
    ctx.fillStyle = '#fafafa';
    ctx.fillRect(0, 0, width, height);

    // Grid
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 0.5;
    for (let i = 1; i <= 4; i++) {
      const x = margin.left + (i / 4) * innerWidth;
      const y = margin.top + (i / 4) * innerHeight;
      ctx.beginPath();
      ctx.moveTo(x, margin.top);
      ctx.lineTo(x, height - margin.bottom);
      ctx.moveTo(margin.left, y);
      ctx.lineTo(width - margin.right, y);
      ctx.stroke();
    }

    // Perfect calibration line
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.moveTo(margin.left, height - margin.bottom);
    ctx.lineTo(width - margin.right, margin.top);
    ctx.stroke();
    ctx.setLineDash([]);

    // Axes
    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(margin.left, margin.top);
    ctx.lineTo(margin.left, height - margin.bottom);
    ctx.lineTo(width - margin.right, height - margin.bottom);
    ctx.stroke();

    // Reliability points
    if (calibration.reliability) {
      calibration.reliability.forEach((bin: any, _i: number) => {
        const x = margin.left + (bin.predicted) * innerWidth;
        const y = margin.top + (1 - bin.actual) * innerHeight;

        // Error bar (vertical)
        ctx.strokeStyle = '#4f46e5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const yLower = margin.top + (1 - (bin.actual + 0.05)) * innerHeight;
        const yUpper = margin.top + (1 - Math.max(0, bin.actual - 0.05)) * innerHeight;
        ctx.moveTo(x, yLower);
        ctx.lineTo(x, yUpper);
        ctx.stroke();

        // Point - clean circle
        ctx.fillStyle = '#4f46e5';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, 2 * Math.PI);
        ctx.fill();

        // Sample size indicator
        ctx.fillStyle = '#9ca3af';
        ctx.font = '10px "Geist Mono", "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`N=${bin.count}`, x, y - 12);
      });
    }

    // Labels
    ctx.fillStyle = '#9ca3af';
    ctx.font = '10px "Geist Mono", "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i <= 4; i++) {
      const val = i / 4;
      const x = margin.left + val * innerWidth;
      const y = margin.top + (1 - val) * innerHeight;
      ctx.fillText(`${(val * 100).toFixed(0)}%`, x, height - margin.bottom + 20);
      ctx.fillText(`${(val * 100).toFixed(0)}%`, margin.left - 12, y + 4);
    }

    // Axis titles
    ctx.textAlign = 'center';
    ctx.font = '500 12px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#4f46e5';
    ctx.fillText('Predicted Win Probability', width / 2, height - 10);
    ctx.save();
    ctx.translate(15, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Actual Win Frequency', 0, 0);
    ctx.restore();
  }, [calibration]);

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <Header onHomeClick={onBack} />

      <main className="container-main py-8 max-w-4xl relative z-10">
        <div className="mb-8 animate-fade-in-down">
          <button onClick={onBack} className="btn-secondary text-sm mb-4">
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <h1 className="text-heading font-bold text-primary mb-2">How It Works</h1>
          <p className="text-secondary text-sm">The methodology behind the What-If Machine, model calibration, and limitations.</p>
        </div>

        {/* Model Overview */}
        <section className="card-elevated mb-6 hover-lift animate-fade-in-up">
          <h2 className="text-subheading font-bold text-primary mb-4 flex items-center gap-2">
            <span className="badge-primary px-3 py-1">Model</span>
            Simulation Model
          </h2>
          <div className="space-y-4 text-secondary text-sm font-mono leading-relaxed">
            <p className="uppercase tracking-wider">
              The What-If Machine uses a <strong>ball-level Monte Carlo simulation</strong> to estimate how changing one moment
              in an IPL chase affects the final outcome. Here's how it works:
            </p>

            <div className="space-y-3 pt-4">
              <h3 className="font-semibold text-primary text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge-warning px-2 py-1">1</span>
                Outcome Model (Odds-Ratio Method)
              </h3>
              <p className="text-secondary">
                For each delivery, we compute the probability of each outcome (dot, 1, 2, 3, 4, 6, wicket, wide, no-ball)
                using the odds-ratio formula:
              </p>
              <pre className="card p-3 overflow-x-auto font-mono text-sm animate-fade-in-up" style={{ background: 'var(--color-bg)' }}>
{`P(OUTCOME) ∝ B(OUTCOME|BATTER,PHASE) × W(OUTCOME|BOWLER,PHASE) / L(OUTCOME|PHASE,WICKETS)`}
              </pre>
              <p className="text-secondary">
                Where <strong>B</strong> is the batter's rate, <strong>W</strong> is the bowler's rate, and <strong>L</strong> is the
                league rate for that phase and wickets-in-hand bucket. All rates are <strong>shrunken toward the league average</strong>
                using <code>K = 60</code> balls: <code>RATE = (COUNT + K×LEAGUE) / (N + K)</code>.
              </p>
            </div>

            <div className="space-y-3 pt-4">
              <h3 className="font-semibold text-primary text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge-warning px-2 py-1">2</span>
                Chase Pressure Adjustment
              </h3>
              <p className="text-secondary">
                Batting outcome rates shift with the <strong>required run rate (RRR)</strong> relative to the current run rate.
                We fit bucketed multipliers on boundary/dot/wicket probabilities by RRR bucket and phase.
                This is validated via calibration — if it doesn't improve the Brier score, it's disabled.
              </p>
            </div>

            <div className="space-y-3 pt-4">
              <h3 className="font-semibold text-primary text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge-warning px-2 py-1">3</span>
                Match Mechanics
              </h3>
              <ul className="list-disc list-inside space-y-1 pl-4 text-secondary">
                <li>Legal-ball counting: Wides/no-balls add runs, don't advance the ball count</li>
                <li>Strike rotation on odd runs and end of over</li>
                <li>Wicket brings in next batter; non-striker stays</li>
                <li>Bowler cap: 4 overs max, no consecutive overs</li>
                <li>Chase ends immediately on target reached, all out, or 20 overs</li>
                <li>Bowler selection: uses real bowler if legal; otherwise picks by phase strength</li>
                <li>Batting order: real order; swapped players take the replaced player's slot</li>
              </ul>
            </div>

            <div className="space-y-3 pt-4">
              <h3 className="font-semibold text-primary text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge-warning px-2 py-1">4</span>
                Counterfactual Edits
              </h3>
              <p className="text-secondary">Four edit types are supported:</p>
              <ul className="list-disc list-inside space-y-1 pl-4 text-secondary">
                <li><strong>Change Ball:</strong> Replace a ball's outcome</li>
                <li><strong>Reprieve:</strong> Turn a wicket into a dot (batter survives)</li>
                <li><strong>Add Wicket:</strong> Force a dismissal on a ball</li>
                <li><strong>Swap Player:</strong> Replace a batter from a specific ball</li>
              </ul>
              <p className="text-secondary mt-2">
                Edits are applied by replaying the real deliveries up to the edit point as a fixed prefix,
                applying the edit, then simulating the remainder.
              </p>
            </div>

            <div className="space-y-3 pt-4">
              <h3 className="font-semibold text-primary text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge-warning px-2 py-1">5</span>
                Monte Carlo Simulation
              </h3>
              <ul className="list-disc list-inside space-y-1 pl-4 text-secondary">
                <li>Default <strong>N = 5,000</strong> simulations per scenario</li>
                <li>Runs in a <strong>Web Worker</strong> to keep UI responsive</li>
                <li><strong>Common Random Numbers</strong> (same seed) for baseline and counterfactual to reduce noise</li>
                <li>Reports: Win %, run/wicket/ball distributions, expected score, ~40 trajectories</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Calibration */}
        <section className="card-elevated mb-6 hover-lift animate-fade-in-up">
          <h2 className="text-subheading font-bold text-primary mb-4 flex items-center gap-2">
            <span className="badge-primary px-3 py-1">Calibration</span>
            Model Calibration
          </h2>
          <p className="text-secondary text-sm font-mono mb-4 leading-relaxed uppercase tracking-wider">
            We evaluate the model on held-out matches using only data available <strong>before each match's date</strong>
            (no hindsight). At several points in the chase (30, 60, 90, 108 legal balls), we predict win probability
            and compare with actual results.
          </p>

          {calibration ? (
            <div className="space-y-6">
              {/* Reliability Diagram */}
              <div className="animate-fade-in-up">
                <h3 className="font-semibold text-primary text-sm mb-3 uppercase tracking-wider">Reliability Diagram</h3>
                <p className="text-sm text-secondary mb-3 font-mono uppercase tracking-wider">
                  Points show predicted vs actual win frequency in 10 bins.
                  Perfect calibration = diagonal line. Error bars show ±5% uncertainty.
                </p>
                <div className="flex justify-center">
                  <canvas ref={canvasRef} width={400} height={300} className="card hover-lift chart-container"
                        style={{ borderColor: 'var(--color-border)', background: 'var(--color-bg)' }}
                        role="img" aria-labelledby="reliability-chart-title reliability-chart-desc" />
                  <div id="reliability-chart-title" className="sr-only">Reliability Diagram</div>
                  <div id="reliability-chart-desc" className="sr-only">
                    {calibration && calibration.reliability ? (
                      <>
                        Reliability diagram showing predicted vs actual win frequency in 10 bins.
                        Perfect calibration follows the diagonal line.
                        {calibration.reliability.map((bin: any, i: number) =>
                          ` Bin ${i + 1}: predicted ${(bin.predicted * 100).toFixed(0)}%, actual ${(bin.actual * 100).toFixed(0)}% (n=${bin.count}).`
                        ).join(' ')}
                        Brier score: {calibration.brierScore?.toFixed(4) || 'N/A'}.
                      </>
                    ) : (
                      'Loading calibration data...'
                    )}
                  </div>
                </div>
              </div>

              {/* Metrics */}
              <div className="stats-grid">
                <StatCard
                  label="Brier Score"
                  baseline="—"
                  counterfactual={calibration.brierScore?.toFixed(4) || '—'}
                  unit=""
                >
                  <div className="text-caption text-muted mt-1">Lower is better (0 = perfect)</div>
                </StatCard>
                <StatCard
                  label="Total Samples"
                  baseline="—"
                  counterfactual={calibration.totalSamples?.toLocaleString() || '—'}
                  unit=""
                >
                  <div className="text-caption text-muted mt-1">Across all evaluation points</div>
                </StatCard>
                <StatCard
                  label="Config"
                  baseline="—"
                  counterfactual={`K=${calibration.config?.shrinkageK || 60} | ${calibration.config?.pressureAdjustment ? 'Pressure: ON' : 'Pressure: OFF'}`}
                  unit=""
                />
              </div>
            </div>
          ) : (
            <p className="text-muted text-sm font-mono uppercase tracking-wider animate-fade-in-up">Loading calibration data...</p>
          )}
        </section>

        {/* No-Hindsight Rule */}
        <section className="card-elevated mb-6 hover-lift animate-fade-in-up border-l-4" style={{ borderColor: 'var(--color-info)' }}>
          <h2 className="text-subheading font-bold text-primary mb-4 flex items-center gap-2">
            <span className="badge-info px-3 py-1">Rule</span>
            No-Hindsight Rule
          </h2>
          <p className="text-secondary text-sm font-mono leading-relaxed uppercase tracking-wider">
            When replaying a match, the model <strong>only uses seasons strictly before that match's season</strong>
            for player rates. If a player has no prior data, they fall back to league rates with a
            <span className="badge-warning px-2 py-1">Limited Data</span> badge.
            This ensures the simulation reflects what was <em>knowable at the time</em>, not what we know now.
          </p>
        </section>

        {/* Limitations */}
        <section className="alert-warning mb-6 animate-fade-in-up">
          <h2 className="text-subheading font-bold text-warning mb-4 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span className="badge-warning px-3 py-1">Limitations</span>
          </h2>
          <ul className="list-disc list-inside space-y-2 text-secondary text-sm font-mono">
            <li><strong>No dropped-catch data:</strong> Cricsheet doesn't record missed chances. "The catch that was dropped" can only be modelled by editing that ball's outcome.</li>
            <li><strong>No fielding/captaincy model:</strong> Tactics, field placements, bowler changes, and pitch reading are not simulated.</li>
            <li><strong>Small samples regress to average:</strong> Players with &lt;60 balls in a phase are heavily shrunken toward league rates.</li>
            <li><strong>Simulation is a likelihood, not a prophecy:</strong> The result shows what <em>would likely</em> happen across thousands of runs, not what <em>would have</em> happened.</li>
            <li><strong>No dew/pitch/weather effects:</strong> These contextual factors are not in the data.</li>
          </ul>
        </section>

        {/* Data Credit */}
        <section className="card-elevated hover-lift animate-fade-in-up">
          <h2 className="text-subheading font-bold text-primary mb-4 flex items-center gap-2">
            <span className="badge-primary px-3 py-1">Data</span>
            Data Source
          </h2>
          <p className="text-secondary text-sm font-mono leading-relaxed">
            Ball-by-ball data sourced from
            <a href="https://cricsheet.org/" target="_blank" rel="noopener noreferrer" className="text-primary hover:text-primary/80 font-semibold underline">
              Cricsheet
            </a> under their open data licence. We use the IPL JSON archives.
          </p>
          <p className="text-secondary text-sm font-mono mt-2 leading-relaxed">
            <strong>Disclaimer:</strong> Simulations use historical data and are estimates, not predictions.
          </p>
        </section>
      </main>
    </div>
  );
}

interface StatCardProps {
  label: string
  baseline: string
  counterfactual: string
  unit: string
  children?: React.ReactNode
}

function StatCard({ label, counterfactual, unit, children }: StatCardProps) {
  return (
    <div className="stat-card p-4 hover-lift">
      <p className="stat-label">{label}</p>
      <p className="stat-value font-mono">{counterfactual} <span className="text-sm font-normal text-muted">{unit}</span></p>
      {children}
    </div>
  )
}