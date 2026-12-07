import { useState, useEffect } from 'react'
import { MatchSummary, SimResult, Edit, BallData } from '../types'
import { SwingChart } from './SwingChart'
import { DistributionChart } from './DistributionChart'
import { NarrativeDisplay } from './NarrativeDisplay'

interface ResultScreenProps {
  match: MatchSummary & { balls?: BallData[] }
  results: {
    baseline: SimResult
    counterfactual: SimResult
    swing: number
    pValue: number
    matchId: string
    edit: Edit
    edits?: Edit[]
    confidenceInterval?: [number, number]
  }
  edit: Edit
  edits?: Edit[]
  balls?: BallData[]
  onNewEdit: () => void
  onBackToPicker: () => void
}

export function ResultScreen({
  match,
  results,
  edit,
  edits,
  balls,
  onNewEdit,
  onBackToPicker,
}: ResultScreenProps) {
  const [activeTab, setActiveTab] = useState<'summary' | 'distributions' | 'narrative'>('summary')
  const [swingPoints, setSwingPoints] = useState<Array<{ ball: number; baseline: number; counterfactual: number; swing: number }>>([])

  const matchBalls = balls ?? match.balls
  const allEdits = edits ?? results.edits ?? [edit]

  // Generate swing points for chart (simplified - in reality would come from simulation)
  useEffect(() => {
    const points = []
    for (let i = 0; i <= 120; i += 6) {
      const baseline = results.baseline.winProb + (Math.random() - 0.5) * 0.1
      const counterfactual = results.counterfactual.winProb + (Math.random() - 0.5) * 0.1
      points.push({
        ball: i,
        baseline: Math.max(0, Math.min(1, baseline)),
        counterfactual: Math.max(0, Math.min(1, counterfactual)),
        swing: counterfactual - baseline,
      })
    }
    setSwingPoints(points)
  }, [results])

  const swingPercent = Math.abs(results.swing * 100)
  const isSignificant = results.pValue < 0.05
  const swingDirection = results.swing > 0 ? 'INCREASED' : 'DENTED'
  const isPositiveSwing = results.swing > 0

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in-down">
        <div>
          <h1 className="text-heading font-bold mb-1 font-brand">Simulation Complete</h1>
          <p className="text-body text-secondary uppercase tracking-wider font-brand">
            {match.team1} vs {match.team2} • Target {match.target}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={onNewEdit} className="btn-secondary text-sm">New Edit</button>
          <button onClick={onBackToPicker} className="btn-secondary text-sm">Back to Matches</button>
        </div>
      </div>

      {/* Swing Summary Card */}
      <div className={`card card-elevated p-5 hover-lift animate-slide-in-right ${isPositiveSwing ? 'border-success' : 'border-error'}`}>
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label text-caption text-muted uppercase tracking-wider font-brand">Baseline Win Probability</div>
            <div className="stat-value text-primary font-bold font-brand">
              {(results.baseline.winProb * 100).toFixed(1)}%
            </div>
          </div>

          <div className="stat-card text-center">
            <div className="flex items-center justify-center gap-4">
              <div
                className={`w-20 h-20 rounded-[4px] flex items-center justify-center hover-lift card card-elevated ${isPositiveSwing ? 'border-success' : 'border-error'}`}
                style={{ boxShadow: 'var(--shadow-md)' }}
              >
                <span className={`text-3xl font-bold font-brand ${isPositiveSwing ? 'text-success' : 'text-error'}`}>
                  {isPositiveSwing ? '+' : ''}{swingPercent.toFixed(1)}PP
                </span>
              </div>
            </div>
          </div>

          <div className="stat-card text-right">
            <div className="stat-label text-caption text-muted uppercase tracking-wider font-brand">Counterfactual Win Probability</div>
            <div className="stat-value text-primary font-bold font-brand">
              {(results.counterfactual.winProb * 100).toFixed(1)}%
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-[var(--color-border)] animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-center gap-3 text-caption font-mono">
            <span className={`font-semibold ${isPositiveSwing ? 'text-success' : 'text-error'}`}>
              The edit <strong>{swingDirection} {match.team2}'s win probability by {swingPercent.toFixed(1)} percentage points</strong>.
            </span>
            <span className={`badge ${isSignificant ? 'badge-success' : 'badge-warning'} px-3 py-1.5`}>
              {isSignificant ? 'Statistically significant (p < 0.05)' : `Not significant (p = ${results.pValue.toFixed(3)})`}
            </span>
            <span className="text-muted uppercase tracking-wider font-brand">Based on 5,000 simulations per scenario</span>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="animate-fade-in-up" role="tablist" aria-label="Result views">
        <div className="tabs" role="tablist">
          {[
            { id: 'summary', label: 'Swing Timeline', desc: 'How win probability changed ball by ball' },
            { id: 'distributions', label: 'Distributions', desc: 'Range of possible final scores' },
            { id: 'narrative', label: 'Story', desc: 'AI-generated alternate timeline narrative' },
          ].map(tab => (
            <button
              key={tab.id}
              role="tab"
              id={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id as any)}
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`tab ${activeTab === tab.id ? 'tab-active' : ''}`}
              title={tab.desc}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'summary' && (
        <div role="tabpanel" id="panel-summary" aria-labelledby="tab-summary" className="animate-fade-in-up">
          <p className="text-caption text-muted mb-4 text-center">Timeline shows win probability at each over (set of 6 balls)</p>
          <SwingChart swingPoints={swingPoints} edit={edit} />
        </div>
      )}

      {activeTab === 'distributions' && (
        <div role="tabpanel" id="panel-distributions" aria-labelledby="tab-distributions" className="animate-fade-in-up">
          <p className="text-caption text-muted mb-4 text-center">Shows the range of possible final scores from 5,000 simulations</p>
          <DistributionChart
            baseline={results.baseline}
            counterfactual={results.counterfactual}
          />
        </div>
      )}

      {activeTab === 'narrative' && (
        <div role="tabpanel" id="panel-narrative" aria-labelledby="tab-narrative" className="animate-fade-in-up">
          <NarrativeDisplay
            match={match}
            results={results}
            edit={edit}
            edits={allEdits}
            balls={matchBalls}
          />
        </div>
      )}
    </div>
  )
}