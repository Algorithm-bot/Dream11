import { useState, useEffect } from 'react';
import { FullMatchData, BallData, Edit, EditType } from '../types';
import { getTeamColors } from '../lib/teamColors';
import { GlossaryTooltip, HelpIcon } from './GlossaryTooltip';

interface RewriteSheetProps {
  matchData: FullMatchData;
  ballIndex: number;
  editType: EditType;
  onEditTypeChange: (type: EditType) => void;
  onSubmit: (edit: Edit) => void;
  onCancel: () => void;
  onSwapPlayer: () => void;
}

export function RewriteSheet({
  matchData,
  ballIndex,
  editType,
  onEditTypeChange,
  onSubmit,
  onCancel,
  onSwapPlayer
}: RewriteSheetProps) {
  const [newOutcome, setNewOutcome] = useState('dot');
  const [isOpen, setIsOpen] = useState(false);

  const ball = matchData.balls[ballIndex];
  const batterName = ball?.batter || 'UNKNOWN';
  const bowlerName = ball?.bowler || 'UNKNOWN';
  const battingColors = getTeamColors(matchData.team2);

  // Animate in
  useEffect(() => {
    setIsOpen(true);
  }, []);

  const OUTCOMES = [
    { value: 'dot', label: 'DOT (0)', runs: 0, desc: 'NO RUNS SCORED', glossary: 'dotBall' },
    { value: '1', label: '1 RUN', runs: 1, desc: 'SINGLE RUN', glossary: 'run' },
    { value: '2', label: '2 RUNS', runs: 2, desc: 'TWO RUNS', glossary: 'run' },
    { value: '3', label: '3 RUNS', runs: 3, desc: 'THREE RUNS (RARE)', glossary: 'run' },
    { value: '4', label: 'FOUR', runs: 4, desc: 'BOUNDARY (BALL BOUNCES FIRST)', glossary: 'boundary' },
    { value: '6', label: 'SIX', runs: 6, desc: 'BOUNDARY (ON THE FULL)', glossary: 'boundary' },
    { value: 'wicket', label: 'WICKET', runs: 0, desc: 'BATTER GETS OUT', glossary: 'wicket' },
    { value: 'wide', label: 'WIDE', runs: 1, desc: 'BALL TOO WIDE - 1 RUN + RE-BOWL', glossary: 'wide' },
    { value: 'noball', label: 'NO-BALL', runs: 1, desc: 'ILLEGAL DELIVERY - 1 RUN + FREE HIT', glossary: 'noBall' },
  ];

  const isValid = () => {
    if (editType === 'change_ball' && !newOutcome) return false;
    if (editType === 'reprieve' && !ball?.wicket) return false;
    return true;
  };

  const handleSubmit = () => {
    const edit: Edit = {
      type: editType,
      ballIndex,
    };

    if (editType === 'change_ball') {
      edit.newOutcome = newOutcome;
    }

    onSubmit(edit);
  };

  // Render as bottom sheet on mobile, side panel on desktop
  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/80 z-40 transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'} crt-effect`}
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* Sheet - Bottom on mobile, Side on desktop */}
      <div
        className={`fixed z-50 transition-all duration-200 ease-out ${
          isOpen ? 'opacity-100 translate-y-0 translate-x-0' : 'opacity-0 translate-y-full translate-x-full'
        } md:translate-y-0 md:right-0 md:top-0 md:h-full md:w-96 max-w-full`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rewrite-sheet-title"
      >
        <div className="card rounded-t-none md:rounded-t-none md:rounded-l-none shadow-[12px_12px_0_rgba(0,0,0,0.5)] max-h-[90vh] md:max-h-full flex flex-col"
             style={{
               background: 'linear-gradient(135deg, #0a0a0f 0%, #0d0d1a 50%, #0a0a0f 100%)',
               borderColor: '#00ffcc',
               borderWidth: '4px'
             }}>
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b sticky top-0 z-10"
               style={{ borderColor: '#003322', background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)' }}>
            <h2 id="rewrite-sheet-title" className="arcade-title text-sm flex items-center gap-2">
              REWRITE MOMENT
              <GlossaryTooltip term="ball" position="bottom">
                <HelpIcon term="ball" label="WHAT IS A BALL/DELIVERY?" />
              </GlossaryTooltip>
            </h2>
            <button
              onClick={onCancel}
              className="btn-secondary px-3 py-2 text-sm"
              aria-label="CLOSE"
            >
              [X]
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Ball Context */}
            {ball && (
              <div className="p-4 rounded border-3 hover-lift animate-fade-in-up"
                   style={{
                     background: `linear-gradient(135deg, ${battingColors.primary}22 0%, ${battingColors.primary}00 100%)`,
                     borderColor: battingColors.primary
                   }}>
                <div className="flex items-center justify-between mb-2">
                  <GlossaryTooltip term="ball" position="top">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider cursor-help">BALL {ball.over}.{ball.ball}</span>
                  </GlossaryTooltip>
                  <span className="badge badge-cyan px-2 py-1 text-xs">
                    <GlossaryTooltip term="bowler" position="top">
                      {bowlerName}
                    </GlossaryTooltip>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <GlossaryTooltip term="batter" position="top">
                      <p className="text-xs text-gray-500 uppercase tracking-wider cursor-help">BATTER</p>
                    </GlossaryTooltip>
                    <p className="font-bold text-white text-sm">{batterName}</p>
                  </div>
                  <div className="w-10 h-10 rounded border-3 flex items-center justify-center text-white font-bold text-sm"
                       style={{
                         background: `linear-gradient(135deg, ${battingColors.primary}, ${battingColors.secondary})`,
                         borderColor: battingColors.dark
                       }}>
                    {batterName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span className="text-gray-500 uppercase tracking-wider">ORIGINAL:</span>
                  <span className="font-mono font-bold px-3 py-1 rounded border-2"
                        style={{
                          background: getOutcomeBgColor(ball, battingColors),
                          color: getOutcomeTextColor(ball, battingColors),
                          borderColor: getOutcomeBorderColor(ball, battingColors)
                        }}>
                    {getOutcomeLabel(ball)}
                  </span>
                </div>
              </div>
            )}

            {/* Edit Type Selector */}
            <div className="animate-fade-in-up">
              <label className="block text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider flex items-center gap-2">
                EDIT MODE
                <GlossaryTooltip term="over" position="top">
                  <HelpIcon term="over" label="WHAT DOES EDIT MODE MEAN?" />
                </GlossaryTooltip>
              </label>
              <div className="grid grid-cols-3 gap-3">
                {([
                  { type: 'change_ball' as EditType, label: 'CHANGE OUTCOME', desc: 'PICK NEW RESULT', icon: '✏️' },
                  { type: 'reprieve' as EditType, label: 'REPRIEVE', desc: 'SAVE BATTER', icon: '🛡️' },
                  { type: 'add_wicket' as EditType, label: 'ADD WICKET', desc: 'FORCE DISMISSAL', icon: '🎯' },
                ]).map(({ type, label, desc, icon }) => (
                  <button
                    key={type}
                    onClick={() => onEditTypeChange(type)}
                    className={`p-4 rounded border-3 text-left transition-all text-center hover-lift ${editType === type ? 'scale-105' : ''}`}
                    style={{
                      background: editType === type
                        ? 'linear-gradient(135deg, rgba(0,255,204,0.2) 0%, rgba(0,204,255,0.1) 100%)'
                        : 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                      borderColor: editType === type ? '#00ffcc' : '#333333',
                      boxShadow: editType === type ? '4px 4px 0 rgba(0,0,0,0.3), 0 0 20px rgba(0,255,204,0.2)' : '3px 3px 0 rgba(0,0,0,0.3)',
                    }}
                  >
                    <div className="text-2xl mb-1">{icon}</div>
                    <div className="font-bold text-neon-cyan text-sm uppercase tracking-wider">{label}</div>
                    <div className="text-[10px] text-gray-500 mt-1 uppercase tracking-wider">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Type-specific options */}
            {editType === 'change_ball' && (
              <div className="space-y-3 animate-fade-in-up">
                <label className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider flex items-center gap-2">
                  NEW OUTCOME
                  <GlossaryTooltip term="boundary" position="top">
                    <HelpIcon term="boundary" label="WHAT ARE THE POSSIBLE OUTCOMES?" />
                  </GlossaryTooltip>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {OUTCOMES.map(o => (
                    <GlossaryTooltip key={o.value} term={o.glossary} position="top">
                      <button
                        onClick={() => setNewOutcome(o.value)}
                        className={`p-3 rounded border-3 text-center transition-all font-mono text-sm hover-lift ${newOutcome === o.value ? 'scale-105' : ''}`}
                        title={o.desc}
                        style={{
                          background: newOutcome === o.value
                            ? 'linear-gradient(135deg, rgba(0,255,204,0.2) 0%, rgba(0,204,255,0.1) 100%)'
                            : 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                          borderColor: newOutcome === o.value ? '#00ffcc' : '#333333',
                          color: newOutcome === o.value ? '#00ffcc' : '#cccccc',
                          boxShadow: newOutcome === o.value ? '4px 4px 0 rgba(0,0,0,0.3), 0 0 20px rgba(0,255,204,0.2)' : '3px 3px 0 rgba(0,0,0,0.3)',
                        }}
                      >
                        <div className="font-bold text-xs">{o.label}</div>
                        <div className="text-[9px] text-gray-500 mt-1">{o.runs === 0 ? '0 RUNS' : o.runs === 1 ? '1 RUN' : o.runs + ' RUNS'}</div>
                      </button>
                    </GlossaryTooltip>
                  ))}
                </div>
              </div>
            )}

            {editType === 'reprieve' && (
              <GlossaryTooltip term="wicket" position="top">
                <div className="p-4 rounded border-3 hover-lift animate-fade-in-up"
                     style={{
                       background: 'linear-gradient(135deg, #2d1a00 0%, #3d2a00 100%)',
                       borderColor: '#cc9900'
                     }}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded border-3 flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg, #1a1a00 0%, #2d2d00 100%)', borderColor: '#cc9900' }}>
                      <svg className="w-5 h-5 text-neon-yellow" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-neon-yellow text-sm uppercase tracking-wider flex items-center gap-1">
                        REPRIEVE (SAVE BATTER)
                        <HelpIcon term="wicket" label="WHAT IS A WICKET?" />
                      </p>
                      <p className="text-yellow-300 text-xs mt-1">
                        {ball?.wicket
                          ? `✓ THIS BALL HAS A WICKET (${ball.player_out} OUT). THE BATTER WILL SURVIVE AND CONTINUE.`
                          : `⚠ THIS BALL DOESN'T HAVE A WICKET. REPRIEVE ONLY WORKS ON WICKET BALLS.`}
                      </p>
                    </div>
                  </div>
                </div>
              </GlossaryTooltip>
            )}

            {editType === 'add_wicket' && (
              <GlossaryTooltip term="wicket" position="top">
                <div className="p-4 rounded border-3 hover-lift animate-fade-in-up"
                     style={{
                       background: 'linear-gradient(135deg, #2d0000 0%, #3d0000 100%)',
                       borderColor: '#cc0044'
                     }}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded border-3 flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg, #2d0000 0%, #3d0000 100%)', borderColor: '#cc0044' }}>
                      <svg className="w-5 h-5 text-neon-magenta" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-neon-magenta text-sm uppercase tracking-wider flex items-center gap-1">
                        ADD WICKET (DISMISSAL)
                        <HelpIcon term="wicket" label="WHAT IS A WICKET/DISMISSAL?" />
                      </p>
                      <p className="text-red-300 text-xs mt-1">
                        {ball?.wicket
                          ? `⚠ THIS BALL ALREADY HAS A WICKET.`
                          : `CURRENT BATTER <strong className="text-white">${batterName}</strong> WILL BE DISMISSED. NEXT BATTER COMES IN.`}
                      </p>
                    </div>
                  </div>
                </div>
              </GlossaryTooltip>
            )}

            {/* Swap Player Button */}
            <button
              onClick={onSwapPlayer}
              className="w-full btn-arcade py-3 uppercase tracking-wider"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
              SWAP PLAYER INSTEAD
            </button>

            {/* Submit Button */}
            <div className="p-4 border-t sticky bottom-0 animate-fade-in-up"
                 style={{ borderColor: '#003322', background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)' }}>
              <button
                onClick={handleSubmit}
                disabled={!isValid()}
                className="w-full btn-primary py-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider"
              >
                APPLY & ADD TO LIST
              </button>
              <p className="text-[10px] text-gray-500 text-center mt-2 uppercase tracking-wider">
                YOUR EDIT WILL BE ADDED TO THE PENDING CHANGES LIST. ADD MORE EDITS, THEN RUN SIMULATION.
              </p>
            </div>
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

function getOutcomeBgColor(ball: BallData, battingColors: any): string {
  if (ball.wicket) return 'linear-gradient(135deg, #2d0000 0%, #3d0000 100%)';
  if (ball.outcome === 'wide' || ball.outcome === 'noball') return 'linear-gradient(135deg, #2d1a00 0%, #3d2a00 100%)';
  if (ball.total_runs === 4) return 'linear-gradient(135deg, #001a00 0%, #002a00 100%)';
  if (ball.total_runs === 6) return `linear-gradient(135deg, ${battingColors.dark}22 0%, ${battingColors.dark}44 100%)`;
  if (ball.total_runs > 0) return 'linear-gradient(135deg, #00001a 0%, #00002a 100%)';
  return 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)';
}

function getOutcomeTextColor(ball: BallData, battingColors: any): string {
  if (ball.wicket) return '#ff3366';
  if (ball.outcome === 'wide' || ball.outcome === 'noball') return '#ffcc00';
  if (ball.total_runs === 4) return '#00ff66';
  if (ball.total_runs === 6) return battingColors.light;
  if (ball.total_runs > 0) return '#00ccff';
  return '#555555';
}

function getOutcomeBorderColor(ball: BallData, battingColors: any): string {
  if (ball.wicket) return '#cc0044';
  if (ball.outcome === 'wide' || ball.outcome === 'noball') return '#cc9900';
  if (ball.total_runs === 4) return '#00cc44';
  if (ball.total_runs === 6) return battingColors.primary;
  if (ball.total_runs > 0) return '#0088cc';
  return '#333333';
}