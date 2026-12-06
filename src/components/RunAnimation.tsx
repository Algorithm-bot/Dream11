import { useEffect, useRef, useState } from 'react';

interface RunAnimationProps {
  trajectories: number[][];
  target: number;
  phase: 'baseline' | 'counterfactual' | 'done';
  baselineWinProb?: number;
  counterfactualWinProb?: number;
  isComplete: boolean;
}

export function RunAnimation({
  trajectories,
  target,
  phase,
  baselineWinProb,
  counterfactualWinProb,
  isComplete
}: RunAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const [currentFrame, setCurrentFrame] = useState(0);
  const [showTrajectories, setShowTrajectories] = useState(false);
  const [animationPhase, setAnimationPhase] = useState<'idle' | 'fanOut' | 'converge' | 'complete'>('idle');

  const width = canvasRef.current?.width || 400;
  const height = canvasRef.current?.height || 250;
  const margin = { top: 20, right: 30, bottom: 40, left: 50 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  // Start animation when phase changes
  useEffect(() => {
    if (phase === 'baseline' || phase === 'counterfactual') {
      setAnimationPhase('fanOut');
      setShowTrajectories(true);
      setCurrentFrame(0);
    } else if (phase === 'done' && isComplete) {
      setAnimationPhase('converge');
    }
  }, [phase, isComplete]);

  // Animation loop
  useEffect(() => {
    if (animationPhase === 'idle') return;

    const animate = () => {
      setCurrentFrame(prev => {
        const next = prev + 1;

        if (animationPhase === 'fanOut' && next >= 60) {
          setAnimationPhase('converge');
          return 0;
        }
        if (animationPhase === 'converge' && next >= 60) {
          setAnimationPhase('complete');
          return 0;
        }
        return next;
      });

      if (animationPhase !== 'complete') {
        animationRef.current = requestAnimationFrame(animate);
      }
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [animationPhase]);

  // Get CSS variable values for canvas
  const getCSSColors = () => {
    const root = document.documentElement;
    const computed = getComputedStyle(root);
    return {
      bg: computed.getPropertyValue('--color-bg').trim() || '#fafafa',
      border: computed.getPropertyValue('--color-border').trim() || '#e5e7eb',
      borderStrong: computed.getPropertyValue('--color-border-strong').trim() || '#d1d5db',
      muted: computed.getPropertyValue('--color-muted').trim() || '#9ca3af',
      primary: computed.getPropertyValue('--color-primary').trim() || '#4f46e5',
      info: computed.getPropertyValue('--color-info').trim() || '#0ea5e9',
      warning: computed.getPropertyValue('--color-warning').trim() || '#d97706',
      success: computed.getPropertyValue('--color-success').trim() || '#10b981',
      error: computed.getPropertyValue('--color-error').trim() || '#ef4444',
      bgCard: computed.getPropertyValue('--color-bg-card').trim() || '#ffffff',
    };
  };

  // Draw on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Get CSS colors
    const colors = getCSSColors();

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Scales
    const xScale = (ball: number) => margin.left + (ball / 120) * innerWidth;
    const yScale = (runs: number) => margin.top + innerHeight - Math.min(runs / target, 1) * innerHeight;

    // Background
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, width, height);

    // Grid
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 0.5;

    // Horizontal grid lines
    for (let i = 1; i <= 4; i++) {
      const y = margin.top + (i / 4) * innerHeight;
      ctx.beginPath();
      ctx.moveTo(margin.left, y);
      ctx.lineTo(width - margin.right, y);
      ctx.stroke();
    }

    // Vertical grid lines (overs)
    for (const over of [30, 60, 90]) {
      const x = xScale(over);
      ctx.beginPath();
      ctx.moveTo(x, margin.top);
      ctx.lineTo(x, height - margin.bottom);
      ctx.stroke();
    }

    // Target line - WARNING/AMBER
    const targetY = yScale(target);
    ctx.strokeStyle = colors.warning;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.moveTo(margin.left, targetY);
    ctx.lineTo(width - margin.right, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Target label
    ctx.fillStyle = colors.warning;
    ctx.font = 'bold 11px "JetBrains Mono", "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Target: ${target}`, margin.left + 4, targetY - 4);

    // Draw trajectories during fanOut phase
    if (showTrajectories && trajectories.length > 0) {
      const maxTrajectories = Math.min(40, trajectories.length);
      const progress = animationPhase === 'fanOut' ? currentFrame / 60 : 1;
      const numToShow = Math.floor(maxTrajectories * progress);

      for (let i = 0; i < numToShow; i++) {
        const traj = trajectories[i];
        if (!traj || traj.length === 0) continue;

        const alpha = animationPhase === 'converge'
          ? 0.3 * (1 - currentFrame / 60)
          : 0.15;

        const primaryColor = phase === 'baseline' ? colors.primary : colors.info;
        ctx.strokeStyle = primaryColor.replace('rgb', 'rgba').replace(')', `, ${alpha})`).replace('rgb(', 'rgba(');
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        let started = false;
        for (let j = 0; j < traj.length; j++) {
          const x = xScale(j);
          const y = yScale(traj[j]);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }
    }

    // Draw mean trajectory
    if (trajectories.length > 0) {
      const maxLen = Math.max(...trajectories.map(t => t.length));
      const meanTraj: number[] = [];

      for (let i = 0; i < maxLen; i++) {
        const values = trajectories.map(t => t[i] || 0);
        meanTraj.push(values.reduce((a, b) => a + b, 0) / values.length);
      }

      const primaryColor = phase === 'baseline' ? colors.primary : colors.info;
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      for (let i = 0; i < meanTraj.length; i++) {
        const x = xScale(i);
        const y = yScale(meanTraj[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = colors.borderStrong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(margin.left, margin.top);
    ctx.lineTo(margin.left, height - margin.bottom);
    ctx.lineTo(width - margin.right, height - margin.bottom);
    ctx.stroke();

    // X-axis labels
    ctx.fillStyle = colors.muted;
    ctx.font = '11px "JetBrains Mono", "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    [0, 30, 60, 90, 120].forEach(b => {
      ctx.fillText(b === 0 ? 'Start' : b === 120 ? 'End' : `${b/6} Ov`, xScale(b), height - margin.bottom + 18);
    });

    // Y-axis labels
    ctx.textAlign = 'right';
    [0, target/2, target].forEach(r => {
      ctx.fillText(`${r}`, margin.left - 8, yScale(r) + 4);
    });

    // Phase indicator
    ctx.fillStyle = colors.primary;
    ctx.font = 'bold 14px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    const phaseText = phase === 'baseline' ? 'Baseline Simulation' :
                     phase === 'counterfactual' ? 'Counterfactual Simulation' : 'Complete';
    ctx.fillText(phaseText, margin.left, margin.top - 8);

    // Win probability display
    if (baselineWinProb !== undefined && phase === 'counterfactual') {
      ctx.font = '11px "JetBrains Mono", "IBM Plex Mono", monospace';
      ctx.fillStyle = colors.primary;
      ctx.fillText(`Baseline: ${(baselineWinProb * 100).toFixed(1)}%`, margin.left, margin.top - 24);

      if (counterfactualWinProb !== undefined) {
        ctx.fillStyle = colors.info;
        ctx.fillText(`Counterfactual: ${(counterfactualWinProb * 100).toFixed(1)}%`, margin.left, margin.top - 8);
      }
    }
  }, [trajectories, target, phase, currentFrame, animationPhase, showTrajectories, baselineWinProb, counterfactualWinProb, width, height]);

  // Resize handler
  useEffect(() => {
    const handleResize = () => {
      // Canvas will be redrawn on next effect
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="card-elevated p-4 hover-lift animate-fade-in-up chart-container">
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-3">
          <span className="font-semibold text-primary uppercase tracking-wider font-brand">
            {phase === 'baseline' && 'Running baseline simulation...'}
            {phase === 'counterfactual' && 'Running counterfactual simulation...'}
            {phase === 'done' && 'Simulation complete!'}
          </span>
          <span className="font-mono text-primary" aria-live="polite">
            {phase === 'done' ? '100%' : `${Math.round((currentFrame / 60) * 100)}%`}
          </span>
        </div>
        <div className="sim-progress-bar" role="progressbar" aria-valuenow={phase === 'done' ? 100 : Math.round((currentFrame / 60) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Simulation progress">
          <div
            className="sim-progress-fill"
            style={{
              width: phase === 'done' ? '100%' : `${(currentFrame / 60) * 100}%`,
            }}
          ></div>
        </div>
      </div>

      <div className="relative" style={{ width: '100%', height: '250px' }}>
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          style={{ width: '100%', height: '250px' }}
          role="img"
          aria-label={`Simulation trajectories showing runs vs balls. ${phase === 'baseline' ? 'Running baseline simulation' : phase === 'counterfactual' ? 'Running counterfactual simulation' : 'Simulation complete'}. ${trajectories.length > 0 ? `${trajectories.length} simulation paths shown.` : ''}`}
        />
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {phase === 'baseline' && `Baseline simulation ${Math.round((currentFrame / 60) * 100)}% complete`}
          {phase === 'counterfactual' && `Counterfactual simulation ${Math.round((currentFrame / 60) * 100)}% complete`}
          {phase === 'done' && 'Simulation complete'}
        </div>
      </div>

      <div className="flex items-center justify-center gap-6 mt-4 text-xs font-mono text-caption text-muted">
        <div className="flex items-center gap-2">
          <div className="w-8 h-4 rounded" style={{ background: 'var(--gradient-primary)' }} />
          <span>Baseline</span>
        </div>
        {phase === 'counterfactual' && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'var(--gradient-info)' }} />
            <span>Counterfactual</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <div className="w-8 h-0 border-t-2 border-dashed" style={{ borderColor: 'var(--color-warning)' }} />
          <span>Target</span>
        </div>
      </div>

      {isComplete && (
        <div className="alert-success mt-5 animate-fade-in-up">
          <p className="font-semibold text-success">Simulation complete! Check the results below.</p>
        </div>
      )}
    </div>
  );
}