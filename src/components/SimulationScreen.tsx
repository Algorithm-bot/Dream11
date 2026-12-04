import { useState, useCallback, useRef, useEffect } from 'react'
import { FullMatchData, Edit, SimProgress, SimResult, LeagueRates, PlayerData, PressureAdjustment } from '../types'
import { EditSelector } from './EditSelector'
import { RunAnimation } from './RunAnimation'

// Math.erf polyfill for environments that don't have it (ES2022 doesn't include erf)
const erf = (x: number): number => {
  // Abramowitz and Stegun approximation
  const sign = x < 0 ? -1 : 1
  x = Math.abs(x)
  const a1 = 0.254829592
  const a2 = -0.284496736
  const a3 = 1.421413741
  const a4 = -1.453152027
  const a5 = 1.061405429
  const p = 0.3275911
  const t = 1 / (1 + p * x)
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x)
  return sign * y
}

interface SimulationScreenProps {
  match: { match_id: string; team1: string; team2: string; target: number; winner: string; result: string }
  edit: Edit | null
  onEditSubmit: (edit: Edit) => void
  onComplete: (results: {
    baseline: SimResult
    counterfactual: SimResult
    swing: number
    pValue: number
    matchId: string
    edit: Edit
  }) => void
}

export function SimulationScreen({ match, edit, onEditSubmit, onComplete }: SimulationScreenProps) {
  const [matchData, setMatchData] = useState<FullMatchData | null>(null)
  const [leagueRates, setLeagueRates] = useState<LeagueRates | null>(null)
  const [playerRates, setPlayerRates] = useState<Map<string, PlayerData>>(new Map())
  const [pressureAdjustment, _setPressureAdjustment] = useState<PressureAdjustment>({ enabled: false, multipliers: { powerplay: {}, middle: {}, death: {} } })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showEditSelector, setShowEditSelector] = useState(!edit)
  const [simulating, setSimulating] = useState(false)
  const [simProgress, setSimProgress] = useState<SimProgress | null>(null)
  const [baselineResult, setBaselineResult] = useState<SimResult | null>(null)
  const [baselineTrajectories, setBaselineTrajectories] = useState<number[][]>([])
  const [counterfactualTrajectories, setCounterfactualTrajectories] = useState<number[][]>([])
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    loadData()
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate()
      }
    }
  }, [])

  async function loadData() {
    try {
      setLoading(true)
      const [matchRes, leagueRes, playersRes] = await Promise.all([
        fetch(`/data/matches/${match.match_id}.json`),
        fetch('/data/league.json'),
        fetch('/data/players.json'),
      ])

      if (!matchRes.ok || !leagueRes.ok || !playersRes.ok) {
        throw new Error('FAILED TO LOAD DATA')
      }

      const [matchData, leagueData, playersData] = await Promise.all([
        matchRes.json(),
        leagueRes.json(),
        playersRes.json(),
      ])

      setMatchData(matchData)
      setLeagueRates(leagueData)

      const playerMap = new Map<string, PlayerData>()
      for (const [id, data] of Object.entries(playersData)) {
        playerMap.set(id, data as PlayerData)
      }
      setPlayerRates(playerMap)
      setLoading(false)
    } catch (e) {
      setError('FAILED TO LOAD MATCH DATA. PLEASE TRY AGAIN.')
      setLoading(false)
    }
  }

  const handleEditSelect = useCallback((newEdit: Edit) => {
    onEditSubmit(newEdit)
    setShowEditSelector(false)
  }, [onEditSubmit])

  const handleSimulationComplete = useCallback((results: { baseline: SimResult; counterfactual: SimResult }) => {
    const swing = results.counterfactual.winProb - results.baseline.winProb
    // Simple p-value approximation using normal approximation
    const n = 5000
    const p1 = results.baseline.winProb
    const p2 = results.counterfactual.winProb
    const se = Math.sqrt(p1 * (1 - p1) / n + p2 * (1 - p2) / n)
    const z = Math.abs(swing) / se
    const pValue = 2 * (1 - 0.5 * (1 + erf(z / Math.sqrt(2))))

    onComplete({
      baseline: results.baseline,
      counterfactual: results.counterfactual,
      swing,
      pValue,
      matchId: match.match_id,
      edit: edit!,
    })
    setSimulating(false)
  }, [match.match_id, edit, onComplete])

  const handleProgress = useCallback((progress: SimProgress) => {
    setSimProgress(progress)
  }, [])

  const startSimulation = useCallback(() => {
    if (!matchData || !leagueRates || !edit) return

    setSimulating(true)
    setSimProgress({ completed: 0, total: 10000, currentWinProb: 0 })
    setBaselineTrajectories([])
    setCounterfactualTrajectories([])

    // Initialize Web Worker
    if (workerRef.current) {
      workerRef.current.terminate()
    }
    workerRef.current = new Worker(new URL('../workers/simWorker.ts', import.meta.url), { type: 'module' })

    workerRef.current.onmessage = (event) => {
      const { type, payload } = event.data
      if (type === 'progress') {
        handleProgress(payload)
      } else if (type === 'result') {
        if (!baselineResult) {
          setBaselineResult(payload)
          setBaselineTrajectories(payload.trajectories || [])
          // Run counterfactual
          workerRef.current!.postMessage({
            type: 'simulate',
            payload: {
              matchData,
              leagueRates,
              playerRates: Object.fromEntries(playerRates),
              pressureAdjustment,
              config: { nSims: 5000, seed: Date.now(), calibrationShrinkage: 0.15 },
              edit,
            },
          })
        } else {
          setCounterfactualTrajectories(payload.trajectories || [])
          handleSimulationComplete({ baseline: baselineResult, counterfactual: payload })
        }
      } else if (type === 'error') {
        setError(payload.message)
        setSimulating(false)
      }
    }

    workerRef.current.postMessage({
      type: 'simulate',
      payload: {
        matchData,
        leagueRates,
        playerRates: Object.fromEntries(playerRates),
        pressureAdjustment,
        config: { nSims: 5000, seed: Date.now(), calibrationShrinkage: 0.15 },
        edit: undefined, // Baseline first
      },
    })
  }, [matchData, leagueRates, playerRates, pressureAdjustment, edit, baselineResult, handleProgress, handleSimulationComplete])

  useEffect(() => {
    if (edit && !simulating && !baselineResult) {
      startSimulation()
    }
  }, [edit, startSimulation, simulating, baselineResult])

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] animate-fade-in-down">
        <div className="relative mb-6">
          <div className="w-16 h-16 rounded border-4 border-neon-cyan/30 border-t-neon-cyan animate-pixel-spin" />
          <div className="absolute inset-0 w-16 h-16 rounded border-4 border-neon-magenta/30 border-t-neon-magenta animate-pixel-spin" style={{ animationDirection: 'reverse', animationDuration: '2s' }} />
        </div>
        <p className="arcade-title text-sm animate-pixel-pulse">LOADING MATCH DATA...</p>
        <p className="sr-only">Loading match data...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-12 card animate-fade-in-up" style={{ borderColor: '#cc0044' }}>
        <p className="text-neon-magenta mb-4 text-lg">{error}</p>
        <button onClick={loadData} className="btn-danger">[RETRY]</button>
      </div>
    )
  }

  if (!matchData) {
    return null
  }

  const legalBalls = matchData.balls.filter(b => b.outcome !== 'wide' && b.outcome !== 'noball').length

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Match Header */}
      <div className="card p-5 hover-lift" style={{ borderColor: '#003322' }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="arcade-title text-sm mb-1">{match.team1} VS {match.team2}</h1>
            <p className="text-gray-300 text-sm uppercase tracking-wider">
              TARGET: <span className="font-mono text-neon-cyan font-bold text-base">{match.target}</span>
              {' '}•{' '}
              {match.winner === match.team2 ? (
                <span className="text-neon-green font-bold">{match.team2} WON</span>
              ) : (
                <span className="text-neon-magenta font-bold">{match.team1} WON</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-gray-400 font-mono uppercase tracking-wider">
            <span>{legalBalls} LEGAL BALLS</span>
            <span>{match.result}</span>
          </div>
        </div>
      </div>

      {/* Edit Selector or Current Edit */}
      {showEditSelector || !edit ? (
        <EditSelector
          matchData={matchData}
          onSelect={handleEditSelect}
          onCancel={() => setShowEditSelector(false)}
        />
      ) : (
        <CurrentEditDisplay
          edit={edit}
          matchData={matchData}
          onChange={() => setShowEditSelector(true)}
        />
      )}

      {/* Simulation Progress with RunAnimation */}
      {(simulating || baselineResult) && (
        <SimulationProgress
          progress={simProgress}
          baselineResult={baselineResult}
          simulating={simulating}
          phase={baselineResult ? 'counterfactual' : 'baseline'}
          trajectories={baselineResult ? counterfactualTrajectories : baselineTrajectories}
          target={match.target}
          baselineWinProb={baselineResult?.winProb}
          counterfactualWinProb={baselineResult && counterfactualTrajectories.length > 0 ? 0 : undefined}
          isComplete={!simulating && !!baselineResult && counterfactualTrajectories.length > 0}
        />
      )}

      {/* Run Button */}
      {edit && !simulating && !baselineResult && (
        <div className="text-center animate-fade-in-up">
          <button
            onClick={startSimulation}
            className="btn-primary px-8 py-4 text-lg disabled:opacity-50"
            disabled={simulating}
          >
            RUN SIMULATION (5,000 ITERATIONS)
          </button>
          <p className="text-xs text-gray-500 mt-2 uppercase tracking-wider">RUNS IN BACKGROUND. TAKES ~10-15 SECONDS.</p>
        </div>
      )}
    </div>
  )
}

interface CurrentEditDisplayProps {
  edit: Edit
  matchData: FullMatchData
  onChange: () => void
}

function CurrentEditDisplay({ edit, matchData, onChange }: CurrentEditDisplayProps) {
  const ball = matchData.balls[edit.ballIndex]
  const batterName = ball?.batter || 'UNKNOWN'

  const getEditDescription = () => {
    switch (edit.type) {
      case 'change_ball':
        return `CHANGE BALL ${edit.ballIndex + 1} (${batterName} VS ${ball?.bowler}) OUTCOME TO ${edit.newOutcome?.toUpperCase()}`
      case 'reprieve':
        return `REPRIEVE ${batterName} ON BALL ${edit.ballIndex + 1} (TURN WICKET INTO DOT)`
      case 'add_wicket':
        return `ADD WICKET ON BALL ${edit.ballIndex + 1} (${batterName} DISMISSED)`
      case 'swap_player':
        return `SWAP ${batterName} FOR ANOTHER PLAYER ON BALL ${edit.ballIndex + 1}`
      default:
        return 'UNKNOWN EDIT'
    }
  }

  return (
    <div className="card p-5 hover-lift animate-fade-in-up"
         style={{
           background: 'linear-gradient(135deg, #00001a 0%, #000033 100%)',
           borderColor: '#0088cc',
           borderWidth: '3px'
         }}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="badge badge-cyan px-3 py-1 text-xs">
              {edit.type.replace('_', ' ').toUpperCase()}
            </span>
            <button
              onClick={onChange}
              className="btn-secondary px-3 py-1 text-xs"
            >
              [CHANGE]
            </button>
          </div>
          <p className="text-gray-300 text-sm font-mono uppercase tracking-wider">{getEditDescription()}</p>
          {ball && (
            <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">
              ORIGINAL: {ball.outcome?.toUpperCase()} ({ball.batter_runs} RUNS, {ball.wicket ? 'W' : 'NO WICKET'})
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

interface SimulationProgressProps {
  progress: SimProgress | null
  baselineResult: SimResult | null
  simulating: boolean
  phase: 'baseline' | 'counterfactual'
  trajectories: number[][]
  target: number
  baselineWinProb?: number
  counterfactualWinProb?: number
  isComplete: boolean
}

function SimulationProgress({ baselineResult, simulating, phase, trajectories, target, baselineWinProb, counterfactualWinProb, isComplete }: SimulationProgressProps) {
  return (
    <div className="card p-5 hover-lift animate-fade-in-up" style={{ borderColor: '#003322' }}>
      <RunAnimation
        trajectories={trajectories}
        target={target}
        phase={phase}
        baselineWinProb={baselineWinProb}
        counterfactualWinProb={counterfactualWinProb}
        isComplete={isComplete}
      />

      {baselineResult && (
        <div className="flex items-center justify-between text-xs font-mono mt-4 pt-4" style={{ borderColor: '#003322' }}>
          <div className="flex items-center gap-4">
            <span className="text-gray-400 uppercase tracking-wider">BASELINE WIN PROB:</span>
            <span className="font-bold text-2xl text-neon-cyan">
              {(baselineResult.winProb * 100).toFixed(1)}%
            </span>
          </div>
          {simulating && (
            <span className="text-neon-magenta animate-pixel-pulse uppercase tracking-wider">SIMULATING COUNTERFACTUAL...</span>
          )}
        </div>
      )}
    </div>
  )
}