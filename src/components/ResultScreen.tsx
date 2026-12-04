import { useState, useEffect } from 'react'
import { MatchSummary, SimResult, Edit } from '../types'
import { SwingChart } from './SwingChart'
import { DistributionChart } from './DistributionChart'
import { NarrativeDisplay } from './NarrativeDisplay'
import { GlossaryTooltip, HelpIcon } from './GlossaryTooltip'

interface ResultScreenProps {
  match: MatchSummary
  results: {
    baseline: SimResult
    counterfactual: SimResult
    swing: number
    pValue: number
    matchId: string
    edit: Edit
  }
  edit: Edit
  onNewEdit: () => void
  onBackToPicker: () => void
}

export function ResultScreen({ match, results, edit, onNewEdit, onBackToPicker }: ResultScreenProps) {
  const [activeTab, setActiveTab] = useState<'summary' | 'distributions' | 'narrative'>('summary')
  const [swingPoints, setSwingPoints] = useState<Array<{ ball: number; baseline: number; counterfactual: number; swing: number }>>([])

  // Generate swing points for chart (simplified - in reality would come from simulation)
  useEffect(() => {
    // Generate dummy swing points for visualization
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

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in-down">
        <div>
          <h1 className="arcade-title mb-1">SIMULATION COMPLETE</h1>
          <p className="text-gray-300 text-sm uppercase tracking-wider">
            {match.team1} VS {match.team2} • TARGET {match.target}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={onNewEdit} className="btn-secondary text-sm">[NEW EDIT]</button>
          <button onClick={onBackToPicker} className="btn-secondary text-sm">[BACK TO MATCHES]</button>
        </div>
      </div>

      {/* Swing Summary Card */}
      <div className={`card p-5 hover-lift ${results.swing > 0 ? 'border-neon-green' : 'border-neon-magenta'} animate-slide-in-right`}
           style={{
             background: results.swing > 0
               ? 'linear-gradient(135deg, #001a00 0%, #003300 100%)'
               : 'linear-gradient(135deg, #2d0000 0%, #3d0000 100%)',
             borderWidth: '3px'
           }}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
          <div className="text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-xs text-gray-400 mb-2 uppercase tracking-wider">
              BASELINE WIN PROBABILITY
              <GlossaryTooltip term="chase" position="top">
                <HelpIcon term="chase" label="WHAT IS BASELINE PROBABILITY?" />
              </GlossaryTooltip>
            </div>
            <div className="arcade-title text-xl text-neon-cyan">
              {(results.baseline.winProb * 100).toFixed(1)}%
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full h-1" style={{ background: 'linear-gradient(90deg, transparent, rgba(0,255,204,0.3), transparent)' }} />
            </div>
            <div className="relative flex items-center justify-center">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded border-4 flex items-center justify-center shadow-[8px_8px_0_rgba(0,0,0,0.5)] hover-lift"
                     style={{
                       background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                       borderColor: results.swing > 0 ? '#00ff66' : '#ff0066',
                       boxShadow: results.swing > 0
                         ? '8px 8px 0 rgba(0,0,0,0.5), 0 0 40px rgba(0,255,102,0.3)'
                         : '8px 8px 0 rgba(0,0,0,0.5), 0 0 40px rgba(255,0,102,0.3)'
                     }}>
                  <span className={`arcade-title ${results.swing > 0 ? 'text-neon-green' : 'text-neon-magenta'}`}>
                    {results.swing > 0 ? '+' : ''}{swingPercent.toFixed(1)}PP
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="text-center sm:text-right">
            <div className="flex items-center justify-center sm:justify-end gap-1 text-xs text-gray-400 mb-2 uppercase tracking-wider">
              COUNTERFACTUAL WIN PROBABILITY
              <GlossaryTooltip term="chase" position="top">
                <HelpIcon term="chase" label="WHAT IS COUNTERFACTUAL PROBABILITY?" />
              </GlossaryTooltip>
            </div>
            <div className="arcade-title text-xl text-neon-cyan">
              {(results.counterfactual.winProb * 100).toFixed(1)}%
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t animate-fade-in-up" style={{ borderColor: '#003322' }}>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono">
            <span className={`font-bold ${results.swing > 0 ? 'text-neon-green' : 'text-neon-magenta'}`}>
              THE EDIT {swingDirection} {match.team2}'S WIN PROBABILITY BY <strong>{swingPercent.toFixed(1)} PERCENTAGE POINTS</strong>.
            </span>
            <GlossaryTooltip term="chase" position="top">
              <span className={`badge ${isSignificant ? 'badge-green' : 'badge-amber'} px-3 py-1.5`}>
                {isSignificant ? 'STATISTICALLY SIGNIFICANT (P < 0.05)' : `NOT SIGNIFICANT (P = ${results.pValue.toFixed(3)})`}
                <HelpIcon term="chase" label="WHAT DOES P-VALUE MEAN?" />
              </span>
            </GlossaryTooltip>
            <span className="text-gray-500 uppercase tracking-wider">BASED ON 5,000 SIMULATIONS PER SCENARIO</span>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="animate-fade-in-up" role="tablist" aria-label="Result views" style={{ borderColor: '#003322' }}>
        {[
          { id: 'summary', label: 'SWING TIMELINE', icon: '📈', desc: 'HOW WIN PROBABILITY CHANGED BALL BY BALL' },
          { id: 'distributions', label: 'DISTRIBUTIONS', icon: '📊', desc: 'RANGE OF POSSIBLE FINAL SCORES' },
          { id: 'narrative', label: 'STORY', icon: '📖', desc: 'AI-GENERATED ALTERNATE TIMELINE NARRATIVE' },
        ].map(tab => (
          <button
            key={tab.id}
            role="tab"
            id={`tab-${tab.id}`}
            onClick={() => setActiveTab(tab.id as any)}
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`py-3 px-2 border-b-3 font-bold text-xs transition-all relative ${activeTab === tab.id ? 'border-neon-cyan text-neon-cyan' : 'border-transparent text-gray-500 hover:text-neon-cyan'}`}
            title={tab.desc}
          >
            <span className="flex items-center gap-1 uppercase tracking-wider">
              {tab.icon} {tab.label}
              <GlossaryTooltip term="over" position="bottom">
                <HelpIcon term="over" label={tab.desc} />
              </GlossaryTooltip>
            </span>
            {activeTab === tab.id && (
              <div className="absolute bottom-[-3px] left-1/2 -translate-x-1/2 w-2 h-2 rotate-45" style={{ background: '#00ffcc' }} />
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'summary' && (
        <div role="tabpanel" id="panel-summary" aria-labelledby="tab-summary" className="animate-fade-in-up">
          <GlossaryTooltip term="over" position="top">
            <p className="text-xs text-gray-500 mb-4 text-center uppercase tracking-wider">
              TIMELINE SHOWS WIN PROBABILITY AT EACH <span className="font-bold cursor-help">OVER</span> (SET OF 6 BALLS)
              <HelpIcon term="over" />
            </p>
          </GlossaryTooltip>
          <SwingChart swingPoints={swingPoints} edit={edit} />
        </div>
      )}

      {activeTab === 'distributions' && (
        <div role="tabpanel" id="panel-distributions" aria-labelledby="tab-distributions" className="animate-fade-in-up">
          <p className="text-xs text-gray-500 mb-4 text-center uppercase tracking-wider">SHOWS THE RANGE OF POSSIBLE FINAL SCORES FROM 5,000 SIMULATIONS</p>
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
          />
        </div>
      )}
    </div>
  )
}