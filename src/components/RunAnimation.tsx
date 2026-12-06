import { useEffect, useRef, useState } from 'react';

interface RunAnimationProps {
  trajectories: number[][];
  target: number;
  phase: 'baseline' | 'counterfactual' | 'done';
  baselineWinProb?: number;
  counterfactualWinProb?: number;
  isComplete: boolean;
  onGifComplete?: () => void;
}

/**
 * Reads the binary Graphic Control Extension blocks of a GIF
 * to compute the exact millisecond duration of one full loop.
 */
async function getGifDurationMs(url: string): Promise<number> {
  try {
    const res = await fetch(url);
    const buffer = await res.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    if (bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) {
      return 3500;
    }

    let totalCentiseconds = 0;
    for (let i = 0; i < bytes.length - 8; i++) {
      if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04) {
        const delay = bytes[i + 4] | (bytes[i + 5] << 8);
        totalCentiseconds += delay <= 1 ? 10 : delay;
      }
    }

    return totalCentiseconds > 0 ? totalCentiseconds * 10 : 3500;
  } catch {
    return 3500;
  }
}

export function RunAnimation({
  phase,
  isComplete,
  onGifComplete,
}: RunAnimationProps) {
  const [progress, setProgress] = useState(0);
  const [gifSrc, setGifSrc] = useState('/assets/doctor.gif');
  const onGifCompleteRef = useRef(onGifComplete);
  onGifCompleteRef.current = onGifComplete;

  // Start GIF from frame 1 and notify parent once one full playthrough completes
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    setGifSrc(`/assets/doctor.gif?run=${Date.now()}`);

    getGifDurationMs('/assets/doctor.gif').then((durationMs) => {
      if (cancelled) return;
      timer = setTimeout(() => {
        if (!cancelled) {
          onGifCompleteRef.current?.();
        }
      }, durationMs);
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  // Progress bar animation synced to simulation phase
  useEffect(() => {
    if (isComplete) {
      setProgress(100);
      return;
    }

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (phase === 'baseline') {
          return prev < 48 ? prev + 2 : prev;
        }
        if (phase === 'counterfactual') {
          return prev < 95 ? prev + 2 : prev;
        }
        return 100;
      });
    }, 150);

    return () => clearInterval(interval);
  }, [phase, isComplete]);

  const percent = Math.round(progress);

  return (
    <div className="card-elevated p-4 hover-lift animate-fade-in-up chart-container">
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-3">
          <span className="font-semibold text-primary uppercase tracking-wider font-brand">
            {phase === 'baseline' && 'Running baseline simulation...'}
            {phase === 'counterfactual' && 'Running counterfactual simulation...'}
            {phase === 'done' && 'Finalizing timeline...'}
          </span>
          <span className="font-mono text-primary" aria-live="polite">
            {percent}%
          </span>
        </div>
        <div
          className="sim-progress-bar"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Simulation progress"
        >
          <div
            className="sim-progress-fill"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Doctor GIF Stage */}
      <div
        className="w-full rounded-[2px] flex flex-col items-center justify-center p-4 overflow-hidden"
        style={{
          backgroundColor: '#FAF4E8',
          border: '1.5px solid #E5D8C0',
          minHeight: '250px',
        }}
      >
        <img
          src={gifSrc}
          alt="What-If Machine simulating alternate timeline"
          className="max-h-72 w-auto object-contain rounded-[2px]"
        />
        <p className="font-mono text-xs text-muted uppercase tracking-wider mt-3">
          Simulating 5,000 alternate realities...
        </p>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {phase === 'baseline' && `Baseline simulation ${percent}% complete`}
          {phase === 'counterfactual' && `Counterfactual simulation ${percent}% complete`}
          {phase === 'done' && 'Simulation complete'}
        </div>
      </div>
    </div>
  );
}