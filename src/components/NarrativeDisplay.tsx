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
  const [plainNarrative, setPlainNarrative] = useState<string>('')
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
      const text =
        typeof data.narrative === 'string'
          ? data.narrative
          : data.narrative?.plain || getFallbackNarrative()
      setPlainNarrative(text)
    } catch {
      setError('Using fallback narrative')
      setPlainNarrative(getFallbackNarrative())
    } finally {
      setLoading(false)
    }
  }

  function getFallbackNarrative() {
    const swingPercent = Math.abs(results.swing * 100)
    const direction = results.swing > 0 ? 'boosted' : 'dented'
    const winner = match.winner === match.team2 ? match.team2 : match.team1

    return `The edit ${direction} ${match.team2}'s win probability by ${swingPercent.toFixed(1)}%. Originally ${winner} won the chase. In this alternate timeline, the outcome shifts. The simulation ran 5,000 times to estimate this change.`
  }

  return (
    <div className="card-elevated p-6 hover-lift animate-fade-in-up">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-subheading font-bold text-primary">Alternate Timeline Story</h3>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="loader" aria-label="Loading" />
          <span className="ml-3 text-muted text-sm font-mono">Generating alternate timeline...</span>
        </div>
      ) : (
        <div
          className="card p-5 animate-fade-in-up border-l-4"
          style={{ borderColor: 'var(--color-primary)' }}
        >
          <p className="font-mono text-sm leading-relaxed whitespace-pre-wrap text-secondary">
            {plainNarrative || 'Generating story...'}
          </p>
        </div>
      )}

      {error && (
        <div className="alert-warning mt-4 animate-fade-in-up" role="alert">
          {error}
        </div>
      )}

      {/* Key Stats Box */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 animate-fade-in-up">
        <StatCard
          label="Original Win Prob"
          value={(results.baseline.winProb * 100).toFixed(1)}
          unit="%"
          subtext="Actual timeline"
        />
        <StatCard
          label="New Win Prob"
          value={(results.counterfactual.winProb * 100).toFixed(1)}
          unit="%"
          diff={(results.counterfactual.winProb - results.baseline.winProb) * 100}
          subtext={`Was ${(results.baseline.winProb * 100).toFixed(1)}%`}
        />
        <StatCard
          label="Swing"
          value={`${results.swing > 0 ? '+' : ''}${(results.swing * 100).toFixed(1)}`}
          unit="pp"
          diff={results.swing * 100}
          subtext="Net impact"
        />
        <StatCard
          label="P-Value"
          value={results.pValue < 0.001 ? '<0.001' : results.pValue.toFixed(3)}
          unit=""
          subtext={results.pValue < 0.05 ? 'Significant (p < 0.05)' : 'Not significant'}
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

  const handleAsk = async (overrideQuestion?: string) => {
    const query = (overrideQuestion ?? question).trim()
    if (!query) return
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
          question: query,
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
        <label htmlFor={generatedId} className="sr-only">
          Ask a follow-up question about the simulation
        </label>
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
          onClick={() => handleAsk()}
          disabled={loading || !question.trim()}
          className="btn-primary whitespace-nowrap text-sm"
        >
          {loading ? 'Thinking...' : 'Ask'}
        </button>
      </div>

      <div
        id="followup-suggestions"
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Suggested follow-up questions"
      >
        {suggestedQuestions.map((q, i) => (
          <button
            key={i}
            onClick={() => {
              setQuestion(q)
              handleAsk(q)
            }}
            disabled={loading}
            className="btn-outline text-sm text-caption text-left"
          >
            {q}
          </button>
        ))}
      </div>

      {answer && (
        <div
          className="card p-4 animate-fade-in-up border-l-4"
          role="region"
          aria-label="Answer"
          style={{ borderColor: 'var(--color-primary)' }}
        >
          <div className="font-semibold text-primary text-xs uppercase tracking-wider mb-2">
            Answer:
          </div>
          <p className="text-secondary text-sm font-mono leading-relaxed">{answer}</p>
        </div>
      )}
    </div>
  )
}

interface StatCardProps {
  label: string
  value: string
  unit: string
  diff?: number
  subtext: string
}

function StatCard({ label, value, unit, diff, subtext }: StatCardProps) {
  const hasDiff = diff !== undefined && !Number.isNaN(diff)
  const isPositive = hasDiff && diff > 0
  const isNegative = hasDiff && diff < 0

  return (
    <div className="stat-card p-4 flex flex-col justify-between text-center hover-lift">
      <div className="stat-label mb-2">{label}</div>

      <div className="flex items-baseline justify-center gap-1 whitespace-nowrap my-1">
        <span className="stat-value font-mono font-bold leading-none">
          {value}
        </span>
        {unit && (
          <span className="text-base font-mono font-semibold text-muted">
            {unit}
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-col items-center gap-1 font-mono">
        {hasDiff && (
          <span
            className={`text-xs font-bold ${
              isPositive ? 'text-success' : isNegative ? 'text-error' : 'text-muted'
            }`}
          >
            {isPositive ? '+' : ''}
            {diff.toFixed(1)}
            {unit}
          </span>
        )}
        <span className="text-caption text-muted">{subtext}</span>
      </div>
    </div>
  )
}