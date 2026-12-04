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
      setError('USING FALLBACK NARRATIVE')
      setNarrative(getFallbackNarrative())
    } finally {
      setLoading(false)
    }
  }

  function getFallbackNarrative() {
    const swingPercent = Math.abs(results.swing * 100)
    const direction = results.swing > 0 ? 'BOOSTED' : 'DENTED'
    const winner = match.winner === match.team2 ? match.team2 : match.team1

    return {
      commentator: `WHAT A TURN OF EVENTS! THE EDIT ${direction} ${match.team2}'S CHANCES BY ${swingPercent.toFixed(1)} PERCENTAGE POINTS. IN THE ORIGINAL TIMELINE, ${winner} PULLED OFF A STUNNING CHASE. BUT IN THIS ALTERNATE REALITY, THE STORY TAKES A DIFFERENT PATH. THE CROWD HOLDS ITS BREATH AS EVERY BALL REWRITES DESTINY.`,
      hinglish: `KYA BAAT HAI! EDIT NE ${match.team2} KE CHANCES KO ${swingPercent.toFixed(1)}% ${results.swing > 0 ? 'BADHA DIYA' : 'GHATA DIYA'}. ASLI MATCH MEIN ${winner} NE JEET LIYA THA, LEKIN YEH ALTERNATE TIMELINE KUCH AUR HI KAHANI BATA RAHA HAI. HAR BALL KE SAATH MATCH KA HISAAB BADAL RAHA HAI.`,
      plain: `THE EDIT ${direction} ${match.team2}'S WIN PROBABILITY BY ${swingPercent.toFixed(1)}%. ORIGINALLY ${winner} WON THE CHASE. IN THIS ALTERNATE TIMELINE, THE OUTCOME SHIFTS. THE SIMULATION RAN 5,000 TIMES TO ESTIMATE THIS CHANGE.`,
    }
  }

  const currentNarrative = narrative?.[style] || 'GENERATING STORY...'

  return (
    <div className="card p-6 hover-lift animate-fade-in-up" style={{ borderColor: '#003322' }}>
      <div className="flex items-center justify-between mb-6">
        <h3 className="arcade-title text-sm text-neon-cyan">ALTERNATE TIMELINE STORY</h3>
        <div className="flex gap-2" role="tablist" aria-label="Narrative style">
          {(['commentator', 'hinglish', 'plain'] as const).map(s => (
            <button
              key={s}
              role="tab"
              id={`narrative-tab-${s}`}
              onClick={() => setStyle(s)}
              aria-selected={style === s}
              aria-controls={`narrative-panel-${s}`}
              tabIndex={style === s ? 0 : -1}
              className={`px-3 py-2 rounded border-3 text-xs font-bold transition-all uppercase tracking-wider ${style === s ? 'text-white' : 'text-gray-500 hover:text-neon-cyan'}`}
              style={{
                background: style === s
                  ? 'linear-gradient(90deg, #00ffcc, #00ccff, #ff0066)'
                  : 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                borderColor: style === s ? '#00ffcc' : '#333333',
                backgroundSize: '200% 100%',
                animation: style === s ? 'neon-gradient 2s linear infinite' : 'none'
              }}
            >
              {s.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="w-10 h-10 rounded border-4 border-neon-cyan/30 border-t-neon-cyan animate-pixel-spin" />
          <span className="ml-3 text-gray-400 text-sm uppercase tracking-wider">GENERATING ALTERNATE TIMELINE...</span>
        </div>
      )}

      <div
        role="tabpanel"
        id="narrative-panel-commentator"
        aria-labelledby="narrative-tab-commentator"
        hidden={style !== 'commentator'}
      >
        {!loading && currentNarrative && (
          <div className="p-4 rounded border-3 font-mono text-sm leading-relaxed whitespace-pre-wrap animate-fade-in-up"
               style={{
                 background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                 borderColor: '#003322',
                 color: '#cccccc',
                 fontFamily: '"VT323", monospace',
                 fontSize: '14px',
                 lineHeight: '1.8'
               }}>
            {currentNarrative}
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
          <div className="p-4 rounded border-3 font-mono text-sm leading-relaxed whitespace-pre-wrap animate-fade-in-up"
               style={{
                 background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                 borderColor: '#003322',
                 color: '#cccccc',
                 fontFamily: '"VT323", monospace',
                 fontSize: '14px',
                 lineHeight: '1.8'
               }}>
            {narrative.hinglish}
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
          <div className="p-4 rounded border-3 font-mono text-sm leading-relaxed whitespace-pre-wrap animate-fade-in-up"
               style={{
                 background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                 borderColor: '#003322',
                 color: '#cccccc',
                 fontFamily: '"VT323", monospace',
                 fontSize: '14px',
                 lineHeight: '1.8'
               }}>
            {narrative.plain}
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4 p-3 rounded border-3 text-sm animate-fade-in-up"
             style={{
               background: 'linear-gradient(135deg, #2d1a00 0%, #3d2a00 100%)',
               borderColor: '#cc9900',
               color: '#ffcc00'
             }}>
          {error}
        </div>
      )}

      {/* Key Stats Box */}
      <div className="mt-6 p-4 rounded border-3 animate-fade-in-up"
           style={{
             background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
             borderColor: '#003322'
           }}>
        <h4 className="font-bold text-white mb-3 text-xs uppercase tracking-wider">KEY NUMBERS</h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded border-2" style={{ background: '#00001a', borderColor: '#0088cc' }}>
            <div className="font-bold text-neon-cyan font-mono text-xl">
              {(results.baseline.winProb * 100).toFixed(1)}%
            </div>
            <div className="text-[9px] text-gray-500 uppercase tracking-wider">ORIGINAL WIN PROB</div>
          </div>
          <div className="p-3 rounded border-2" style={{ background: '#001a00', borderColor: '#00cc44' }}>
            <div className="font-bold text-neon-green font-mono text-xl">
              {(results.counterfactual.winProb * 100).toFixed(1)}%
            </div>
            <div className="text-[9px] text-gray-500 uppercase tracking-wider">NEW WIN PROB</div>
          </div>
          <div className="p-3 rounded border-2" style={{ background: results.swing > 0 ? '#001a00' : '#2d0000', borderColor: results.swing > 0 ? '#00cc44' : '#cc0044' }}>
            <div className={`font-bold font-mono text-xl ${results.swing > 0 ? 'text-neon-green' : 'text-neon-magenta'}`}>
              {results.swing > 0 ? '+' : ''}{(results.swing * 100).toFixed(1)}PP
            </div>
            <div className="text-[9px] text-gray-500 uppercase tracking-wider">SWING</div>
          </div>
          <div className="p-3 rounded border-2" style={{ background: '#1a001a', borderColor: '#cc0066' }}>
            <div className="font-bold text-white font-mono text-xl">
              {results.pValue < 0.001 ? '<0.001' : results.pValue.toFixed(3)}
            </div>
            <div className="text-[9px] text-gray-500 uppercase tracking-wider">P-VALUE</div>
          </div>
        </div>
      </div>

      {/* Follow-up Questions */}
      <div className="mt-6 animate-fade-in-up">
        <h4 className="font-bold text-white mb-3 text-xs uppercase tracking-wider">ASK A FOLLOW-UP</h4>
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
    `WHY DID THIS EDIT CHANGE THE WIN PROBABILITY BY ${(results.swing * 100).toFixed(1)}%?`,
    `WHAT WOULD HAPPEN IF WE MADE THIS EDIT EARLIER IN THE INNINGS?`,
    `HOW DOES THIS COMPARE TO OTHER FAMOUS IPL CHASES?`,
    `WHICH PLAYER HAD THE BIGGEST IMPACT IN THE COUNTERFACTUAL?`,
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
      setAnswer(data.answer || 'NO ANSWER AVAILABLE')
    } catch {
      setAnswer('UNABLE TO GENERATE ANSWER. TRY AGAIN LATER.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <label htmlFor={generatedId} className="sr-only">ASK A FOLLOW-UP QUESTION ABOUT THE SIMULATION</label>
        <input
          id={generatedId}
          type="text"
          value={question}
          onChange={e => setQuestion(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAsk()}
          placeholder="ASK ABOUT THE SIMULATION..."
          className="input flex-1"
          aria-describedby="followup-suggestions"
          style={{
            background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
            borderColor: '#003322',
            color: '#00ffcc'
          }}
        />
        <button
          onClick={handleAsk}
          disabled={loading || !question.trim()}
          className="btn-primary whitespace-nowrap text-sm"
        >
          {loading ? 'THINKING...' : 'ASK'}
        </button>
      </div>

      <div id="followup-suggestions" className="flex flex-wrap gap-2" role="group" aria-label="Suggested follow-up questions">
        {suggestedQuestions.map((q, i) => (
          <button
            key={i}
            onClick={() => { setQuestion(q); handleAsk(); }}
            disabled={loading}
            className="text-[9px] px-3 py-2 rounded border-3 transition-all disabled:opacity-50 hover-lift font-mono uppercase tracking-wider"
            style={{
              background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
              borderColor: '#003322',
              color: '#555555'
            }}
          >
            {q}
          </button>
        ))}
      </div>

      {answer && (
        <div className="p-4 rounded border-3 animate-fade-in-up" role="region" aria-label="Answer"
             style={{
               background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
               borderColor: '#003322'
             }}>
          <div className="font-bold text-white text-xs uppercase tracking-wider mb-2">ANSWER:</div>
          <p className="text-gray-300 text-sm font-mono leading-relaxed">{answer}</p>
        </div>
      )}
    </div>
  )
}