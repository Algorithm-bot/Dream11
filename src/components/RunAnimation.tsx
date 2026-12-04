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

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Scales
    const xScale = (ball: number) => margin.left + (ball / 120) * innerWidth;
    const yScale = (runs: number) => margin.top + innerHeight - Math.min(runs / target, 1) * innerHeight;

    // RETRO BACKGROUND
    // Dark base
    ctx.fillStyle = '#0a0a0f';
    ctx.fillRect(0, 0, width, height);

    // Grid with retro colors
    ctx.strokeStyle = '#003322';
    ctx.lineWidth = 1;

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

    // Target line - NEON RED
    const targetY = yScale(target);
    ctx.strokeStyle = '#ff0066';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.moveTo(margin.left, targetY);
    ctx.lineTo(width - margin.right, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Target label
    ctx.fillStyle = '#ff0066';
    ctx.font = 'bold 11px "VT323", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`TARGET: ${target}`, margin.left + 4, targetY - 4);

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

        ctx.strokeStyle = phase === 'baseline'
          ? `rgba(0,255,204,${alpha})`
          : `rgba(0,204,255,${alpha})`;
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

      ctx.strokeStyle = phase === 'baseline' ? '#00ffcc' : '#00ccff';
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
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(margin.left, margin.top);
    ctx.lineTo(margin.left, height - margin.bottom);
    ctx.lineTo(width - margin.right, height - margin.bottom);
    ctx.stroke();

    // X-axis labels
    ctx.fillStyle = '#555555';
    ctx.font = 'bold 11px "VT323", monospace';
    ctx.textAlign = 'center';
    [0, 30, 60, 90, 120].forEach(b => {
      ctx.fillText(b === 0 ? 'START' : b === 120 ? 'END' : `${b/6} OV`, xScale(b), height - margin.bottom + 18);
    });

    // Y-axis labels
    ctx.textAlign = 'right';
    [0, target/2, target].forEach(r => {
      ctx.fillText(`${r}`, margin.left - 8, yScale(r) + 4);
    });

    // Phase indicator
    ctx.fillStyle = '#00ffcc';
    ctx.font = 'bold 14px "Press Start 2P", cursive';
    ctx.textAlign = 'left';
    const phaseText = phase === 'baseline' ? 'BASELINE SIMULATION' :
                     phase === 'counterfactual' ? 'COUNTERFACTUAL SIMULATION' : 'COMPLETE';
    ctx.fillText(phaseText, margin.left, margin.top - 8);

    // Win probability display
    if (baselineWinProb !== undefined && phase === 'counterfactual') {
      ctx.font = '11px "VT323", monospace';
      ctx.fillStyle = '#00ffcc';
      ctx.fillText(`BASELINE: ${(baselineWinProb * 100).toFixed(1)}%`, margin.left, margin.top - 24);

      if (counterfactualWinProb !== undefined) {
        ctx.fillStyle = '#00ccff';
        ctx.fillText(`COUNTERFACTUAL: ${(counterfactualWinProb * 100).toFixed(1)}%`, margin.left, margin.top - 8);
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
    <div className="card p-4 animate-fade-in-up hover-lift" style={{ borderColor: '#003322' }}>
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-3">
          <span className="font-bold text-white uppercase tracking-wider font-mono">
            {phase === 'baseline' && 'RUNNING BASELINE SIMULATION...'}
            {phase === 'counterfactual' && 'RUNNING COUNTERFACTUAL SIMULATION...'}
            {phase === 'done' && 'SIMULATION COMPLETE!'}
          </span>
          <span className="font-mono text-neon-cyan" aria-live="polite">
            {phase === 'done' ? '100%' : `${Math.round((currentFrame / 60) * 100)}%`}
          </span>
        </div>
        <div className="h-3 rounded border-2 overflow-hidden" role="progressbar" aria-valuenow={phase === 'done' ? 100 : Math.round((currentFrame / 60) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Simulation progress"
             style={{ background: '#0a0a0f', borderColor: '#003322' }}>
          <div
            className="h-full transition-all duration-300"
            style={{
              width: phase === 'done' ? '100%' : `${(currentFrame / 60) * 100}%`,
              background: 'linear-gradient(90deg, #00ffcc, #00ccff, #ff0066)',
              backgroundSize: '200% 100%',
              animation: 'neon-gradient 2s linear infinite'
            }}
          ></div>
        </div>
      </div>

      <div className="relative" style={{ width: '100%', height: '250px' }}>
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          style={{ width: '100%', height: '250px', imageRendering: 'pixelated' }}
          role="img"
          aria-label={`Simulation trajectories showing runs vs balls. ${phase === 'baseline' ? 'Running baseline simulation' : phase === 'counterfactual' ? 'Running counterfactual simulation' : 'Simulation complete'}. ${trajectories.length > 0 ? `${trajectories.length} simulation paths shown.` : ''}`}
        />
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {phase === 'baseline' && `Baseline simulation ${Math.round((currentFrame / 60) * 100)}% complete`}
          {phase === 'counterfactual' && `Counterfactual simulation ${Math.round((currentFrame / 60) * 100)}% complete`}
          {phase === 'done' && 'Simulation complete'}
        </div>
      </div>

      <div className="flex items-center justify-center gap-6 mt-4 text-xs font-mono uppercase tracking-wider">
        <div className="flex items-center gap-2">
          <div className="w-8 h-4 rounded" style={{ background: 'linear-gradient(90deg, #00ffcc, #00ccff)' }} />
          <span className="text-gray-400">BASELINE</span>
        </div>
        {phase === 'counterfactual' && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'linear-gradient(90deg, #00ccff, #00ffff)' }} />
            <span className="text-gray-400">COUNTERFACTUAL</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <div className="w-8 h-0 border-t-2 border-dashed" style={{ borderColor: '#ff0066' }} />
          <span className="text-gray-400">TARGET</span>
        </div>
      </div>

      {isComplete && (
        <div className="mt-5 p-4 rounded border-3 text-center animate-fade-in-up"
             style={{
               background: 'linear-gradient(135deg, #001a00 0%, #003300 100%)',
               borderColor: '#00cc44'
             }}>
          <p className="text-neon-green font-bold text-sm uppercase tracking-wider">SIMULATION COMPLETE! CHECK THE RESULTS BELOW.</p>
        </div>
      )}
    </div>
  );
}