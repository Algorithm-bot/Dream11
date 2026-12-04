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

    // Background - retro dark
    ctx.fillStyle = '#0a0a0f';
    ctx.fillRect(0, 0, width, height);

    // Scanlines overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    for (let y = 0; y < height; y += 4) {
      ctx.fillRect(0, y, width, 2);
    }

    // Grid
    ctx.strokeStyle = '#003322';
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
    ctx.strokeStyle = '#00ffcc';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.moveTo(margin.left, height - margin.bottom);
    ctx.lineTo(width - margin.right, margin.top);
    ctx.stroke();
    ctx.setLineDash([]);

    // Axes
    ctx.strokeStyle = '#003322';
    ctx.lineWidth = 2;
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
        ctx.strokeStyle = '#00ffcc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const yLower = margin.top + (1 - (bin.actual + 0.05)) * innerHeight;
        const yUpper = margin.top + (1 - Math.max(0, bin.actual - 0.05)) * innerHeight;
        ctx.moveTo(x, yLower);
        ctx.lineTo(x, yUpper);
        ctx.stroke();

        // Point - pixel style
        ctx.fillStyle = '#00ffcc';
        ctx.fillRect(x - 4, y - 4, 8, 8);

        // Sample size indicator
        ctx.fillStyle = '#666666';
        ctx.font = '8px "VT323", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`N=${bin.count}`, x, y - 10);
      });
    }

    // Labels
    ctx.fillStyle = '#888888';
    ctx.font = '10px "VT323", monospace';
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
    ctx.font = '12px "Press Start 2P", cursive';
    ctx.fillStyle = '#00ffcc';
    ctx.fillText('PREDICTED WIN PROBABILITY', width / 2, height - 10);
    ctx.save();
    ctx.translate(15, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('ACTUAL WIN FREQUENCY', 0, 0);
    ctx.restore();
  }, [calibration]);

  return (
    <div className="min-h-screen relative">
      {/* Cricket background decorations */}
      <div className="cricket-bg" aria-hidden="true" />
      <div className="cricket-bat-bg" aria-hidden="true" />

      <Header onHomeClick={onBack} />

      <main className="container mx-auto px-4 py-6 max-w-4xl relative z-10">
        <div className="mb-8 animate-fade-in-down">
          <button onClick={onBack} className="btn-secondary text-xs mb-4" style={{ minWidth: 'auto', padding: '8px 16px' }}>
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            [BACK]
          </button>
          <h1 className="arcade-title mb-2">HOW IT WORKS</h1>
          <p className="text-gray-300 text-sm uppercase tracking-wider">THE METHODOLOGY BEHIND THE WHAT-IF MACHINE, MODEL CALIBRATION, AND LIMITATIONS.</p>
        </div>

        {/* Model Overview */}
        <section className="card mb-6 animate-fade-in-up" style={{ borderColor: '#003322' }}>
          <h2 className="arcade-title text-sm mb-4 flex items-center gap-2">
            <span className="badge badge-cyan px-3 py-1">MODEL</span>
            SIMULATION MODEL
          </h2>
          <div className="space-y-4 text-gray-300 text-sm font-mono leading-relaxed">
            <p className="uppercase tracking-wider">
              THE WHAT-IF MACHINE USES A <strong>BALL-LEVEL MONTE CARLO SIMULATION</strong> TO ESTIMATE HOW CHANGING ONE MOMENT
              IN AN IPL CHASE AFFECTS THE FINAL OUTCOME. HERE'S HOW IT WORKS:
            </p>

            <div className="space-y-3 pt-4" style={{ borderColor: '#003322' }}>
              <h3 className="font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge badge-amber px-2 py-1">1</span>
                OUTCOME MODEL (ODDS-RATIO METHOD)
              </h3>
              <p className="text-gray-400">
                FOR EACH DELIVERY, WE COMPUTE THE PROBABILITY OF EACH OUTCOME (DOT, 1, 2, 3, 4, 6, WICKET, WIDE, NO-BALL)
                USING THE ODDS-RATIO FORMULA:
              </p>
              <pre className="p-3 rounded border-3 text-[10px] overflow-x-auto font-mono animate-fade-in-up"
                   style={{ background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)', borderColor: '#003322', color: '#00ffcc' }}>
{`P(OUTCOME) ∝ B(OUTCOME|BATTER,PHASE) × W(OUTCOME|BOWLER,PHASE) / L(OUTCOME|PHASE,WICKETS)`}
              </pre>
              <p className="text-gray-400">
                WHERE <strong>B</strong> IS THE BATTER'S RATE, <strong>W</strong> IS THE BOWLER'S RATE, AND <strong>L</strong> IS THE
                LEAGUE RATE FOR THAT PHASE AND WICKETS-IN-HAND BUCKET. ALL RATES ARE <strong>SHRUNKEN TOWARD THE LEAGUE AVERAGE</strong>
                USING <code>K = 60</code> BALLS: <code>RATE = (COUNT + K×LEAGUE) / (N + K)</code>.
              </p>
            </div>

            <div className="space-y-3 pt-4" style={{ borderColor: '#003322' }}>
              <h3 className="font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge badge-amber px-2 py-1">2</span>
                CHASE PRESSURE ADJUSTMENT
              </h3>
              <p className="text-gray-400">
                BATTING OUTCOME RATES SHIFT WITH THE <strong>REQUIRED RUN RATE (RRR)</strong> RELATIVE TO THE CURRENT RUN RATE.
                WE FIT BUCKETED MULTIPLIERS ON BOUNDARY/DOT/WICKET PROBABILITIES BY RRR BUCKET AND PHASE.
                THIS IS VALIDATED VIA CALIBRATION — IF IT DOESN'T IMPROVE THE BRIER SCORE, IT'S DISABLED.
              </p>
            </div>

            <div className="space-y-3 pt-4" style={{ borderColor: '#003322' }}>
              <h3 className="font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge badge-amber px-2 py-1">3</span>
                MATCH MECHANICS
              </h3>
              <ul className="list-disc list-inside space-y-1 pl-4 text-gray-400">
                <li>LEGAL-BALL COUNTING: WIDES/NO-BALLS ADD RUNS, DON'T ADVANCE THE BALL COUNT</li>
                <li>STRIKE ROTATION ON ODD RUNS AND END OF OVER</li>
                <li>WICKET BRINGS IN NEXT BATTER; NON-STRIKER STAYS</li>
                <li>BOWLER CAP: 4 OVERS MAX, NO CONSECUTIVE OVERS</li>
                <li>CHASE ENDS IMMEDIATELY ON TARGET REACHED, ALL OUT, OR 20 OVERS</li>
                <li>BOWLER SELECTION: USES REAL BOWLER IF LEGAL; OTHERWISE PICKS BY PHASE STRENGTH</li>
                <li>BATTING ORDER: REAL ORDER; SWAPPED PLAYERS TAKE THE REPLACED PLAYER'S SLOT</li>
              </ul>
            </div>

            <div className="space-y-3 pt-4" style={{ borderColor: '#003322' }}>
              <h3 className="font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge badge-amber px-2 py-1">4</span>
                COUNTERFACTUAL EDITS
              </h3>
              <p className="text-gray-400">FOUR EDIT TYPES ARE SUPPORTED:</p>
              <ul className="list-disc list-inside space-y-1 pl-4 text-gray-400">
                <li><strong>CHANGE BALL:</strong> REPLACE A BALL'S OUTCOME</li>
                <li><strong>REPRIEVE:</strong> TURN A WICKET INTO A DOT (BATTER SURVIVES)</li>
                <li><strong>ADD WICKET:</strong> FORCE A DISMISSAL ON A BALL</li>
                <li><strong>SWAP PLAYER:</strong> REPLACE A BATTER FROM A SPECIFIC BALL</li>
              </ul>
              <p className="text-gray-400 mt-2">
                EDITS ARE APPLIED BY REPLAYING THE REAL DELIVERIES UP TO THE EDIT POINT AS A FIXED PREFIX,
                APPLYING THE EDIT, THEN SIMULATING THE REMAINDER.
              </p>
            </div>

            <div className="space-y-3 pt-4" style={{ borderColor: '#003322' }}>
              <h3 className="font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="badge badge-amber px-2 py-1">5</span>
                MONTE CARLO SIMULATION
              </h3>
              <ul className="list-disc list-inside space-y-1 pl-4 text-gray-400">
                <li>DEFAULT <strong>N = 5,000</strong> SIMULATIONS PER SCENARIO</li>
                <li>RUNS IN A <strong>WEB WORKER</strong> TO KEEP UI RESPONSIVE</li>
                <li><strong>COMMON RANDOM NUMBERS</strong> (SAME SEED) FOR BASELINE AND COUNTERFACTUAL TO REDUCE NOISE</li>
                <li>REPORTS: WIN %, RUN/WICKET/BALL DISTRIBUTIONS, EXPECTED SCORE, ~40 TRAJECTORIES</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Calibration */}
        <section className="card mb-6 animate-fade-in-up" style={{ borderColor: '#003322' }}>
          <h2 className="arcade-title text-sm mb-4 flex items-center gap-2">
            <span className="badge badge-cyan px-3 py-1">CALIBRATION</span>
            MODEL CALIBRATION
          </h2>
          <p className="text-gray-300 text-sm font-mono mb-4 leading-relaxed uppercase tracking-wider">
            WE EVALUATE THE MODEL ON HELD-OUT MATCHES USING ONLY DATA AVAILABLE <strong>BEFORE EACH MATCH'S DATE</strong>
            (NO HINDSIGHT). AT SEVERAL POINTS IN THE CHASE (30, 60, 90, 108 LEGAL BALLS), WE PREDICT WIN PROBABILITY
            AND COMPARE WITH ACTUAL RESULTS.
          </p>

          {calibration ? (
            <div className="space-y-6">
              {/* Reliability Diagram */}
              <div className="animate-fade-in-up">
                <h3 className="font-bold text-white text-sm mb-3 uppercase tracking-wider">RELIABILITY DIAGRAM</h3>
                <p className="text-sm text-gray-400 mb-3 font-mono uppercase tracking-wider">
                  POINTS SHOW PREDICTED VS ACTUAL WIN FREQUENCY IN 10 BINS.
                  PERFECT CALIBRATION = DIAGONAL LINE. ERROR BARS SHOW ±5% UNCERTAINTY.
                </p>
                <div className="flex justify-center">
                  <canvas ref={canvasRef} width={400} height={300} className="border-3 hover-lift"
                        style={{ borderColor: '#003322', background: '#0a0a0f' }}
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="card p-4 animate-fade-in-up hover-lift" style={{ borderColor: '#003322', background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)' }}>
                  <p className="text-[10px] text-gray-400 mb-1 font-bold uppercase tracking-wider">BRIER SCORE</p>
                  <p className="arcade-title text-xl text-neon-cyan">{calibration.brierScore?.toFixed(4) || '—'}</p>
                  <p className="text-[9px] text-gray-500 mt-1 uppercase tracking-wider">LOWER IS BETTER (0 = PERFECT)</p>
                </div>
                <div className="card p-4 animate-fade-in-up hover-lift" style={{ borderColor: '#003322', background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)' }}>
                  <p className="text-[10px] text-gray-400 mb-1 font-bold uppercase tracking-wider">TOTAL SAMPLES</p>
                  <p className="arcade-title text-xl text-neon-green">{calibration.totalSamples?.toLocaleString() || '—'}</p>
                  <p className="text-[9px] text-gray-500 mt-1 uppercase tracking-wider">ACROSS ALL EVALUATION POINTS</p>
                </div>
                <div className="card p-4 animate-fade-in-up hover-lift" style={{ borderColor: '#003322', background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)' }}>
                  <p className="text-[10px] text-gray-400 mb-1 font-bold uppercase tracking-wider">CONFIG</p>
                  <p className="text-sm font-mono text-neon-yellow">
                    K={calibration.config?.shrinkageK || 60}{' '}
                    {calibration.config?.pressureAdjustment ? '| PRESSURE: ON' : '| PRESSURE: OFF'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-gray-500 text-sm font-mono uppercase tracking-wider animate-pixel-pulse">LOADING CALIBRATION DATA...</p>
          )}
        </section>

        {/* No-Hindsight Rule */}
        <section className="card mb-6 animate-fade-in-up" style={{ borderColor: '#003322' }}>
          <h2 className="arcade-title text-sm mb-4 flex items-center gap-2">
            <span className="badge badge-cyan px-3 py-1">RULE</span>
            NO-HINDSIGHT RULE
          </h2>
          <p className="text-gray-300 text-sm font-mono leading-relaxed uppercase tracking-wider">
            WHEN REPLAYING A MATCH, THE MODEL <strong>ONLY USES SEASONS STRICTLY BEFORE THAT MATCH'S SEASON</strong>
            FOR PLAYER RATES. IF A PLAYER HAS NO PRIOR DATA, THEY FALL BACK TO LEAGUE RATES WITH A
            <span className="badge badge-amber px-2 py-1">LIMITED DATA</span> BADGE.
            THIS ENSURES THE SIMULATION REFLECTS WHAT WAS <em>KNOWABLE AT THE TIME</em>, NOT WHAT WE KNOW NOW.
          </p>
        </section>

        {/* Limitations */}
        <section className="card mb-6 animate-fade-in-up" style={{ borderColor: '#cc0044', background: 'linear-gradient(135deg, #2d0000 0%, #3d0000 100%)' }}>
          <h2 className="arcade-title text-sm mb-4 flex items-center gap-2">
            <svg className="w-5 h-5 text-neon-magenta" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span className="badge badge-red px-3 py-1">WARNING</span>
            LIMITATIONS
          </h2>
          <ul className="list-disc list-inside space-y-2 text-red-300 text-sm font-mono uppercase tracking-wider">
            <li><strong>NO DROPPED-CATCH DATA:</strong> CRICSHEET DOESN'T RECORD MISSED CHANCES. "THE CATCH THAT WAS DROPPED" CAN ONLY BE MODELLED BY EDITING THAT BALL'S OUTCOME.</li>
            <li><strong>NO FIELDING/CAPTAINCY MODEL:</strong> TACTICS, FIELD PLACEMENTS, BOWLER CHANGES, AND PITCH READING ARE NOT SIMULATED.</li>
            <li><strong>SMALL SAMPLES REGRESS TO AVERAGE:</strong> PLAYERS WITH &LT;60 BALLS IN A PHASE ARE HEAVILY SHRUNKEN TOWARD LEAGUE RATES.</li>
            <li><strong>SIMULATION IS A LIKELIHOOD, NOT A PROPHECY:</strong> THE RESULT SHOWS WHAT <em>WOULD LIKELY</em> HAPPEN ACROSS THOUSANDS OF RUNS, NOT WHAT <em>WOULD HAVE</em> HAPPENED.</li>
            <li><strong>NO DEW/PITCH/WEATHER EFFECTS:</strong> THESE CONTEXTUAL FACTORS ARE NOT IN THE DATA.</li>
          </ul>
        </section>

        {/* Data Credit */}
        <section className="card animate-fade-in-up" style={{ borderColor: '#003322' }}>
          <h2 className="arcade-title text-sm mb-4 flex items-center gap-2">
            <span className="badge badge-cyan px-3 py-1">DATA</span>
            DATA SOURCE
          </h2>
          <p className="text-gray-300 text-sm font-mono leading-relaxed uppercase tracking-wider">
            BALL-BY-BALL DATA SOURCED FROM
            <a href="https://cricsheet.org/" target="_blank" rel="noopener noreferrer" className="text-neon-cyan hover:text-neon-yellow font-bold underline">
              CRICSHEET
            </a> UNDER THEIR OPEN DATA LICENCE. WE USE THE IPL JSON ARCHIVES.
          </p>
          <p className="text-gray-300 text-sm font-mono mt-2 leading-relaxed uppercase tracking-wider">
            <strong>DISCLAIMER:</strong> SIMULATIONS USE HISTORICAL DATA AND ARE ESTIMATES, NOT PREDICTIONS.
          </p>
        </section>
      </main>
    </div>
  );
}