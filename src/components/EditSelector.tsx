import { useState } from 'react'
import { FullMatchData, BallData, Edit, EditType } from '../types'
import { getTeamColors } from '../lib/teamColors'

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
    { value: 'dot', label: 'Dot (0)', runs: 0, desc: 'No runs scored' },
    { value: '1', label: '1 Run', runs: 1, desc: 'Single run' },
    { value: '2', label: '2 Runs', runs: 2, desc: 'Two runs' },
    { value: '3', label: '3 Runs', runs: 3, desc: 'Three runs (rare)' },
    { value: '4', label: 'Four', runs: 4, desc: 'Boundary (bounces first)' },
    { value: '6', label: 'Six', runs: 6, desc: 'Boundary (on the full)' },
    { value: 'wicket', label: 'Wicket', runs: 0, desc: 'Batter gets out' },
    { value: 'wide', label: 'Wide', runs: 1, desc: 'Ball too wide - 1 run + re-bowl' },
    { value: 'noball', label: 'No-ball', runs: 1, desc: 'Illegal delivery - 1 run + free hit' },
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
    <div className="card-elevated p-5 animate-fade-in-up">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-subheading font-bold text-primary">Choose Your Edit</h2>
        <button onClick={onCancel} className="btn-ghost p-2" aria-label="Close">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Edit Type Selector */}
      <div className="mb-5 animate-fade-in-up">
        <label className="block text-caption font-semibold text-muted mb-3 uppercase tracking-wider">
          Edit Mode
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([
            { type: 'change_ball' as EditType, label: 'Change Outcome', desc: 'Pick new result', icon: '✏️' },
            { type: 'reprieve' as EditType, label: 'Reprieve', desc: 'Save batter', icon: '🛡️' },
            { type: 'add_wicket' as EditType, label: 'Add Wicket', desc: 'Force dismissal', icon: '🎯' },
            { type: 'swap_player' as EditType, label: 'Swap Player', desc: 'Change batter', icon: '🔄' },
          ]).map(({ type, label, desc, icon }) => (
            <button
              key={type}
              onClick={() => setEditType(type)}
              className={`card-interactive p-4 text-left transition-all text-center hover-lift ${editType === type ? 'ring-2 ring-primary' : ''}`}
            >
              <div className="text-2xl mb-1">{icon}</div>
              <div className="font-semibold text-primary text-sm uppercase tracking-wider">{label}</div>
              <div className="text-caption text-muted mt-1 uppercase tracking-wider">{desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Ball Selector */}
      <div className="mb-5 animate-fade-in-up">
        <label className="block text-caption font-semibold text-muted mb-3 uppercase tracking-wider">
          Select Ball (Legal Ball #{ballIndex + 1} of {balls.length})
        </label>
        <div className="relative">
          <input
            type="range"
            min="0"
            max={balls.length - 1}
            value={ballIndex}
            onChange={e => setBallIndex(parseInt(e.target.value))}
            className="slider"
            aria-label="Select ball number"
          />
          <div className="flex justify-between text-caption text-muted font-mono mt-1">
            <span>Ball 1</span>
            <span>Ball {balls.length}</span>
          </div>
        </div>

        {/* Ball preview */}
        <BallPreview ball={balls[ballIndex]} matchData={matchData} />
      </div>

      {/* Type-specific options */}
      <div className="mb-5 animate-fade-in-up">
        {editType === 'change_ball' && (
          <div>
            <label className="block text-caption font-semibold text-muted mb-3 uppercase tracking-wider">
              New Outcome
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {OUTCOMES.map(o => (
                <button
                  key={o.value}
                  onClick={() => setNewOutcome(o.value)}
                  className={`card-interactive p-3 text-center transition-all font-mono text-xs hover-lift ${newOutcome === o.value ? 'ring-2 ring-primary' : ''}`}
                  title={o.desc}
                >
                  <div className="font-semibold text-sm">{o.label}</div>
                  <div className="text-caption text-muted mt-1">{o.runs === 0 ? '0 runs' : o.runs === 1 ? '1 run' : o.runs + ' runs'}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {editType === 'swap_player' && (
          <div>
            <label className="block text-caption font-semibold text-muted mb-3 uppercase tracking-wider">
              Replace With
            </label>
            <select
              value={replacementPlayerId}
              onChange={e => setReplacementPlayerId(e.target.value)}
              className="input"
            >
              <option value="">Select a player...</option>
              {availableReplacements.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <p className="text-caption text-muted mt-2 uppercase tracking-wider">
              Current batter: <span className="font-semibold text-primary">{currentBatter || 'Unknown'}</span>
            </p>
          </div>
        )}

        {editType === 'reprieve' && (
          <div className="alert-warning hover-lift">
            <p className="text-caption text-warning">
              This will turn a wicket on the selected ball into a dot ball (batter survives).
            </p>
            {balls[ballIndex]?.wicket ? (
              <p className="text-sm font-semibold text-warning mt-2 uppercase tracking-wider">
                ✓ Ball {ballIndex + 1} has a wicket ({balls[ballIndex]?.player_out})
              </p>
            ) : (
              <p className="text-sm text-muted mt-2 uppercase tracking-wider">
                ⚠ Ball {ballIndex + 1} doesn't have a wicket. Reprieve will have no effect.
              </p>
            )}
          </div>
        )}

        {editType === 'add_wicket' && (
          <div className="alert-error hover-lift">
            <p className="text-caption text-error">
              This will add a wicket on the selected ball (batter dismissed).
            </p>
            {balls[ballIndex]?.wicket ? (
              <p className="text-sm font-semibold text-error mt-2 uppercase tracking-wider">
                ⚠ Ball {ballIndex + 1} already has a wicket.
              </p>
            ) : (
              <p className="text-sm text-muted mt-2 uppercase tracking-wider">
                Current batter: <span className="font-semibold text-primary">{currentBatter || 'Unknown'}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Submit Button */}
      <button
        onClick={handleSubmit}
        disabled={!isValid()}
        className="w-full btn-primary py-3 text-base disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Apply Edit & Simulate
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
    <div className="card mt-4 p-4 hover-lift animate-fade-in-up border-l-4" style={{ borderColor: battingColors.primary }}>
      <div className="grid grid-cols-4 gap-4 text-center">
        <div>
          <div className="font-semibold text-primary font-mono text-lg">{ball.over}.{ball.ball}</div>
          <div className="text-caption text-muted uppercase tracking-wider">Over.Ball</div>
        </div>
        <div>
          <div className="font-medium text-primary text-sm truncate">{ball.batter}</div>
          <div className="text-caption text-muted uppercase tracking-wider">Batter</div>
        </div>
        <div>
          <div className="font-medium text-primary text-sm truncate">{ball.bowler}</div>
          <div className="text-caption text-muted uppercase tracking-wider">Bowler</div>
        </div>
        <div>
          <div className={`text-2xl font-bold font-mono ${
            isWicket ? 'text-error' : runs >= 4 ? 'text-success' : runs > 0 ? 'text-primary' : 'text-muted'
          }`}>
            {isWicket ? 'W' : runs === 0 ? '•' : runs}
          </div>
          <div className="text-caption text-muted uppercase tracking-wider">{isWicket ? 'Wicket' : runs === 0 ? 'Dot' : `${runs} run${runs !== 1 ? 's' : ''}`}</div>
        </div>
      </div>
      <div className="mt-2 text-caption text-muted font-mono uppercase tracking-wider">
        Runs so far: {matchData.balls.slice(0, matchData.balls.indexOf(ball) + 1).reduce((sum, b) => sum + b.total_runs, 0)} / {matchData.target}
        {' '}•{' '}
        Wickets: {matchData.balls.slice(0, matchData.balls.indexOf(ball) + 1).filter(b => b.wicket).length}
      </div>
    </div>
  )
}