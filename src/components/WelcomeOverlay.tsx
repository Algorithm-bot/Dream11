import { useState, useEffect } from 'react';
import { HelpIcon } from './GlossaryTooltip';

interface WelcomeOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onDontShowAgain: () => void;
}

export function WelcomeOverlay({ isOpen, onClose, onDontShowAgain }: WelcomeOverlayProps) {
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: 'WELCOME TO THE WHAT-IF MACHINE',
      content: (
        <div className="space-y-4">
          <p className="text-gray-300">EVER WONDERED <span className="text-neon-yellow font-bold">"WHAT IF THAT CATCH HAD BEEN TAKEN?"</span> OR <span className="text-neon-yellow font-bold">"WHAT IF THAT SIX WAS JUST A SINGLE?"</span></p>
          <p className="text-gray-300">THIS TOOL LETS YOU REWRITE KEY MOMENTS IN REAL IPL MATCHES AND SEE HOW THE OUTCOME CHANGES - USING A SIMULATION ENGINE THAT RUNS 5,000 VIRTUAL MATCHES PER SCENARIO.</p>
        </div>
      ),
    },
    {
      title: 'HOW IT WORKS',
      content: (
        <div className="space-y-3">
          <div className="p-4 rounded-lg hover-lift border-2 border-neon-cyan/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded border-3 border-neon-cyan text-neon-cyan flex items-center justify-center font-bold text-lg" style={{ background: '#0a0a0f' }}>1</div>
              <div>
                <p className="font-bold text-neon-cyan text-sm">SELECT A MATCH</p>
                <p className="text-gray-400 text-xs mt-1">PICK ANY IPL MATCH FROM THE LIST</p>
              </div>
            </div>
          </div>
          <div className="p-4 rounded-lg hover-lift border-2 border-neon-magenta/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded border-3 border-neon-magenta text-neon-magenta flex items-center justify-center font-bold text-lg" style={{ background: '#0a0a0f' }}>2</div>
              <div>
                <p className="font-bold text-neon-magenta text-sm">CLICK A BALL IN THE TIMELINE</p>
                <p className="text-gray-400 text-xs mt-1">EACH CIRCLE = ONE DELIVERY. <span className="text-neon-green font-mono">4/6</span> = BOUNDARIES, <span className="text-neon-magenta font-mono">W</span> = WICKET, <span className="text-neon-cyan font-mono">1-3</span> = RUNS, <span className="text-gray-500 font-mono">DOT</span> = DOT BALL</p>
              </div>
            </div>
          </div>
          <div className="p-4 rounded-lg hover-lift border-2 border-neon-yellow/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded border-3 border-neon-yellow flex items-center justify-center font-bold text-lg" style={{ background: '#0a0a0f', color: '#ffcc00' }}>3</div>
              <div>
                <p className="font-bold text-neon-yellow text-sm">CHOOSE YOUR EDIT</p>
                <p className="text-gray-400 text-xs mt-1">CHANGE OUTCOME, SAVE A BATTER, ADD A WICKET, OR SWAP A PLAYER</p>
              </div>
            </div>
          </div>
          <div className="p-4 rounded-lg hover-lift border-2 border-neon-green/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded border-3 border-neon-green text-neon-green flex items-center justify-center font-bold text-lg" style={{ background: '#0a0a0f' }}>4</div>
              <div>
                <p className="font-bold text-neon-green text-sm">RUN SIMULATION</p>
                <p className="text-gray-400 text-xs mt-1">ENGINE SIMULATES 5,000 ALTERNATE TIMELINES USING REAL PLAYER DATA</p>
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'NEW TO CRICKET? NO PROBLEM',
      content: (
        <div className="space-y-4">
          <p className="text-gray-300">WE'VE BUILT-IN EXPLANATIONS FOR ALL CRICKET TERMS. LOOK FOR THE <HelpIcon term="over" /> BADGES - CLICK ANY TO LEARN WHAT IT MEANS.</p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg hover-lift border-2 border-neon-cyan/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <p className="font-bold text-neon-cyan mb-1">OVER</p>
              <p className="text-gray-400">6 BALLS BOWLED BY ONE BOWLER</p>
            </div>
            <div className="p-3 rounded-lg hover-lift border-2 border-neon-magenta/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <p className="font-bold text-neon-magenta mb-1">WICKET</p>
              <p className="text-gray-400">BATTER GETS OUT (10 PER TEAM)</p>
            </div>
            <div className="p-3 rounded-lg hover-lift border-2 border-neon-yellow/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <p className="font-bold text-neon-yellow mb-1" style={{ color: '#331100' }}>BOUNDARY</p>
              <p className="text-gray-400">4 RUNS (BOUNCES) OR 6 RUNS (ON THE FULL)</p>
            </div>
            <div className="p-3 rounded-lg hover-lift border-2 border-neon-green/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <p className="font-bold text-neon-green mb-1">CHASE</p>
              <p className="text-gray-400">BATTING SECOND TO REACH A TARGET</p>
            </div>
          </div>
          <p className="text-xs text-gray-500">EVERY CRICKET TERM IN THE APP HAS A <HelpIcon term="dotBall" /> TOOLTIP - JUST CLICK THE <span className="text-neon-cyan font-bold">INFO</span> BADGE!</p>
        </div>
      ),
    },
    {
      title: 'UNDERSTANDING THE RESULTS',
      content: (
        <div className="space-y-4">
          <p className="text-gray-300">AFTER SIMULATION, YOU'LL SEE:</p>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-3 p-3 rounded-lg border-2 border-neon-cyan/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <span className="w-8 h-8 rounded border-2 border-neon-green text-neon-green flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ background: '#0a0a0f' }}>OK</span>
              <div>
                <strong className="text-neon-cyan">BASELINE:</strong> ORIGINAL WIN PROBABILITY (WHAT ACTUALLY HAPPENED)
                <HelpIcon term="chase" label="What is baseline probability?" />
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-lg border-2 border-neon-magenta/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <span className="w-8 h-8 rounded border-2 border-neon-cyan text-neon-cyan flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ background: '#0a0a0f' }}>🔄</span>
              <div>
                <strong className="text-neon-magenta">COUNTERFACTUAL:</strong> NEW WIN PROBABILITY WITH YOUR EDIT
                <HelpIcon term="chase" label="What is counterfactual probability?" />
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-lg border-2 border-neon-yellow/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <span className="w-8 h-8 rounded border-2 border-neon-yellow flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ background: '#0a0a0f', color: '#ffcc00' }}>±</span>
              <div>
                <strong className="text-neon-yellow" style={{ color: '#331100' }}>SWING:</strong> HOW MUCH THE PROBABILITY CHANGED
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-lg border-2 border-gray-600/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <span className="w-8 h-8 rounded border-2 border-gray-500 text-gray-400 flex items-center justify-center font-bold text-xs flex-shrink=0" style={{ background: '#0a0a0f' }}>📊</span>
              <div>
                <strong className="text-gray-400">DISTRIBUTIONS:</strong> CHARTS SHOWING RANGE OF POSSIBLE OUTCOMES
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-lg border-2 border-neon-magenta/30" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)' }}>
              <span className="w-8 h-8 rounded border-2 border-neon-magenta text-neon-magenta flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ background: '#0a0a0f' }}>📖</span>
              <div>
                <strong className="text-neon-magenta">NARRATIVE:</strong> AI-GENERATED STORY OF THE ALTERNATE TIMELINE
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 crt-effect" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="card rounded-none max-w-2xl w-full max-h-[90vh] overflow-hidden animate-fade-in-up relative"
           style={{
             background: 'linear-gradient(135deg, #0a0a0f 0%, #0d0d1a 50%, #0a0a0f 100%)',
             borderColor: '#00ffcc'
           }}>
        {/* CRT Scanlines on overlay */}
        <div className="absolute inset-0 pointer-events-none" style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 1px, rgba(0,0,0,0.15) 1px, rgba(0,0,0,0.15) 2px)',
          zIndex: 10,
          opacity: 0.4
        }} />

        {/* Progress indicators */}
        <div className="flex justify-center gap-2 px-6 py-4 relative z-20">
          {steps.map((_, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              className={`w-3 h-3 rounded transition-all duration-100 ${
                i === step
                  ? 'bg-neon-cyan shadow-[0_0_10px_#00ffcc]'
                  : 'bg-gray-700 hover:bg-gray-600'
              }`}
              aria-label={`Step ${i + 1}`}
              aria-current={i === step ? 'step' : undefined}
            />
          ))}
        </div>

        <div className="px-6 pb-6 relative z-20">
          <h2 id="welcome-title" className="arcade-title text-center mb-6">{currentStep.title}</h2>
          <div className="text-gray-300 leading-relaxed text-sm">
            {currentStep.content}
          </div>
        </div>

        <div className="border-t border-neon-cyan/30 px-6 py-4 flex items-center justify-between relative z-20">
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              onChange={(e) => e.target.checked && onDontShowAgain()}
              className="w-4 h-4 accent-neon-cyan border-neon-cyan bg-[#0a0a0f]"
            />
            DON'T SHOW AGAIN
          </label>

          <div className="flex gap-3">
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="btn-secondary"
              >
                [BACK]
              </button>
            )}
            <button
              onClick={isLastStep ? onClose : () => setStep(step + 1)}
              className="btn-primary"
            >
              {isLastStep ? '[START MISSION]' : '[NEXT]'}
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