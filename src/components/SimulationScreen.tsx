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
  const [playerRates, setPlayerRates] = useState<Map<string, any>>(new Map());
  const [pressureAdjustment, _setPressureAdjustment] = useState<PressureAdjustment>({ enabled: false, multipliers: { powerplay: {}, middle: {}, death: {} } })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showEditSelector, setShowEditSelector] = useState(!edit)
  const [simulating, setSimulating] = useState(false)
  const [simProgress, setSimProgress] = useState<SimProgress | null>(null)
  const [baselineResult, setBaselineResult] = useState<SimResult | null>(null)
  const [baselineTrajectories, setBaselineTrajectories] = useState<number[][]>([])
  const [counterfactualTrajectories, setCounterfactualTrajectories] = useState<number[][]>([])
  const [gifFinished, setGifFinished] = useState(false)
  const [pendingResults, setPendingResults] = useState<{ baseline: SimResult; counterfactual: SimResult } | null>(null)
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

  // Wait until BOTH simulation and full GIF playthrough are complete
  useEffect(() => {
    if (pendingResults && gifFinished) {
      handleSimulationComplete(pendingResults)
    }
  }, [pendingResults, gifFinished, handleSimulationComplete])

  const handleProgress = useCallback((progress: SimProgress) => {
    setSimProgress(progress)
  }, [])

  const startSimulation = useCallback(() => {
    if (!matchData || !leagueRates || !edit) return

    setSimulating(true)
    setSimProgress({ completed: 0, total: 10000, currentWinProb: 0 })
    setBaselineTrajectories([])
    setCounterfactualTrajectories([])
    setGifFinished(false)
    setPendingResults(null)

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
          setPendingResults({ baseline: baselineResult, counterfactual: payload })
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
        edit: undefined,
      },
    })
  }, [matchData, leagueRates, playerRates, pressureAdjustment, edit, baselineResult, handleProgress])

  useEffect(() => {
    if (edit && !simulating && !baselineResult) {
      startSimulation()
    }
  }, [edit, startSimulation, simulating, baselineResult])

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] animate-fade-in-down">
        <div className="loader" role="status" aria-label="Loading match data" />
        <p className="text-body text-muted mt-4">Loading match data...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-12 card card-elevated animate-fade-in-up" style={{ borderColor: 'var(--color-error)' }}>
        <p className="text-error mb-4 text-heading">{error}</p>
        <button onClick={loadData} className="btn-danger">Retry</button>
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
      <div className="card card-elevated p-5 card-interactive">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-heading font-bold mb-1 font-brand">{match.team1} vs {match.team2}</h1>
            <p className="text-body text-secondary uppercase tracking-wider font-brand">
              TARGET: <span className="font-mono text-primary font-bold text-base">{match.target}</span>
              {' '}•{' '}
              {match.winner === match.team2 ? (
                <span className="text-success font-bold">{match.team2} won</span>
              ) : (
                <span className="text-error font-bold">{match.team1} won</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-4 text-caption text-muted font-mono uppercase tracking-wider font-brand">
            <span>{legalBalls} legal balls</span>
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
          phase={pendingResults ? 'done' : baselineResult ? 'counterfactual' : 'baseline'}
          trajectories={baselineResult ? counterfactualTrajectories : baselineTrajectories}
          target={match.target}
          baselineWinProb={baselineResult?.winProb}
          counterfactualWinProb={baselineResult && counterfactualTrajectories.length > 0 ? 0 : undefined}
          isComplete={!!pendingResults}
          onGifComplete={() => setGifFinished(true)}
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
            Run Simulation (5,000 iterations)
          </button>
          <p className="text-caption text-muted mt-2 uppercase tracking-wider font-brand">Runs in background. Takes ~10-15 seconds.</p>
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
        return `Change ball ${edit.ballIndex + 1} (${batterName} vs ${ball?.bowler}) outcome to ${edit.newOutcome?.toUpperCase()}`
      case 'reprieve':
        return `Reprieve ${batterName} on ball ${edit.ballIndex + 1} (turn wicket into dot)`
      case 'add_wicket':
        return `Add wicket on ball ${edit.ballIndex + 1} (${batterName} dismissed)`
      case 'swap_player':
        return `Swap ${batterName} for another player on ball ${edit.ballIndex + 1}`
      default:
        return 'Unknown edit'
    }
  }

  return (
    <div className="card card-elevated p-5 card-interactive animate-fade-in-up" style={{ borderColor: 'var(--color-primary)', borderWidth: '2px' }}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="badge badge-primary px-3 py-1 text-xs font-brand">
              {edit.type.replace('_', ' ').toUpperCase()}
            </span>
            <button
              onClick={onChange}
              className="btn-secondary px-3 py-1 text-xs"
            >
              Change
            </button>
          </div>
          <p className="text-body text-secondary font-mono uppercase tracking-wider">{getEditDescription()}</p>
          {ball && (
            <p className="text-caption text-muted mt-1 uppercase tracking-wider font-brand">
              Original: {ball.outcome?.toUpperCase()} ({ball.batter_runs} runs, {ball.wicket ? 'W' : 'no wicket'})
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
  phase: 'baseline' | 'counterfactual' | 'done'
  trajectories: number[][]
  target: number
  baselineWinProb?: number
  counterfactualWinProb?: number
  isComplete: boolean
  onGifComplete?: () => void
}

function SimulationProgress({
  baselineResult,
  simulating,
  phase,
  trajectories,
  target,
  baselineWinProb,
  counterfactualWinProb,
  isComplete,
  onGifComplete,
}: SimulationProgressProps) {
  return (
    <div className="card card-elevated p-5 card-interactive animate-fade-in-up">
      <RunAnimation
        trajectories={trajectories}
        target={target}
        phase={phase}
        baselineWinProb={baselineWinProb}
        counterfactualWinProb={counterfactualWinProb}
        isComplete={isComplete}
        onGifComplete={onGifComplete}
      />

      {baselineResult && (
        <div className="flex items-center justify-between text-caption font-mono mt-4 pt-4 border-t border-[var(--color-border)]">
          <div className="flex items-center gap-4">
            <span className="text-muted uppercase tracking-wider font-brand">Baseline win prob:</span>
            <span className="font-bold text-2xl text-primary">
              {(baselineResult.winProb * 100).toFixed(1)}%
            </span>
          </div>
          {simulating && (
            <span className="text-error animate-pixel-pulse uppercase tracking-wider font-brand">Simulating counterfactual...</span>
          )}
        </div>
      )}
    </div>
  )
}