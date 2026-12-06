import { useState, useEffect } from 'react'
import { MatchSummary, SimResult, Edit } from '../types'

interface NarrativeDisplayProps {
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
}

export function NarrativeDisplay({ match, results, edit }: NarrativeDisplayProps) {
  const [narrative, setNarrative] = useState<{
    commentator: string
    hinglish: string
    plain: string
  } | null>(null)
  const [style, setStyle] = useState<'commentator' | 'hinglish' | 'plain'>('commentator')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    generateNarrative()
  }, [results, edit])

  async function generateNarrative() {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'narrate',
          matchId: match.match_id,
          edit,
          baseline: results.baseline,
          counterfactual: results.counterfactual,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to generate narrative')
      }

      const data = await response.json()
      setNarrative(data.narrative || getFallbackNarrative())
    } catch (e) {
      setError('Using fallback narrative')
      setNarrative(getFallbackNarrative())
    } finally {
      setLoading(false)
    }
  }

  function getFallbackNarrative() {
    const swingPercent = Math.abs(results.swing * 100)
    const direction = results.swing > 0 ? 'boosted' : 'dented'
    const winner = match.winner === match.team2 ? match.team2 : match.team1

    return {
      commentator: `What a turn of events! The edit ${direction} ${match.team2}'s chances by ${swingPercent.toFixed(1)} percentage points. In the original timeline, ${winner} pulled off a stunning chase. But in this alternate reality, the story takes a different path. The crowd holds its breath as every ball rewrites destiny.`,
      hinglish: `Kya baat hai! Edit ne ${match.team2} ke chances ko ${swingPercent.toFixed(1)}% ${results.swing > 0 ? 'badha diya' : 'ghata diya'}. Asli match mein ${winner} ne jeet liya tha, lekin yeh alternate timeline kuch aur hi kahani bata raha hai. Har ball ke saath match ka hisaab badal raha hai.`,
      plain: `The edit ${direction} ${match.team2}'s win probability by ${swingPercent.toFixed(1)}%. Originally ${winner} won the chase. In this alternate timeline, the outcome shifts. The simulation ran 5,000 times to estimate this change.`,
    }
  }

  const currentNarrative = narrative?.[style] || 'Generating story...'

  return (
    <div className="card-elevated p-6 hover-lift animate-fade-in-up">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-subheading font-bold text-primary">Alternate Timeline Story</h3>
        <div className="tabs" role="tablist" aria-label="Narrative style">
          {(['commentator', 'hinglish', 'plain'] as const).map(s => (
            <button
              key={s}
              role="tab"
              id={`narrative-tab-${s}`}
              onClick={() => setStyle(s)}
              aria-selected={style === s}
              aria-controls={`narrative-panel-${s}`}
              tabIndex={style === s ? 0 : -1}
              className={`tab ${style === s ? 'tab-active' : ''}`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="loader" aria-label="Loading" />
          <span className="ml-3 text-muted text-sm">Generating alternate timeline...</span>
        </div>
      )}

      <div
        role="tabpanel"
        id="narrative-panel-commentator"
        aria-labelledby="narrative-tab-commentator"
        hidden={style !== 'commentator'}
      >
        {!loading && currentNarrative && (
          <div className="card p-4 animate-fade-in-up border-l-4" style={{ borderColor: 'var(--color-primary)' }}>
            <p className="font-mono text-sm leading-relaxed whitespace-pre-wrap text-secondary">{currentNarrative}</p>
          </div>
        )}
      </div>

      <div
        role="tabpanel"
        id="narrative-panel-hinglish"
        aria-labelledby="narrative-tab-hinglish"
        hidden={style !== 'hinglish'}
      >
        {!loading && narrative?.hinglish && (
          <div className="card p-4 animate-fade-in-up border-l-4" style={{ borderColor: 'var(--color-info)' }}>
            <p className="font-mono text-sm leading-relaxed whitespace-pre-wrap text-secondary">{narrative.hinglish}</p>
          </div>
        )}
      </div>

      <div
        role="tabpanel"
        id="narrative-panel-plain"
        aria-labelledby="narrative-tab-plain"
        hidden={style !== 'plain'}
      >
        {!loading && narrative?.plain && (
          <div className="card p-4 animate-fade-in-up border-l-4" style={{ borderColor: 'var(--color-muted)' }}>
            <p className="font-mono text-sm leading-relaxed whitespace-pre-wrap text-secondary">{narrative.plain}</p>
          </div>
        )}
      </div>

      {error && (
        <div className="alert-warning animate-fade-in-up" role="alert">
          {error}
        </div>
      )}

      {/* Key Stats Box */}
      <div className="stats-grid mt-6 animate-fade-in-up">
        <StatCard
          label="Original Win Prob"
          baseline={(results.baseline.winProb * 100).toFixed(1)}
          counterfactual={(results.counterfactual.winProb * 100).toFixed(1)}
          unit="%"
        />
        <StatCard
          label="New Win Prob"
          baseline={(results.baseline.winProb * 100).toFixed(1)}
          counterfactual={(results.counterfactual.winProb * 100).toFixed(1)}
          unit="%"
        />
        <StatCard
          label="Swing"
          baseline="0"
          counterfactual={(results.swing * 100).toFixed(1)}
          unit="pp"
        />
        <StatCard
          label="P-Value"
          baseline="N/A"
          counterfactual={results.pValue < 0.001 ? '<0.001' : results.pValue.toFixed(3)}
          unit=""
        />
      </div>

      {/* Follow-up Questions */}
      <div className="mt-6 animate-fade-in-up">
        <h4 className="font-semibold text-primary text-sm mb-3">Ask a Follow-Up</h4>
        <FollowUpQuestions match={match} results={results} edit={edit} />
      </div>
    </div>
  )
}

interface FollowUpQuestionsProps {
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
}

function FollowUpQuestions({ match, results, edit }: FollowUpQuestionsProps) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const generatedId = 'followup-input'

  const suggestedQuestions = [
    `Why did this edit change the win probability by ${(results.swing * 100).toFixed(1)}%?`,
    `What would happen if we made this edit earlier in the innings?`,
    `How does this compare to other famous IPL chases?`,
    `Which player had the biggest impact in the counterfactual?`,
  ]

  const handleAsk = async () => {
    if (!question.trim()) return
    setLoading(true)
    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'followup',
          matchId: match.match_id,
          edit,
          baseline: results.baseline,
          counterfactual: results.counterfactual,
          question,
        }),
      })
      if (!response.ok) throw new Error('Failed')
      const data = await response.json()
      setAnswer(data.answer || 'No answer available')
    } catch {
      setAnswer('Unable to generate answer. Try again later.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <label htmlFor={generatedId} className="sr-only">Ask a follow-up question about the simulation</label>
        <input
          id={generatedId}
          type="text"
          value={question}
          onChange={e => setQuestion(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAsk()}
          placeholder="Ask about the simulation..."
          className="input flex-1"
          aria-describedby="followup-suggestions"
        />
        <button
          onClick={handleAsk}
          disabled={loading || !question.trim()}
          className="btn-primary whitespace-nowrap text-sm"
        >
          {loading ? 'Thinking...' : 'Ask'}
        </button>
      </div>

      <div id="followup-suggestions" className="flex flex-wrap gap-2" role="group" aria-label="Suggested follow-up questions">
        {suggestedQuestions.map((q, i) => (
          <button
            key={i}
            onClick={() => { setQuestion(q); handleAsk(); }}
            disabled={loading}
            className="btn-outline text-sm text-caption"
          >
            {q}
          </button>
        ))}
      </div>

      {answer && (
        <div className="card p-4 animate-fade-in-up border-l-4" role="region" aria-label="Answer" style={{ borderColor: 'var(--color-primary)' }}>
          <div className="font-semibold text-primary text-xs uppercase tracking-wider mb-2">Answer:</div>
          <p className="text-secondary text-sm font-mono leading-relaxed">{answer}</p>
        </div>
      )}
    </div>
  )
}

interface StatCardProps {
  label: string
  baseline: string
  counterfactual: string
  unit: string
}

function StatCard({ label, baseline, counterfactual, unit }: StatCardProps) {
  const diff = parseFloat(counterfactual) - parseFloat(baseline)
  const isPositive = diff > 0

  return (
    <div className="stat-card p-4 hover-lift">
      <div className="stat-label">{label}</div>
      <div className="flex items-baseline justify-between">
        <div className="stat-value font-mono">
          {counterfactual} <span className="text-sm font-normal text-muted">{unit}</span>
        </div>
        <div className={`text-caption font-bold font-mono ${isPositive ? 'text-success' : diff < 0 ? 'text-error' : 'text-muted'}`}>
          {diff > 0 ? '+' : ''}{diff.toFixed(1)}{unit}
        </div>
      </div>
      <div className="text-caption text-muted mt-1 font-mono">
        Was {baseline} {unit}
      </div>
    </div>
  )
}