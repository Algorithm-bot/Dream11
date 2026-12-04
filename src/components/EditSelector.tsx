import { useState } from 'react'
import { FullMatchData, BallData, Edit, EditType } from '../types'
import { getTeamColors } from '../lib/teamColors'
import { GlossaryTooltip, HelpIcon } from './GlossaryTooltip'

interface EditSelectorProps {
  matchData: FullMatchData
  onSelect: (edit: Edit) => void
  onCancel: () => void
}

export function EditSelector({ matchData, onSelect, onCancel }: EditSelectorProps) {
  const [editType, setEditType] = useState<EditType>('change_ball')
  const [ballIndex, setBallIndex] = useState(0)
  const [newOutcome, setNewOutcome] = useState('dot')
  const [replacementPlayerId, setReplacementPlayerId] = useState('')

  const balls = matchData.balls

  const battingTeamPlayers = matchData.batting_order
  const currentBatter = balls[ballIndex]?.batter
  const availableReplacements = battingTeamPlayers.filter(p => p !== currentBatter)

  const OUTCOMES = [
    { value: 'dot', label: 'DOT (0)', runs: 0, desc: 'NO RUNS SCORED', glossary: 'dotBall' },
    { value: '1', label: '1 RUN', runs: 1, desc: 'SINGLE RUN', glossary: 'run' },
    { value: '2', label: '2 RUNS', runs: 2, desc: 'TWO RUNS', glossary: 'run' },
    { value: '3', label: '3 RUNS', runs: 3, desc: 'THREE RUNS (RARE)', glossary: 'run' },
    { value: '4', label: 'FOUR', runs: 4, desc: 'BOUNDARY (BOUNCES FIRST)', glossary: 'boundary' },
    { value: '6', label: 'SIX', runs: 6, desc: 'BOUNDARY (ON THE FULL)', glossary: 'boundary' },
    { value: 'wicket', label: 'WICKET', runs: 0, desc: 'BATTER GETS OUT', glossary: 'wicket' },
    { value: 'wide', label: 'WIDE', runs: 1, desc: 'BALL TOO WIDE - 1 RUN + RE-BOWL', glossary: 'wide' },
    { value: 'noball', label: 'NO-BALL', runs: 1, desc: 'ILLEGAL DELIVERY - 1 RUN + FREE HIT', glossary: 'noBall' },
  ]

  const handleSubmit = () => {
    const edit: Edit = {
      type: editType,
      ballIndex,
    }

    if (editType === 'change_ball') {
      edit.newOutcome = newOutcome
    } else if (editType === 'swap_player') {
      edit.replacementPlayerId = replacementPlayerId
    }

    onSelect(edit)
  }

  const isValid = () => {
    if (ballIndex < 0 || ballIndex >= balls.length) return false
    if (editType === 'change_ball' && !newOutcome) return false
    if (editType === 'swap_player' && !replacementPlayerId) return false
    if (editType === 'reprieve' && !balls[ballIndex]?.wicket) return false
    return true
  }

  return (
    <div className="card p-5 animate-fade-in-up" style={{ borderColor: '#003322' }}>
      <div className="flex items-center justify-between mb-6">
        <h2 className="arcade-title text-sm">CHOOSE YOUR EDIT</h2>
        <button onClick={onCancel} className="btn-secondary px-3 py-1 text-xs">
          [X]
        </button>
      </div>

      {/* Edit Type Selector */}
      <div className="mb-5 animate-fade-in-up">
        <label className="block text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider flex items-center gap-2">
          EDIT MODE
          <GlossaryTooltip term="over" position="top">
            <HelpIcon term="over" label="WHAT DOES EDIT MODE MEAN?" />
          </GlossaryTooltip>
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([
            { type: 'change_ball' as EditType, label: 'CHANGE OUTCOME', desc: 'PICK NEW RESULT', icon: '✏️' },
            { type: 'reprieve' as EditType, label: 'REPRIEVE', desc: 'SAVE BATTER', icon: '🛡️' },
            { type: 'add_wicket' as EditType, label: 'ADD WICKET', desc: 'FORCE DISMISSAL', icon: '🎯' },
            { type: 'swap_player' as EditType, label: 'SWAP PLAYER', desc: 'CHANGE BATTER', icon: '🔄' },
          ]).map(({ type, label, desc, icon }) => (
            <button
              key={type}
              onClick={() => setEditType(type)}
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
              <div className="font-bold text-neon-cyan text-xs uppercase tracking-wider">{label}</div>
              <div className="text-[9px] text-gray-500 mt-1 uppercase tracking-wider">{desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Ball Selector */}
      <div className="mb-5 animate-fade-in-up">
        <GlossaryTooltip term="ball" position="top">
          <label className="block text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider cursor-help flex items-center gap-2">
            SELECT BALL (LEGAL BALL #{ballIndex + 1} OF {balls.length})
            <HelpIcon term="ball" label="WHAT IS A BALL/DELIVERY?" />
          </label>
        </GlossaryTooltip>
        <div className="relative">
          <input
            type="range"
            min="0"
            max={balls.length - 1}
            value={ballIndex}
            onChange={e => setBallIndex(parseInt(e.target.value))}
            className="w-full h-3 appearance-none cursor-pointer rounded"
            aria-label="Select ball number"
            style={{
              background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
              border: '2px solid #003322'
            }}
          />
          <div className="flex justify-between text-[9px] text-gray-500 font-mono uppercase tracking-wider mt-1">
            <span>BALL 1</span>
            <span>BALL {balls.length}</span>
          </div>
        </div>

        {/* Ball preview */}
        <BallPreview ball={balls[ballIndex]} matchData={matchData} />
      </div>

      {/* Type-specific options */}
      <div className="mb-5 animate-fade-in-up">
        {editType === 'change_ball' && (
          <div>
            <label className="block text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider flex items-center gap-2">
              NEW OUTCOME
              <GlossaryTooltip term="boundary" position="top">
                <HelpIcon term="boundary" label="WHAT ARE THE POSSIBLE OUTCOMES?" />
              </GlossaryTooltip>
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {OUTCOMES.map(o => (
                <GlossaryTooltip key={o.value} term={o.glossary} position="top">
                  <button
                    onClick={() => setNewOutcome(o.value)}
                    className={`p-3 rounded border-3 text-center transition-all font-mono text-xs hover-lift ${newOutcome === o.value ? 'scale-105' : ''}`}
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
                    <div className="text-[8px] text-gray-500 mt-1">{o.runs === 0 ? '0 RUNS' : o.runs === 1 ? '1 RUN' : o.runs + ' RUNS'}</div>
                  </button>
                </GlossaryTooltip>
              ))}
            </div>
          </div>
        )}

        {editType === 'swap_player' && (
          <div>
            <label className="block text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider flex items-center gap-2">
              REPLACE WITH
              <GlossaryTooltip term="batter" position="top">
                <HelpIcon term="batter" label="WHAT IS A BATTER?" />
              </GlossaryTooltip>
            </label>
            <select
              value={replacementPlayerId}
              onChange={e => setReplacementPlayerId(e.target.value)}
              className="input"
              style={{
                background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                borderColor: '#003322',
                color: '#00ffcc'
              }}
            >
              <option value="">SELECT A PLAYER...</option>
              {availableReplacements.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <p className="text-[10px] text-gray-500 mt-2 uppercase tracking-wider">
              CURRENT BATTER: <span className="font-bold text-white">{currentBatter || 'UNKNOWN'}</span>
            </p>
          </div>
        )}

        {editType === 'reprieve' && (
          <GlossaryTooltip term="wicket" position="top">
            <div className="p-4 rounded border-3 hover-lift"
                 style={{
                   background: 'linear-gradient(135deg, #2d1a00 0%, #3d2a00 100%)',
                   borderColor: '#cc9900'
                 }}>
              <p className="text-yellow-300 text-xs uppercase tracking-wider">
                THIS WILL TURN A WICKET ON THE SELECTED BALL INTO A DOT BALL (BATTER SURVIVES).
              </p>
              {balls[ballIndex]?.wicket ? (
                <p className="text-neon-yellow text-xs mt-2 font-bold uppercase tracking-wider">
                  ✓ BALL {ballIndex + 1} HAS A WICKET ({balls[ballIndex]?.player_out})
                </p>
              ) : (
                <p className="text-yellow-400 text-xs mt-2 uppercase tracking-wider">
                  ⚠ BALL {ballIndex + 1} DOESN'T HAVE A WICKET. REPRIEVE WILL HAVE NO EFFECT.
                </p>
              )}
            </div>
          </GlossaryTooltip>
        )}

        {editType === 'add_wicket' && (
          <GlossaryTooltip term="wicket" position="top">
            <div className="p-4 rounded border-3 hover-lift"
                 style={{
                   background: 'linear-gradient(135deg, #2d0000 0%, #3d0000 100%)',
                   borderColor: '#cc0044'
                 }}>
              <p className="text-red-300 text-xs uppercase tracking-wider">
                THIS WILL ADD A WICKET ON THE SELECTED BALL (BATTER DISMISSED).
              </p>
              {balls[ballIndex]?.wicket ? (
                <p className="text-neon-magenta text-xs mt-2 font-bold uppercase tracking-wider">
                  ⚠ BALL {ballIndex + 1} ALREADY HAS A WICKET.
                </p>
              ) : (
                <p className="text-red-400 text-xs mt-2 uppercase tracking-wider">
                  CURRENT BATTER: <span className="font-bold text-white">{currentBatter || 'UNKNOWN'}</span>
                </p>
              )}
            </div>
          </GlossaryTooltip>
        )}
      </div>

      {/* Submit Button */}
      <button
        onClick={handleSubmit}
        disabled={!isValid()}
        className="w-full btn-primary py-4 text-lg disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider"
      >
        APPLY EDIT & SIMULATE
      </button>
    </div>
  )
}

function BallPreview({ ball, matchData }: { ball: BallData | undefined; matchData: FullMatchData }) {
  if (!ball) return null

  const isWicket = ball.wicket
  const runs = ball.total_runs
  const battingColors = getTeamColors(matchData.team2)

  return (
    <div className="mt-4 p-4 rounded border-3 animate-fade-in-up"
         style={{
           background: `linear-gradient(135deg, ${battingColors.primary}11 0%, ${battingColors.primary}00 100%)`,
           borderColor: battingColors.primary
         }}>
      <div className="grid grid-cols-4 gap-4 text-center">
        <div>
          <div className="font-bold text-white font-mono text-lg">{ball.over}.{ball.ball}</div>
          <div className="text-[9px] text-gray-500 uppercase tracking-wider">OVER.BALL</div>
        </div>
        <div>
          <div className="font-medium text-white text-sm truncate">{ball.batter}</div>
          <div className="text-[9px] text-gray-500 uppercase tracking-wider">BATTER</div>
        </div>
        <div>
          <div className="font-medium text-white text-sm truncate">{ball.bowler}</div>
          <div className="text-[9px] text-gray-500 uppercase tracking-wider">BOWLER</div>
        </div>
        <div>
          <div className={`text-2xl font-bold ${isWicket ? 'text-neon-magenta' : runs >= 4 ? 'text-neon-green' : runs > 0 ? 'text-neon-cyan' : 'text-gray-500'}`}>
            {isWicket ? 'W' : runs === 0 ? '•' : runs}
          </div>
          <div className="text-[9px] text-gray-500 uppercase tracking-wider">{isWicket ? 'WICKET' : runs === 0 ? 'DOT' : `${runs} RUN${runs !== 1 ? 'S' : ''}`}</div>
        </div>
      </div>
      <div className="mt-2 text-xs text-gray-400 font-mono uppercase tracking-wider">
        RUNS SO FAR: {matchData.balls.slice(0, matchData.balls.indexOf(ball) + 1).reduce((sum, b) => sum + b.total_runs, 0)} / {matchData.target}
        {' '}•{' '}
        WICKETS: {matchData.balls.slice(0, matchData.balls.indexOf(ball) + 1).filter(b => b.wicket).length}
      </div>
    </div>
  )
}