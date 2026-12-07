import { useRef, useState, ReactNode, PointerEvent, MouseEvent } from 'react';
import { BallData, Edit } from '../types';
import { getTeamColors } from '../lib/teamColors';

interface OverRibbonProps {
  balls: BallData[];
  battingTeam: string;
  swingMarkers?: number[];
  onBallClick: (ballIndex: number) => void;
  selectedBallIndex?: number;
  pendingEdits?: { edit: Edit }[];
}

export function OverRibbon({
  balls,
  battingTeam,
  swingMarkers = [],
  onBallClick,
  selectedBallIndex,
  pendingEdits = []
}: OverRibbonProps) {
  const battingColors = getTeamColors(battingTeam);

  // Match edits by over.ball (with fallbacks for ballIndex and swap_player's fromBall)
  const pendingEditKeys = new Set(
    pendingEdits
      .map((e) => {
        const ed = e.edit as any;
        if (ed.over !== undefined && ed.ball !== undefined) {
          return `${ed.over}.${ed.ball}`;
        }
        if (ed.fromBall && typeof ed.fromBall === 'object' && ed.fromBall.over !== undefined && ed.fromBall.ball !== undefined) {
          return `${ed.fromBall.over}.${ed.fromBall.ball}`;
        }
        if (ed.ballIndex !== undefined && balls[ed.ballIndex]) {
          return `${balls[ed.ballIndex].over}.${balls[ed.ballIndex].ball}`;
        }
        return '';
      })
      .filter(Boolean)
  );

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
    <div className="pb-4" aria-label="Ball-by-ball timeline">
      {/* Vertical list of overs — each over card scrolls its own balls horizontally */}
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
            pendingEditKeys={pendingEditKeys}
          />
        ))}
      </div>
    </div>
  );
}

interface DragScrollRowProps {
  children: ReactNode;
  className?: string;
}

function DragScrollRow({ children, className = '' }: DragScrollRowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragState = useRef({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    hasMoved: false,
  });

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = containerRef.current;
    if (!el) return;

    dragState.current = {
      isDown: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
      hasMoved: false,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    // Mobile touch uses native smooth momentum scrolling; mouse uses drag-to-scroll
    if (e.pointerType !== 'mouse' || !dragState.current.isDown) return;
    const el = containerRef.current;
    if (!el) return;

    const x = e.pageX - el.offsetLeft;
    const walk = x - dragState.current.startX;

    if (Math.abs(walk) > 5) {
      if (!dragState.current.hasMoved) {
        dragState.current.hasMoved = true;
        setIsDragging(true);
      }
      e.preventDefault();
      el.scrollLeft = dragState.current.scrollLeft - walk;
    }
  };

  const stopDragging = () => {
    dragState.current.isDown = false;
    setIsDragging(false);
  };

  // Prevent BallChip onClick from opening the editor if the user was dragging
  const handleClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (dragState.current.hasMoved) {
      e.stopPropagation();
      e.preventDefault();
      dragState.current.hasMoved = false;
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopDragging}
      onPointerLeave={stopDragging}
      onPointerCancel={stopDragging}
      onClickCapture={handleClickCapture}
      role="list"
      className={`over-row-balls flex w-full overflow-x-auto no-scrollbar select-none touch-pan-x pb-1 ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      } ${className}`}
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      {children}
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
  pendingEditKeys: Set<string>;
}

function OverRow({
  overNum,
  balls,
  battingColors,
  swingMarkers,
  onBallClick,
  selectedBallIndex,
  pendingEditKeys
}: OverRowProps) {

  const getPhaseName = (over: number) => {
    if (over <= 6) return 'Powerplay (Overs 1-6)';
    if (over <= 15) return 'Middle Overs (7-15)';
    return 'Death Overs (16-20)';
  };

  const phaseInfo = overNum <= 6
    ? { badge: 'phase-pp', label: 'PP' }
    : overNum <= 15
    ? { badge: 'phase-mo', label: 'MO' }
    : { badge: 'phase-do', label: 'DO' };

  const totalRuns = balls.reduce((sum, b) => sum + b.total_runs, 0);
  const wicketCount = balls.filter(b => b.wicket).length;

  return (
    <div className="over-row overflow-hidden animate-fade-in" role="listitem">
      {/* Over header with phase */}
      <div className="over-row-header">
        <span className={`phase-badge ${phaseInfo.badge} shrink-0`}>
          Over {overNum}
        </span>
        <span className="text-body text-muted flex-1 font-mono truncate">{getPhaseName(overNum)}</span>
        {/* Over summary */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="badge badge-secondary px-2 py-1 flex items-center gap-1 font-mono">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
            {totalRuns} runs
          </span>
          {wicketCount > 0 && (
            <span className="badge badge-error px-2 py-1 flex items-center gap-1 font-mono">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {wicketCount} wkt{wicketCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Draggable / swipeable horizontal ball strip */}
      <DragScrollRow>
        {balls.map((ball, ballInOver) => (
          <BallChip
            key={ball._index}
            ball={ball}
            ballInOver={ballInOver}
            _battingColors={battingColors}
            isSwingMarker={swingMarkers.includes(ball._index)}
            isSelected={selectedBallIndex === ball._index}
            hasPendingEdit={pendingEditKeys.has(`${ball.over}.${ball.ball}`)}
            onClick={() => onBallClick(ball._index)}
          />
        ))}
      </DragScrollRow>
    </div>
  );
}

interface BallChipProps {
  ball: BallData & { _index: number };
  ballInOver: number;
  _battingColors: ReturnType<typeof getTeamColors>;
  isSwingMarker: boolean;
  isSelected: boolean;
  hasPendingEdit: boolean;
  onClick: () => void;
}

function BallChip({
  ball,
  ballInOver,
  _battingColors,
  isSwingMarker,
  isSelected,
  hasPendingEdit,
  onClick
}: BallChipProps) {
  const { chipClass, label, ariaLabel, icon, iconClass } = getBallStyle(ball, _battingColors);

  const ariaLabelWithMarkers = hasPendingEdit
    ? `${ariaLabel}, edited`
    : isSwingMarker
      ? `${ariaLabel}, key moment`
      : ariaLabel;

  return (
    <button
      type="button"
      onClick={onClick}
      style={
        hasPendingEdit
          ? {
              backgroundColor: 'rgba(223, 99, 58, 0.14)',
              borderColor: '#DF633A',
              boxShadow: '2px 2px 0px #DF633A',
            }
          : undefined
      }
      className={`
        ball-chip shrink-0 relative overflow-hidden flex flex-col items-center justify-center gap-1 p-2.5 min-w-[52px] transition-all duration-150
        focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1
        ${isSelected ? 'ball-chip-selected' : ''}
        ${isSwingMarker ? 'ball-chip-swing' : ''}
        ${chipClass}
      `}
      aria-label={ariaLabelWithMarkers}
      aria-pressed={isSelected}
      data-ball-index={ball._index}
    >
      {/* Subtle warm terracotta wash + corner dot for edited balls */}
      {hasPendingEdit && (
        <>
          <span
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: 'rgba(223, 99, 58, 0.10)' }}
            aria-hidden="true"
          />
          <span
            className="absolute top-1 right-1 w-2 h-2 rounded-[1px]"
            style={{ backgroundColor: '#DF633A' }}
            title="Modified ball"
            aria-hidden="true"
          />
        </>
      )}

      {/* Ball number */}
      <span className="text-xs font-semibold opacity-70 font-mono relative z-10">
        {ballInOver + 1}
      </span>

      {/* Outcome with icon */}
      <div className="flex flex-col items-center gap-0.5 relative z-10">
        <span className="text-lg font-bold leading-none font-mono">{label}</span>

        {/* Icon for visual clarity */}
        {icon && (
          <span className="flex items-center justify-center gap-0.5 text-sm opacity-90" aria-hidden="true">
            {typeof icon === 'string' && icon.startsWith('/') ? (
              Array.from({ length: icon === '/assets/ball.png' ? ball.total_runs : 1 }).map((_, i) => (
                <img
                  key={i}
                  src={icon}
                  alt=""
                  draggable={false}
                  className={`object-contain pointer-events-none ${iconClass} ball-chip-img`}
                />
              ))
            ) : (
              icon
            )}
          </span>
        )}

        {/* Runs if not wicket */}
        {!ball.wicket && ball.total_runs > 0 && ball.total_runs !== 4 && ball.total_runs !== 6 && (
          <span className="text-xs font-semibold opacity-90 font-mono">+{ball.total_runs}</span>
        )}
      </div>

      {/* Swing marker */}
      {isSwingMarker && (
        <span className="sr-only">Key moment: significant win probability swing</span>
      )}
    </button>
  );
}

function getBallStyle(
  ball: BallData,
  _battingColors: ReturnType<typeof getTeamColors>
) {
  // Wide or no-ball
  if (ball.outcome === 'wide' || ball.outcome === 'noball') {
    return {
      chipClass: 'ball-chip-extra',
      label: ball.outcome === 'wide' ? 'WD' : 'NB',
      ariaLabel: `Extra: ${ball.outcome.toUpperCase()}, ${ball.total_runs} run${ball.total_runs !== 1 ? 's' : ''}`,
      glossaryTerm: ball.outcome === 'wide' ? 'wide' : 'noBall',
      icon: '/assets/wide.png',
      iconClass: 'w-12 h-12',
    };
  }

  // Wicket
  if (ball.wicket) {
    return {
      chipClass: 'ball-chip-wicket',
      label: 'W',
      ariaLabel: `Wicket! ${ball.player_out} out, ${ball.wicket_kind}`,
      glossaryTerm: 'wicket',
      icon: '/assets/wicket.png',
      iconClass: 'w-12 h-14',
    };
  }

  // Boundaries
  if (ball.total_runs === 4) {
    return {
      chipClass: 'ball-chip-boundary-4',
      label: '4',
      ariaLabel: 'Four! Boundary',
      glossaryTerm: 'boundary',
      icon: '/assets/Four.png',
      iconClass: 'w-14 h-15',
    };
  }

  if (ball.total_runs === 6) {
    return {
      chipClass: 'ball-chip-boundary-6',
      label: '6',
      ariaLabel: 'Six! Maximum!',
      glossaryTerm: 'boundary',
      icon: '/assets/six.png',
      iconClass: 'w-14 h-13',
    };
  }

  // Runs 1-3
  if (ball.total_runs > 0) {
    return {
      chipClass: 'ball-chip-runs',
      label: String(ball.total_runs),
      ariaLabel: `${ball.total_runs} run${ball.total_runs !== 1 ? 's' : ''}`,
      glossaryTerm: 'run',
      icon: '/assets/ball.png',
      iconClass: 'w-11 h-12',
    };
  }

  // Dot ball
  return {
    chipClass: 'ball-chip-dot',
    label: '·',
    ariaLabel: 'Dot ball - no runs',
    glossaryTerm: 'dotBall',
    icon: '/assets/dot.png',
    iconClass: 'w-14 h-13',
  };
}