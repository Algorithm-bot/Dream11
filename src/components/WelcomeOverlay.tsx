import { useState, useEffect } from 'react';

interface WelcomeOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onDontShowAgain: () => void;
}

export function WelcomeOverlay({ isOpen, onClose, onDontShowAgain }: WelcomeOverlayProps) {
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: 'Welcome to the What-If Machine',
      content: (
        <div className="space-y-4">
          <p className="text-secondary">Ever wondered <span className="text-warning font-bold">"What if that catch had been taken?"</span> or <span className="text-warning font-bold">"What if that six was just a single?"</span></p>
          <p className="text-secondary">This tool lets you rewrite key moments in real IPL matches and see how the outcome changes - using a simulation engine that runs 5,000 virtual matches per scenario.</p>
        </div>
      ),
    },
    {
      title: 'How It Works',
      content: (
        <div className="space-y-3">
          <div className="card card-interactive p-4" style={{ borderLeft: '4px solid var(--color-primary)' }}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-[4px] flex items-center justify-center font-bold text-lg" style={{ color: 'var(--color-primary)', background: 'var(--color-primary-light)' }}>1</div>
              <div>
                <p className="font-semibold text-primary text-sm">Select a Match</p>
                <p className="text-muted text-xs mt-1">Pick any IPL match from the list</p>
              </div>
            </div>
          </div>
          <div className="card card-interactive p-4" style={{ borderLeft: '4px solid var(--color-info)' }}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-[4px] flex items-center justify-center font-bold text-lg" style={{ color: 'var(--color-info)', background: 'var(--color-info-light)' }}>2</div>
              <div>
                <p className="font-semibold text-info text-sm">Click a Ball in the Timeline</p>
                <p className="text-muted text-xs mt-1">Each circle = one delivery. <span className="font-mono text-success">4/6</span> = boundaries, <span className="font-mono text-error">W</span> = wicket, <span className="font-mono text-primary">1-3</span> = runs, <span className="font-mono text-muted">•</span> = dot ball</p>
              </div>
            </div>
          </div>
          <div className="card card-interactive p-4" style={{ borderLeft: '4px solid var(--color-warning)' }}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-[4px] flex items-center justify-center font-bold text-lg" style={{ color: 'var(--color-warning)', background: 'var(--color-warning-light)' }}>3</div>
              <div>
                <p className="font-semibold text-warning text-sm">Choose Your Edit</p>
                <p className="text-muted text-xs mt-1">Change outcome, save a batter, add a wicket, or swap a player</p>
              </div>
            </div>
          </div>
          <div className="card card-interactive p-4" style={{ borderLeft: '4px solid var(--color-success)' }}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-[4px] flex items-center justify-center font-bold text-lg" style={{ color: 'var(--color-success)', background: 'var(--color-success-light)' }}>4</div>
              <div>
                <p className="font-semibold text-success text-sm">Run Simulation</p>
                <p className="text-muted text-xs mt-1">Engine simulates 5,000 alternate timelines using real player data</p>
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'New to Cricket? No Problem',
      content: (
        <div className="space-y-4">
          <p className="text-secondary">We've built-in explanations for all cricket terms. Click any term to learn what it means.</p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-primary)' }}>
              <p className="font-semibold text-primary mb-1">Over</p>
              <p className="text-muted">6 balls bowled by one bowler</p>
            </div>
            <div className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-error)' }}>
              <p className="font-semibold text-error mb-1">Wicket</p>
              <p className="text-muted">Batter gets out (10 per team)</p>
            </div>
            <div className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-warning)' }}>
              <p className="font-semibold text-warning mb-1">Boundary</p>
              <p className="text-muted">4 runs (bounces) or 6 runs (on the full)</p>
            </div>
            <div className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-success)' }}>
              <p className="font-semibold text-success mb-1">Chase</p>
              <p className="text-muted">Batting second to reach a target</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Understanding the Results',
      content: (
        <div className="space-y-4">
          <p className="text-secondary">After simulation, you'll see:</p>
          <ul className="space-y-3 text-sm">
            <li className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-success)' }}>
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-[4px] flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ color: 'var(--color-success)', background: 'var(--color-success-light)' }}>OK</span>
                <div>
                  <strong className="text-primary">Baseline:</strong> Original win probability (what actually happened)
                </div>
              </div>
            </li>
            <li className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-primary)' }}>
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-[4px] flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ color: 'var(--color-primary)', background: 'var(--color-primary-light)' }}>🔄</span>
                <div>
                  <strong className="text-primary">Counterfactual:</strong> New win probability with your edit
                </div>
              </div>
            </li>
            <li className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-warning)' }}>
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-[4px] flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ color: 'var(--color-warning)', background: 'var(--color-warning-light)' }}>±</span>
                <div>
                  <strong className="text-warning">Swing:</strong> How much the probability changed
                </div>
              </div>
            </li>
            <li className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-text-muted)' }}>
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-[4px] flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ color: 'var(--color-muted)', background: 'var(--color-bg-hover)' }}>📊</span>
                <div>
                  <strong className="text-muted">Distributions:</strong> Charts showing range of possible outcomes
                </div>
              </div>
            </li>
            <li className="card card-interactive p-3" style={{ borderLeft: '4px solid var(--color-error)' }}>
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-[4px] flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ color: 'var(--color-error)', background: 'var(--color-error-light)' }}>📖</span>
                <div>
                  <strong className="text-error">Narrative:</strong> AI-generated story of the alternate timeline
                </div>
              </div>
            </li>
          </ul>
        </div>
      ),
    },
  ];

  if (!isOpen) return null;

  const currentStep = steps[step];
  const isLastStep = step === steps.length - 1;

  return (
    <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }} role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="welcome-sheet max-w-2xl w-full max-h-[90vh] overflow-hidden animate-fade-in-up relative">
        {/* Progress indicators */}
        <div className="flex justify-center gap-2 px-6 py-4">
          {steps.map((_, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              className={`w-3 h-3 rounded-full transition-all duration-100 ${
                i === step
                  ? 'bg-primary'
                  : 'bg-muted hover:bg-muted/50'
              }`}
              aria-label={`Step ${i + 1}`}
              aria-current={i === step ? 'step' : undefined}
            />
          ))}
        </div>

        <div className="px-6 pb-6">
          <h2 id="welcome-title" className="text-heading text-center mb-6">{currentStep.title}</h2>
          <div className="text-secondary leading-relaxed text-sm">
            {currentStep.content}
          </div>
        </div>

        <div className="border-t border-[var(--color-border)] px-6 py-4 flex items-center justify-between">
          <label className="flex items-center gap-2 text-caption text-muted cursor-pointer">
            <input
              type="checkbox"
              onChange={(e) => e.target.checked && onDontShowAgain()}
              className="w-4 h-4 accent-primary border-[var(--color-border)] bg-[var(--color-bg-card)]"
            />
            Don't show again
          </label>

          <div className="flex gap-3">
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="btn-secondary"
              >
                Back
              </button>
            )}
            <button
              onClick={isLastStep ? onClose : () => setStep(step + 1)}
              className="btn-primary"
            >
              {isLastStep ? 'Get Started' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Hook for managing welcome overlay state
 */
export function useWelcomeOverlay() {
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    const dismissed = localStorage.getItem('whatif-welcome-dismissed');
    if (!dismissed) {
      setTimeout(() => setShowWelcome(true), 1000);
    }
  }, []);

  const dismiss = () => {
    setShowWelcome(false);
  };

  const dismissForever = () => {
    localStorage.setItem('whatif-welcome-dismissed', 'true');
    setShowWelcome(false);
  };

  return { showWelcome, dismiss, dismissForever };
}