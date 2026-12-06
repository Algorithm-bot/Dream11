import type { VercelRequest, VercelResponse } from '@vercel/node'
import Groq from 'groq-sdk'
import { z } from 'zod'
import { zodToJsonSchema } from 'zod-to-json-schema'

// Rate limiting store (in production, use Redis or similar)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>()

// Rate limit: 30 requests per minute per IP
const RATE_LIMIT = 30
const RATE_WINDOW_MS = 60 * 1000

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const record = rateLimitStore.get(ip)

  if (!record || now > record.resetTime) {
    rateLimitStore.set(ip, { count: 1, resetTime: now + RATE_WINDOW_MS })
    return true
  }

  if (record.count >= RATE_LIMIT) {
    return false
  }

  record.count++
  return true
}

function getClientIp(req: VercelRequest): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    (req.headers['x-real-ip'] as string) ||
    'unknown'
  )
}

// Initialize Groq client
const GROQ_API_KEY = process.env.GROQ_API_KEY
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'

const groqClient = GROQ_API_KEY ? new Groq({ apiKey: GROQ_API_KEY }) : null

// Abramowitz & Stegun approximation for erf(x) (missing in standard JS Math)
function erf(x: number): number {
  const sign = x >= 0 ? 1 : -1
  const absX = Math.abs(x)
  const a1 = 0.254829592
  const a2 = -0.284496736
  const a3 = 1.421413741
  const a4 = -1.453152027
  const a5 = 1.061405429
  const p = 0.3275911

  const t = 1.0 / (1.0 + p * absX)
  const y =
    1.0 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX))

  return sign * y
}

function calculatePValue(baselineProb: number, counterfactualProb: number, n = 5000): string {
  const swing = counterfactualProb - baselineProb
  if (swing === 0) return '1.000'
  const denom = Math.sqrt(
    (baselineProb * (1 - baselineProb)) / n +
    (counterfactualProb * (1 - counterfactualProb)) / n
  )
  if (denom === 0) return '0.000'
  const z = Math.abs(swing) / denom
  const p = 2 * (1 - 0.5 * (1 + erf(z / Math.SQRT2)))
  return Math.max(0, Math.min(1, p)).toFixed(3)
}

// Normalize probabilities whether passed as 0..1 (e.g. 0.65) or 0..100 (e.g. 65.0)
function normalizeProb(val: any): number | undefined {
  if (typeof val === 'number' && !Number.isNaN(val)) {
    return val > 1 ? val / 100 : val
  }
  if (val && typeof val === 'object') {
    const raw = val.winProb ?? val.editedWinPct ?? val.baselineWinPct
    if (typeof raw === 'number' && !Number.isNaN(raw)) {
      return raw > 1 ? raw / 100 : raw
    }
  }
  return undefined
}

// Format edit description safely whether using { over, ball } or { ballIndex }
function formatEditSummary(edit: any): string {
  if (!edit) return 'counterfactual edit'
  const location =
    typeof edit.over === 'number' && typeof edit.ball === 'number'
      ? `over ${edit.over}.${edit.ball}`
      : typeof edit.ballIndex === 'number'
        ? `ball ${edit.ballIndex + 1}`
        : 'selected delivery'

  const detail = edit.newOutcome
    ? ` (${edit.newOutcome})`
    : edit.inPlayerId || edit.replacementPlayerId
      ? ` (swapped to ${edit.inPlayerId || edit.replacementPlayerId})`
      : ''

  return `${String(edit.type || 'edit').replace('_', ' ')} at ${location}${detail}`
}

// Number guard - only replaces hallucinated percentages not matching baseline, counterfactual, or swing
function guardNumbers(text: string, baseline: number, counterfactual: number, swing: number): string {
  const allowed = new Set([
    (baseline * 100).toFixed(1),
    (counterfactual * 100).toFixed(1),
    (Math.abs(swing) * 100).toFixed(1),
    Math.round(baseline * 100).toString(),
    Math.round(counterfactual * 100).toString(),
    Math.round(Math.abs(swing) * 100).toString(),
  ])

  const counterfactualPct = (counterfactual * 100).toFixed(1)
  const swingPct = (Math.abs(swing) * 100).toFixed(1)

  return text
    .replace(/(\d+\.?\d*)%(\s*(?:win|probability|chance))/gi, (match, num, suffix) =>
      allowed.has(num) ? match : `${counterfactualPct}%${suffix}`
    )
    .replace(/(\d+\.?\d*)(\s*percentage\s*points?)/gi, (match, num, suffix) =>
      allowed.has(num) ? match : `${swingPct}${suffix}`
    )
}

// Zod schemas for structured output
const EditSchema = z.object({
  type: z.enum(['change_ball', 'reprieve', 'add_wicket', 'swap_player']),
  ballIndex: z.number().int().min(0).max(119).optional(),
  over: z.number().int().min(1).max(20).optional(),
  ball: z.number().int().min(1).max(6).optional(),
  newOutcome: z.string().optional(),
  batterId: z.string().optional(),
  replacementPlayerId: z.string().optional(),
})

const EditWithClarificationSchema = EditSchema.extend({
  clarification: z.string().optional(),
})

const NarrativeSchema = z.object({
  commentator: z.string(),
  hinglish: z.string(),
  plain: z.string(),
  caveat: z.string(),
})

const FollowupSchema = z.object({
  answer: z.string(),
})

const ExplainSwingsSchema = z.object({
  explanations: z.array(
    z.object({
      ballIndex: z.number(),
      description: z.string(),
    })
  ),
})

type EditWithClarification = z.infer<typeof EditWithClarificationSchema>
type NarrativeOutput = z.infer<typeof NarrativeSchema>
type FollowupOutput = z.infer<typeof FollowupSchema>
type ExplainSwingsOutput = z.infer<typeof ExplainSwingsSchema>

// Fallback narratives (used when AI is unavailable)
const FALLBACK_NARRATIVES = {
  commentator: (match: any, _edit: any, results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    const direction = results.swing > 0 ? 'boosted' : 'dented'
    const chasingTeam = match?.team2 || 'the chasing side'
    const winner = match?.winner || 'the winning side'
    return `What a turn of events! The edit ${direction} ${chasingTeam}'s chances by ${Math.abs(Number(swing))} percentage points. In the original timeline, ${winner} came out on top. But in this alternate reality, the story takes a different path as every delivery rewrites the chase.`
  },
  hinglish: (match: any, _edit: any, results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    const chasingTeam = match?.team2 || 'chasing team'
    const winner = match?.winner || 'original winner'
    return `Kya baat hai! Edit ne ${chasingTeam} ke chances ko ${Math.abs(Number(swing))}% ${results.swing > 0 ? 'badha diya' : 'ghata diya'}. Asli match mein ${winner} ne jeet liya tha, lekin yeh alternate timeline kuch aur hi kahani bata raha hai.`
  },
  plain: (match: any, _edit: any, results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    const chasingTeam = match?.team2 || 'the chasing team'
    const winner = match?.winner || 'the original winner'
    return `The edit ${results.swing > 0 ? 'increased' : 'decreased'} ${chasingTeam}'s win probability by ${Math.abs(Number(swing))}%. Originally ${winner} won the match. The Monte Carlo engine ran 5,000 simulations per scenario to estimate this shift.`
  },
}

function getFallbackNarrative(match: any, edit: any, results: any): NarrativeOutput {
  return {
    commentator: FALLBACK_NARRATIVES.commentator(match, edit, results),
    hinglish: FALLBACK_NARRATIVES.hinglish(match, edit, results),
    plain: FALLBACK_NARRATIVES.plain(match, edit, results),
    caveat: 'Simulations use historical data and are estimates, not predictions.',
  }
}

function getFallbackFollowup(
  question: string,
  edit: any,
  _baseline: number,
  counterfactual: number,
  swing: number
): string {
  const q = question.toLowerCase()
  const editDesc = formatEditSummary(edit)

  if (q.includes('why') || q.includes('reason')) {
    return `The ${editDesc} changed the match state at a pivotal moment. The swing of ${(swing * 100).toFixed(1)}pp reflects how this alteration shifted the chase across 5,000 simulations.`
  }

  if (q.includes('earlier') || q.includes('later') || q.includes('timing')) {
    return `Timing is crucial in cricket. An edit earlier in the innings has more balls to compound its effect, while a late edit has higher leverage per ball but less time to recover.`
  }

  if (q.includes('compare') || q.includes('other') || q.includes('famous')) {
    return `This chase is comparable to other tight IPL finishes. The ${(counterfactual * 100).toFixed(1)}% counterfactual win probability puts it right alongside classic last-over thrillers.`
  }

  if (q.includes('player') || q.includes('impact') || q.includes('batter') || q.includes('bowler')) {
    return `In the counterfactual simulation, the changed match state altered pressure on subsequent batters and bowlers, accounting for phase-specific rates and required run rate.`
  }

  return `The simulation shows a ${(swing * 100).toFixed(1)}pp swing from the ${editDesc}. The odds-ratio matchup model with Empirical Bayes shrinkage captures how single moments cascade through the chase.`
}

async function callGroqWithSchema<T>(
  prompt: string,
  zodSchema: z.ZodType<T>,
  maxRetries = 2
): Promise<T | null> {
  if (!groqClient) return null

  const jsonSchema = zodToJsonSchema(zodSchema)

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await groqClient.chat.completions.create({
        model: GROQ_MODEL,
        messages: [
          {
            role: 'system',
            content: `You are a cricket analyst. Respond ONLY with a valid JSON object matching this JSON Schema:\n${JSON.stringify(jsonSchema)}`,
          },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.3,
        max_tokens: 1500,
      })

      const text = response.choices[0]?.message?.content
      if (!text) return null

      const parsed = JSON.parse(text)
      const validated = zodSchema.safeParse(parsed)
      if (!validated.success) {
        console.error('[Groq] Zod validation failed:', validated.error.flatten())
        continue
      }
      return validated.data
    } catch (error: any) {
      console.error(`[Groq] Attempt ${attempt + 1} failed:`, error?.message || error)
      if (attempt === maxRetries - 1) return null
      await new Promise(r => setTimeout(r, 400 * (attempt + 1)))
    }
  }
  return null
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // Rate limiting
  const ip = getClientIp(req)
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment.' })
  }

  // Cap request body size
  if (!req.body || JSON.stringify(req.body).length > 50000) {
    return res.status(413).json({ error: 'Request too large or empty' })
  }

  try {
    const { type, matchId, edit, edits, baseline, counterfactual, question, matchContext } = req.body
    const activeEdit = edit || (Array.isArray(edits) ? edits[0] : null)

    if (!type || !matchId) {
      return res.status(400).json({ error: 'Missing required fields: type and matchId' })
    }

    if (question && typeof question === 'string' && question.length > 300) {
      return res.status(400).json({ error: 'Question too long (max 300 characters)' })
    }

    // Parse mode does not require baseline/counterfactual probabilities yet
    if (type === 'parse') {
      if (!question) {
        return res.status(400).json({ error: 'Question required for parse mode' })
      }

      const prompt = `You are a cricket analyst parsing a fan's what-if question into a structured edit.

Match context:
- Match: ${matchContext?.team1 || 'Team 1'} vs ${matchContext?.team2 || 'Team 2'}
- Target: ${matchContext?.target ?? 'unknown'}
- Batting order: ${matchContext?.battingOrder?.join(', ') || 'unknown'}
- Bowling order: ${matchContext?.bowlingOrder?.join(', ') || 'unknown'}

Ball-by-ball log (last 20 balls):
${matchContext?.recentBalls?.map((b: any) => `${b.over}.${b.ball}: ${b.batter} vs ${b.bowler} - ${b.outcome} (${b.total_runs} runs${b.wicket ? ', W' : ''})`).join('\n') || 'Not provided'}

Previous edits in this conversation: ${matchContext?.previousEdits?.map((e: any) => formatEditSummary(e)).join(', ') || 'None'}

User question: "${question}"

Parse this into ONE edit. Return JSON matching the schema:
- change_ball: change the outcome of a specific ball
- reprieve: turn a wicket into a dot (batter survives)
- add_wicket: force a dismissal on a ball
- swap_player: replace a batter with another player

If ambiguous, return a clarifying question in a "clarification" field instead of the edit.`

      const parsed = await callGroqWithSchema<EditWithClarification>(
        prompt,
        EditWithClarificationSchema
      )

      if (!parsed) {
        return res.status(500).json({ error: 'Failed to parse question' })
      }

      if (parsed.clarification) {
        return res.status(200).json({ clarification: parsed.clarification })
      }

      if (parsed.ballIndex !== undefined && (parsed.ballIndex < 0 || parsed.ballIndex >= 120)) {
        return res.status(400).json({ error: 'Invalid ball index' })
      }

      return res.status(200).json({ edit: parsed })
    }

    const baselineWinProb = normalizeProb(baseline)
    const counterfactualWinProb = normalizeProb(counterfactual)

    if (!activeEdit || baselineWinProb === undefined || counterfactualWinProb === undefined) {
      return res.status(400).json({ error: 'Missing required simulation fields (edit, baseline, counterfactual)' })
    }

    const swing = counterfactualWinProb - baselineWinProb
    const editSummary = formatEditSummary(activeEdit)

    if (type === 'narrate') {
      const pValue = calculatePValue(baselineWinProb, counterfactualWinProb, 5000)

      const prompt = `You are a cricket commentator writing an alternate timeline story.

Match: ${matchContext?.team1 || 'Team 1'} vs ${matchContext?.team2 || 'Team 2'}
Target: ${matchContext?.target ?? 'unknown'}
Original winner: ${matchContext?.winner || 'unknown'}
Edit: ${editSummary}

Simulation results (5,000 runs per scenario):
- Baseline win probability: ${(baselineWinProb * 100).toFixed(1)}%
- Counterfactual win probability: ${(counterfactualWinProb * 100).toFixed(1)}%
- Swing: ${swing > 0 ? '+' : ''}${(swing * 100).toFixed(1)}pp
- P-value: ${pValue}

Write THREE versions (80-120 words each):
1. commentator: Exciting, dramatic, like a TV broadcast
2. hinglish: Mix of Hindi/English, conversational, fan voice
3. plain: Clear, factual, no fluff

Also add ONE honest caveat sentence (e.g., "Simulations use historical data and are estimates, not predictions.").

Use ONLY the supplied numbers and facts. Never invent events, never claim a catch was dropped unless in data, never predict. Respect real players.`

      const narrative = await callGroqWithSchema<NarrativeOutput>(prompt, NarrativeSchema)
      const rawNarrative = narrative || getFallbackNarrative(matchContext, activeEdit, { swing })

      const finalNarrative: NarrativeOutput = {
        commentator: guardNumbers(rawNarrative.commentator, baselineWinProb, counterfactualWinProb, swing),
        hinglish: guardNumbers(rawNarrative.hinglish, baselineWinProb, counterfactualWinProb, swing),
        plain: guardNumbers(rawNarrative.plain, baselineWinProb, counterfactualWinProb, swing),
        caveat: rawNarrative.caveat || 'Simulations use historical data and are estimates, not predictions.',
      }

      return res.status(200).json({ narrative: finalNarrative })
    }

    if (type === 'explain_swings') {
      const prompt = `You are a cricket analyst explaining key swing moments.

Match: ${matchContext?.team1 || 'Team 1'} vs ${matchContext?.team2 || 'Team 2'}
Target: ${matchContext?.target ?? 'unknown'}

Swing moments (ball index, swing in percentage points):
${matchContext?.swingMoments?.map((m: any) => `Ball ${m.ballIndex + 1}: ${(m.swing * 100).toFixed(1)}pp`).join('\n') || 'None provided'}

For each moment, write ONE clear sentence explaining WHY the win probability shifted at that point. Use only the swing data provided. No invented events. Max 25 words per sentence.`

      const result = await callGroqWithSchema<ExplainSwingsOutput>(prompt, ExplainSwingsSchema)

      return res.status(200).json({
        explanations: result?.explanations || [],
      })
    }

    if (type === 'followup') {
      if (!question) {
        return res.status(400).json({ error: 'Question required for followup' })
      }

      const historyText = Array.isArray(matchContext?.conversationHistory)
        ? matchContext.conversationHistory
            .map((c: any) => `Q: ${c.question}\nA: ${c.answer}`)
            .join('\n\n')
        : 'None'

      const prompt = `You are a cricket analyst answering a follow-up question about a what-if simulation.

Match: ${matchContext?.team1 || 'Team 1'} vs ${matchContext?.team2 || 'Team 2'}
Target: ${matchContext?.target ?? 'unknown'}
Original winner: ${matchContext?.winner || 'unknown'}
Edit applied: ${editSummary}
Baseline win %: ${(baselineWinProb * 100).toFixed(1)}%
Counterfactual win %: ${(counterfactualWinProb * 100).toFixed(1)}%
Swing: ${swing > 0 ? '+' : ''}${(swing * 100).toFixed(1)}pp

Previous Q&A:
${historyText}

Current question: "${question}"

Answer in 2-3 sentences. Use ONLY the simulation results and cricket knowledge. Be concise and respectful. No invented events.`

      const result = await callGroqWithSchema<FollowupOutput>(prompt, FollowupSchema)

      const answer =
        result?.answer ||
        getFallbackFollowup(question, activeEdit, baselineWinProb, counterfactualWinProb, swing)

      return res.status(200).json({ answer })
    }

    return res.status(400).json({ error: 'Invalid type' })
  } catch (error) {
    console.error('AI API error:', error)
    return res.status(500).json({ error: 'Internal server error' })
  }
}