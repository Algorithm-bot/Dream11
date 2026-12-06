import { useState } from 'react';
import { MatchSummary } from '../types';
import { MatchPicker } from '../components/MatchPicker';
import { GridQuestionLogo } from '../components/GridQuestionLogo';
import { HowItWorksOverlay } from '../components/HowItWorksOverlay';

interface HomeProps {
  onMatchSelect: (match: MatchSummary) => void;
  onWhatIfSubmit?: (text: string) => void;
}

export function Home({ onMatchSelect }: HomeProps) {
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div className="min-h-screen">
      <main className="container-main pt-4 pb-12 relative z-10">
        {/* How It Works Summary */}
        <section className="pt-2 pb-10 animate-fade-in-down">
          <div className="text-center max-w-3xl mx-auto mb-8">
            <span className="section-eyebrow">+ IPL Counterfactual Simulator +</span>

            <h1 className="text-hero font-bold text-primary mt-2 mb-3 flex items-center justify-center gap-3 sm:gap-4">
              <span>What-If Machine</span>
              <GridQuestionLogo size={52} className="shrink-0" />
            </h1>

            <p className="text-body-lg text-secondary leading-relaxed">
              Rewind historical IPL second-innings chases, alter any delivery or
              lineup decision, and run a 10,000-iteration Monte Carlo simulation
              (5,000 baseline vs. 5,000 edited) to measure how that single change
              shifts win probability.
            </p>
          </div>

          {/* 3-Step Engine Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto">
            <div className="card-elevated p-5">
              <div className="flex items-center gap-2 mb-2">
                <span className="badge badge-primary font-mono text-xs px-2 py-0.5">
                  01
                </span>
                <h2 className="font-mono font-bold text-sm uppercase tracking-wider text-primary">
                  Pick a Chase
                </h2>
              </div>
              <p className="text-body text-secondary text-sm leading-relaxed">
                Choose any IPL second-innings chase from the Cricsheet archive
                below and inspect its ball-by-ball timeline.
              </p>
            </div>

            <div className="card-elevated p-5">
              <div className="flex items-center gap-2 mb-2">
                <span className="badge badge-primary font-mono text-xs px-2 py-0.5">
                  02
                </span>
                <h2 className="font-mono font-bold text-sm uppercase tracking-wider text-primary">
                  Rewrite History
                </h2>
              </div>
              <p className="text-body text-secondary text-sm leading-relaxed">
                Click any ball to change its outcome, reprieve a dismissed
                batter, force a wicket, or swap players—and stack multiple edits
                together.
              </p>
            </div>

            <div className="card-elevated p-5">
              <div className="flex items-center gap-2 mb-2">
                <span className="badge badge-primary font-mono text-xs px-2 py-0.5">
                  03
                </span>
                <h2 className="font-mono font-bold text-sm uppercase tracking-wider text-primary">
                  Simulate 5,000×
                </h2>
              </div>
              <p className="text-body text-secondary text-sm leading-relaxed">
                An odds-ratio matchup model using prior-season player stats and
                paired random seeds simulates both timelines to isolate the true
                win-probability swing.
              </p>
            </div>
          </div>

          {/* Trigger Button Below the 3 Cards */}
          <div className="text-center mt-6">
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="btn-secondary font-mono text-xs sm:text-sm px-4 py-2 inline-flex items-center gap-2 cursor-pointer"
            >
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded-sm font-bold text-xs"
                style={{
                  backgroundColor: 'var(--color-primary, #DF633A)',
                  color: '#1F1E1C',
                  border: '1.5px solid #1F1E1C',
                }}
              >
                ?
              </span>
              <span>Still confused? See full breakdown of how it works</span>
            </button>
          </div>
        </section>

        {/* Match Picker */}
        <section className="section animate-fade-in-up">
          <MatchPicker onSelect={onMatchSelect} />
        </section>

        {/* Footer */}
        <footer className="mt-16 pt-8 text-center text-body text-muted animate-fade-in-up border-t border-[var(--color-border)]">
          <p className="mb-1">
            Data sourced from{' '}
            <a
              href="https://cricsheet.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:text-primary-hover underline"
            >
              Cricsheet
            </a>{' '}
            under their open data licence.
          </p>

          <p>
            Simulations use historical data and are estimates, not predictions.
          </p>
        </footer>
      </main>

      {/* Detailed Explanation Modal */}
      <HowItWorksOverlay isOpen={showGuide} onClose={() => setShowGuide(false)} />
    </div>
  );
}