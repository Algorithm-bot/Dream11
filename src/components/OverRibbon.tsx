import { BallData } from '../types';
import { getTeamColors } from '../lib/teamColors';
import { GlossaryTooltip, HelpIcon } from './GlossaryTooltip';

interface OverRibbonProps {
  balls: BallData[];
  battingTeam: string;
  swingMarkers?: number[];
  onBallClick: (ballIndex: number) => void;
  selectedBallIndex?: number;
}

export function OverRibbon({
  balls,
  battingTeam,
  swingMarkers = [],
  onBallClick,
  selectedBallIndex
}: OverRibbonProps) {
  const battingColors = getTeamColors(battingTeam);

  // Group balls by over
  type BallWithIndex = BallData & { _index: number };
  const overs = new Map<number, BallWithIndex[]>();
  balls.forEach((ball, index) => {
    if (!overs.has(ball.over)) {
      overs.set(ball.over, []);
    }
    overs.get(ball.over)!.push({ ...ball, _index: index });
  });

  const sortedOvers = Array.from(overs.entries()).sort((a, b) => a[0] - b[0]);

  return (
    <div className="overflow-x-auto pb-4 -mx-4 px-4 scrollbar-thin" aria-label="BALL-BY-BALL TIMELINE">
      {/* Legend for non-cricket fans - RETRO STYLE */}
      <div className="mb-4 p-4 rounded border-3 animate-fade-in-down"
           style={{
             background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
             borderColor: '#003322'
           }}>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-neon-cyan uppercase tracking-wider">LEGEND:</span>
          <span className="flex items-center gap-1 px-2 py-1 rounded border-2 font-mono" style={{ background: '#0a0a0f', borderColor: '#006622', color: '#00ff66' }}>4/6 = BOUNDARY</span>
          <span className="flex items-center gap-1 px-2 py-1 rounded border-2 font-mono" style={{ background: '#0a0a0f', borderColor: '#660022', color: '#ff0066' }}>W = WICKET</span>
          <span className="flex items-center gap-1 px-2 py-1 rounded border-2 font-mono" style={{ background: '#0a0a0f', borderColor: '#002266', color: '#00ccff' }}>1-3 = RUNS</span>
          <span className="flex items-center gap-1 px-2 py-1 rounded border-2 font-mono" style={{ background: '#0a0a0f', borderColor: '#333333', color: '#888888' }}>• = DOT</span>
          <span className="flex items-center gap-1 px-2 py-1 rounded border-2 font-mono" style={{ background: '#0a0a0f', borderColor: '#664400', color: '#ffcc00' }}>WD/NB = EXTRA</span>
          <GlossaryTooltip term="over" position="bottom">
            <HelpIcon term="over" label="WHAT IS AN OVER?" />
          </GlossaryTooltip>
        </div>
      </div>

      {/* Horizontal timeline - each over as a horizontal row */}
      <div className="space-y-3" role="list">
        {sortedOvers.map(([overNum, overBalls]) => (
          <OverRow
            key={overNum}
            overNum={overNum}
            balls={overBalls}
            battingColors={battingColors}
            swingMarkers={swingMarkers}
            onBallClick={onBallClick}
            selectedBallIndex={selectedBallIndex}
          />
        ))}
      </div>
    </div>
  );
}

interface OverRowProps {
  overNum: number;
  balls: (BallData & { _index: number })[];
  battingColors: ReturnType<typeof getTeamColors>;
  swingMarkers: number[];
  onBallClick: (ballIndex: number) => void;
  selectedBallIndex?: number;
}

function OverRow({
  overNum,
  balls,
  battingColors,
  swingMarkers,
  onBallClick,
  selectedBallIndex
}: OverRowProps) {

  // Determine phase name for context
  const getPhaseName = (over: number) => {
    if (over <= 6) return 'POWERPLAY (OVERS 1-6)';
    if (over <= 15) return 'MIDDLE OVERS (7-15)';
    return 'DEATH OVERS (16-20)';
  };

  const phaseColors = {
    powerplay: { border: '#00ff66', bg: 'rgba(0,255,102,0.1)', label: 'PP' },
    middle: { border: '#00ccff', bg: 'rgba(0,204,255,0.1)', label: 'MO' },
    death: { border: '#ff0066', bg: 'rgba(255,0,102,0.1)', label: 'DO' },
  };

  const phase = overNum <= 6 ? 'powerplay' : overNum <= 15 ? 'middle' : 'death';
  const phaseInfo = phaseColors[phase];

  const totalRuns = balls.reduce((sum, b) => sum + b.total_runs, 0);
  const wicketCount = balls.filter(b => b.wicket).length;

  return (
    <div className="flex flex-col gap-2 flex-shrink-0 animate-fade-in-right" role="listitem">
      {/* Over header with phase */}
      <div className="flex items-center gap-3 px-2">
        <GlossaryTooltip term="over" position="top">
          <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded border-2 cursor-help w-24 text-center shrink-0"
                style={{
                  background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                  borderColor: phaseInfo.border,
                  color: phaseInfo.border
                }}>
            OVER {overNum}
          </span>
        </GlossaryTooltip>
        <div className="text-[10px] text-gray-500 flex-1 uppercase tracking-wider">{getPhaseName(overNum)}</div>
        {/* Over summary with retro icons */}
        <div className="flex items-center gap-2 text-[10px] shrink-0">
          <span className="flex items-center gap-1 px-2 py-1 rounded border-2 font-mono"
                style={{
                  background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                  borderColor: '#003322',
                  color: '#00ff66'
                }}>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
            {totalRuns} RUNS
          </span>
          {wicketCount > 0 && (
            <span className="flex items-center gap-1 px-2 py-1 rounded border-2 font-mono"
                  style={{
                    background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                    borderColor: '#660022',
                    color: '#ff0066'
                  }}>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {wicketCount} WKT{wicketCount > 1 ? 'S' : ''}
          </span>
          )}
        </div>
      </div>

      {/* Ball chips - horizontal layout */}
      <div className="flex gap-2 px-2 min-w-max" style={{ minWidth: 'max-content' }} role="list">
        {balls.map((ball, ballInOver) => (
          <BallChip
            key={ball._index}
            ball={ball}
            ballInOver={ballInOver}
            battingColors={battingColors}
            isSwingMarker={swingMarkers.includes(ball._index)}
            isSelected={selectedBallIndex === ball._index}
            onClick={() => onBallClick(ball._index)}
          />
        ))}
      </div>
    </div>
  );
}

interface BallChipProps {
  ball: BallData & { _index: number };
  ballInOver: number;
  battingColors: ReturnType<typeof getTeamColors>;
  isSwingMarker: boolean;
  isSelected: boolean;
  onClick: () => void;
}

function BallChip({
  ball,
  ballInOver,
  battingColors,
  isSwingMarker,
  isSelected,
  onClick
}: BallChipProps) {
  const { bgColor, textColor, borderColor, label, ariaLabel, glossaryTerm, icon } = getBallStyle(ball, battingColors);

  const enhancedAriaLabel = isSwingMarker ? `${ariaLabel}, KEY MOMENT` : ariaLabel;

  return (
    <button
      onClick={onClick}
      className={`
        relative flex flex-col items-center justify-center gap-1 p-3 min-w-[56px] transition-all duration-100
        rounded border-3 focus:outline-none focus:ring-2 focus:ring-neon-cyan focus:ring-offset-1
        ${isSelected ? 'ring-2 ring-neon-cyan scale-105 z-10 animate-pixel-bounce' : ''}
        ${isSwingMarker ? 'ring-2 ring-neon-yellow' : ''}
      `}
      style={{
        background: bgColor,
        color: textColor,
        borderColor: isSelected ? undefined : borderColor,
        boxShadow: isSelected ? '4px 4px 0 rgba(0,0,0,0.5), 0 0 20px rgba(0,255,204,0.3)' :
                   isSwingMarker ? '4px 4px 0 rgba(0,0,0,0.5), 0 0 20px rgba(255,204,0,0.3)' :
                   '3px 3px 0 rgba(0,0,0,0.3)',
        fontFamily: '"VT323", monospace',
      } as React.CSSProperties}
      aria-label={enhancedAriaLabel}
      aria-pressed={isSelected}
      data-ball-index={ball._index}
    >
      {/* Ball number */}
      <span className="text-[11px] font-bold opacity-80 uppercase tracking-wider">{ballInOver + 1}</span>

      {/* Outcome with icon and glossary tooltip */}
      <div className="flex flex-col items-center gap-0.5">
        {glossaryTerm ? (
          <GlossaryTooltip term={glossaryTerm} position="top">
            <span className="text-xl font-bold leading-none text-shadow">{label}</span>
          </GlossaryTooltip>
        ) : (
          <span className="text-xl font-bold leading-none text-shadow">{label}</span>
        )}
        {/* Icon for visual clarity */}
        {icon && (
          <span className="text-sm opacity-90" aria-hidden="true">{icon}</span>
        )}
        {/* Runs if not wicket */}
        {!ball.wicket && ball.total_runs > 0 && ball.total_runs !== 4 && ball.total_runs !== 6 && (
          <span className="text-[11px] font-bold opacity-90">+{ball.total_runs}</span>
        )}
      </div>

      {/* Swing marker - retro amber ring */}
      {isSwingMarker && (
        <span className="sr-only">KEY MOMENT: SIGNIFICANT WIN PROBABILITY SWING</span>
      )}
    </button>
  );
}

function getBallStyle(
  ball: BallData,
  battingColors: ReturnType<typeof getTeamColors>
) {
  // Wide or no-ball
  if (ball.outcome === 'wide' || ball.outcome === 'noball') {
    return {
      bgColor: 'linear-gradient(135deg, #1a1a00 0%, #2d2d00 100%)',
      textColor: '#ffcc00',
      borderColor: '#cc9900',
      label: ball.outcome === 'wide' ? 'WD' : 'NB',
      ariaLabel: `EXTRA: ${ball.outcome.toUpperCase()}, ${ball.total_runs} RUN${ball.total_runs !== 1 ? 'S' : ''}`,
      glossaryTerm: ball.outcome === 'wide' ? 'wide' : 'noBall',
      icon: '⚡',
    };
  }

  // Wicket
  if (ball.wicket) {
    return {
      bgColor: 'linear-gradient(135deg, #2d0000 0%, #4d0000 100%)',
      textColor: '#ff3366',
      borderColor: '#cc0044',
      label: 'W',
      ariaLabel: `WICKET! ${ball.player_out} OUT, ${ball.wicket_kind}`,
      glossaryTerm: 'wicket',
      icon: '🏏',
    };
  }

  // Boundaries
  if (ball.total_runs === 4) {
    return {
      bgColor: 'linear-gradient(135deg, #001a00 0%, #003300 100%)',
      textColor: '#00ff66',
      borderColor: '#00cc44',
      label: '4',
      ariaLabel: 'FOUR! BOUNDARY',
      glossaryTerm: 'boundary',
      icon: '🏏',
    };
  }
  if (ball.total_runs === 6) {
    return {
      bgColor: `linear-gradient(135deg, ${battingColors.dark}22 0%, ${battingColors.dark}44 100%)`,
      textColor: battingColors.light,
      borderColor: battingColors.primary,
      label: '6',
      ariaLabel: 'SIX! MAXIMUM!',
      glossaryTerm: 'boundary',
      icon: '🚀',
    };
  }

  // Runs 1-3
  if (ball.total_runs > 0) {
    return {
      bgColor: 'linear-gradient(135deg, #00001a 0%, #000033 100%)',
      textColor: '#00ccff',
      borderColor: '#0088cc',
      label: String(ball.total_runs),
      ariaLabel: `${ball.total_runs} RUN${ball.total_runs !== 1 ? 'S' : ''}`,
      glossaryTerm: 'run',
      icon: '🏃',
    };
  }

  // Dot ball
  return {
    bgColor: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
    textColor: '#555555',
    borderColor: '#333333',
    label: '•',
    ariaLabel: 'DOT BALL - NO RUNS',
    glossaryTerm: 'dotBall',
    icon: '⭘',
  };
}