import { useState, useEffect } from 'react';
import { FullMatchData, BallData, Edit, EditType } from '../types';
import { getTeamColors } from '../lib/teamColors';

interface RewriteSheetProps {
  matchData: FullMatchData;
  ballIndex: number;
  editType: EditType;
  onEditTypeChange: (type: EditType) => void;
  onSubmit: (edit: Edit) => void;
  onCancel: () => void;
}

export function RewriteSheet({
  matchData,
  ballIndex,
  editType,
  onEditTypeChange,
  onSubmit,
  onCancel,
}: RewriteSheetProps) {
  const [newOutcome, setNewOutcome] = useState('dot');
  const [isOpen, setIsOpen] = useState(false);

  const ball = matchData.balls[ballIndex];
  const batterName = ball?.batter || 'Unknown';
  const bowlerName = ball?.bowler || 'Unknown';
  const battingColors = getTeamColors(matchData.team2);

  // Trigger entrance animation after mount
  useEffect(() => {
    const id = requestAnimationFrame(() => setIsOpen(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const OUTCOMES = [
    { value: 'dot', label: 'Dot (0)', runs: 0, desc: 'No runs scored' },
    { value: '1', label: '1 run', runs: 1, desc: 'Single run' },
    { value: '2', label: '2 runs', runs: 2, desc: 'Two runs' },
    { value: '3', label: '3 runs', runs: 3, desc: 'Three runs (rare)' },
    { value: '4', label: 'Four', runs: 4, desc: 'Boundary (ball bounces first)' },
    { value: '6', label: 'Six', runs: 6, desc: 'Boundary (on the full)' },
    { value: 'wicket', label: 'Wicket', runs: 0, desc: 'Batter gets out' },
    { value: 'wide', label: 'Wide', runs: 1, desc: 'Ball too wide - 1 run + re-bowl' },
    { value: 'noball', label: 'No-ball', runs: 1, desc: 'Illegal delivery - 1 run + free hit' },
  ];

  const isValid = () => {
    if (editType === 'change_ball' && !newOutcome) return false;
    if (editType === 'reprieve' && !ball?.wicket) return false;
    return true;
  };

  const handleSubmit = () => {
    const edit: any = {
      type: editType,
      ballIndex,
      over: ball?.over,
      ball: ball?.ball,
    };

    if (editType === 'change_ball') {
      edit.newOutcome = newOutcome;
    }

    onSubmit(edit);
  };

  const getSelectableCardStyle = (isSelected: boolean): React.CSSProperties =>
    isSelected
      ? {
          backgroundColor: 'rgba(223, 99, 58, 0.12)',
          border: '2px solid #DF633A',
          boxShadow: '3px 3px 0px #DF633A',
        }
      : {
          backgroundColor: '#FFFDF9',
          border: '1.5px solid #E5D8C0',
          boxShadow: '3px 3px 0px #E5D8C0',
        };

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-[10000] transition-opacity duration-200 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{ background: 'rgba(0,0,0,0.5)' }}
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* Bottom sheet on mobile (inset-x-0 bottom-0), right sidebar on desktop (md:...) */}
      <div
        className={`fixed inset-x-0 bottom-0 z-[10001] w-full transition-all duration-200 ease-out
          md:inset-x-auto md:top-0 md:right-0 md:bottom-0 md:w-96 md:max-w-full
          ${
            isOpen
              ? 'opacity-100 translate-y-0 md:translate-x-0'
              : 'opacity-0 translate-y-full md:translate-y-0 md:translate-x-full'
          }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rewrite-sheet-title"
      >
        <div className="side-drawer w-full h-full max-h-[85dvh] md:max-h-full flex flex-col bg-[#FFFDF9] border-t-2 md:border-t-0 md:border-l-2 border-[#1F1E1C] shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-[var(--color-border)] shrink-0 bg-[#FFFDF9]">
            <h2 id="rewrite-sheet-title" className="text-heading font-bold">
              Rewrite Moment
            </h2>
            <button
              type="button"
              onClick={onCancel}
              className="btn-ghost p-2"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Ball Context */}
            {ball && (
              <div
                className="card p-4 animate-fade-in-up"
                style={{ borderLeft: `3px solid ${battingColors.primary}` }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-caption font-semibold text-muted uppercase tracking-wider font-brand">
                    Ball {ball.over}.{ball.ball}
                  </span>
                  <span className="badge badge-primary px-2 py-1 text-caption">{bowlerName}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <p className="text-caption text-muted uppercase tracking-wider font-brand">
                      Batter
                    </p>
                    <p className="font-semibold text-primary text-sm">{batterName}</p>
                  </div>
                  <div
                    className="w-10 h-10 rounded-[4px] flex items-center justify-center text-white font-bold text-sm shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${battingColors.primary}, ${battingColors.secondary})`,
                    }}
                  >
                    {batterName
                      .split(' ')
                      .map(n => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2 text-caption">
                  <span className="text-muted uppercase tracking-wider font-brand">Original:</span>
                  <span className={`badge ${getOutcomeBadgeClass(ball)} px-3 py-1 font-mono`}>
                    {getOutcomeLabel(ball)}
                  </span>
                </div>
              </div>
            )}

            {/* Edit Type Selector */}
            <div className="animate-fade-in-up">
              <label className="block text-caption font-semibold text-muted mb-3 uppercase tracking-wider font-brand">
                Edit Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      type: 'change_ball' as EditType,
                      label: 'Change Outcome',
                      desc: 'Pick new result',
                      icon: '✏️',
                    },
                    {
                      type: 'reprieve' as EditType,
                      label: 'Reprieve',
                      desc: 'Save batter',
                      icon: '🛡️',
                    },
                    {
                      type: 'add_wicket' as EditType,
                      label: 'Add Wicket',
                      desc: 'Force dismissal',
                      icon: '🎯',
                    },
                  ] as const
                ).map(({ type, label, desc, icon }) => {
                  const isSelected = editType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onEditTypeChange(type)}
                      aria-pressed={isSelected}
                      style={getSelectableCardStyle(isSelected)}
                      className="rounded-[2px] p-2.5 text-center transition-all duration-150 cursor-pointer active:translate-x-[1px] active:translate-y-[1px] hover:border-[#DF633A]"
                    >
                      <div className="text-xl mb-1">{icon}</div>
                      <div
                        className={`font-semibold text-xs sm:text-sm ${
                          isSelected ? 'text-[#B54925]' : 'text-primary'
                        }`}
                      >
                        {label}
                      </div>
                      <div className="text-caption text-muted mt-0.5">{desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Type-specific options */}
            {editType === 'change_ball' && (
              <div className="space-y-3 animate-fade-in-up">
                <label className="block text-caption font-semibold text-muted mb-2 uppercase tracking-wider font-brand">
                  New Outcome
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {OUTCOMES.map(o => {
                    const isSelected = newOutcome === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => setNewOutcome(o.value)}
                        aria-pressed={isSelected}
                        style={getSelectableCardStyle(isSelected)}
                        className="rounded-[2px] p-2.5 text-center text-sm transition-all duration-150 font-mono cursor-pointer active:translate-x-[1px] active:translate-y-[1px] hover:border-[#DF633A]"
                        title={o.desc}
                      >
                        <div
                          className={`font-bold ${
                            isSelected ? 'text-[#B54925]' : 'text-[#1F1E1C]'
                          }`}
                        >
                          {o.label}
                        </div>
                        <div
                          className={`text-caption mt-1 ${
                            isSelected ? 'text-[#B54925]/80 font-semibold' : 'text-muted'
                          }`}
                        >
                          {o.runs === 0 ? '0 runs' : o.runs === 1 ? '1 run' : o.runs + ' runs'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {editType === 'reprieve' && (
              <div
                className="card p-4 animate-fade-in-up"
                style={{ borderLeft: '4px solid var(--color-warning)' }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-[4px] flex items-center justify-center flex-shrink-0"
                    style={{ background: 'var(--color-warning-light)' }}
                  >
                    <svg className="w-5 h-5 text-warning" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-warning text-sm">Reprieve (Save Batter)</p>
                    <p className="text-sm text-secondary mt-1">
                      {ball?.wicket
                        ? `✓ This ball has a wicket (${ball.player_out} out). The batter will survive and continue.`
                        : `⚠ This ball doesn't have a wicket. Reprieve only works on wicket balls.`}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {editType === 'add_wicket' && (
              <div
                className="card p-4 animate-fade-in-up"
                style={{ borderLeft: '4px solid var(--color-error)' }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-[4px] flex items-center justify-center flex-shrink-0"
                    style={{ background: 'var(--color-error-light)' }}
                  >
                    <svg className="w-5 h-5 text-error" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-error text-sm">Add Wicket (Dismissal)</p>
                    <p className="text-sm text-secondary mt-1">
                      {ball?.wicket ? (
                        `⚠ This ball already has a wicket.`
                      ) : (
                        <>
                          Current batter <strong className="text-primary">{batterName}</strong> will
                          be dismissed. Next batter comes in.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Pinned Footer Submit Button */}
          <div className="p-4 border-t border-[var(--color-border)] shrink-0 bg-[#FFFDF9]">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!isValid()}
              className="w-full btn-primary py-3 text-base sm:text-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Apply &amp; Add to List
            </button>
            <p className="text-caption text-muted text-center mt-2">
              Your edit will be added to the pending changes list. Add more edits, then run
              simulation.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

function getOutcomeLabel(ball: BallData): string {
  if (ball.wicket) return 'W';
  if (ball.outcome === 'wide') return 'WD';
  if (ball.outcome === 'noball') return 'NB';
  if (ball.total_runs >= 4) return String(ball.total_runs);
  return ball.total_runs === 0 ? '•' : String(ball.total_runs);
}

function getOutcomeBadgeClass(ball: BallData): string {
  if (ball.wicket) return 'badge-error';
  if (ball.outcome === 'wide' || ball.outcome === 'noball') return 'badge-warning';
  if (ball.total_runs === 4) return 'badge-success';
  if (ball.total_runs === 6) return 'badge-primary';
  if (ball.total_runs > 0) return 'badge-info';
  return 'badge-secondary';
}