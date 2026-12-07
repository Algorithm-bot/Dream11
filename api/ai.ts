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

// Initialize Groq client & respect GROQ_MODEL from environment
const GROQ_API_KEY = process.env.GROQ_API_KEY
let resolvedModel = process.env.GROQ_MODEL || 'openai/gpt-oss-120b'

const groqClient = GROQ_API_KEY ? new Groq({ apiKey: GROQ_API_KEY }) : null

// Auto-discover an active chat model if the configured model ID is unavailable
async function pickAvailableGroqModel(): Promise<string | null> {
  if (!groqClient) return null
  try {
    const list = await groqClient.models.list()
    const chatModels = (list.data || [])
      .map(m => m.id)
      .filter(id => !/whisper|guard|tts|playai|vision|embed|allam/i.test(id))

    const preferred = [
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.8-27b',
    ]
    return preferred.find(p => chatModels.includes(p)) || chatModels[0] || null
  } catch (err) {
    console.error('[Groq] Failed to list models:', err)
    return null
  }
}

// Safely extract JSON even if a model wraps output in <think> tags or markdown fences
function extractJsonObject(raw: string): any {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim()

  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1))
    }
    throw new Error(`Invalid JSON from Groq: ${cleaned.slice(0, 120)}`)
  }
}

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

// Compute weighted mean from histogram object or array
function calcDistributionMean(dist: unknown): number | null {
  if (!dist) return null
  if (Array.isArray(dist)) {
    let total = 0
    let sum = 0
    dist.forEach((count, val) => {
      const c = Number(count) || 0
      total += c
      sum += val * c
    })
    return total > 0 ? sum / total : null
  }
  if (typeof dist === 'object') {
    let total = 0
    let sum = 0
    for (const [k, v] of Object.entries(dist as Record<string, unknown>)) {
      const val = Number(k)
      const c = Number(v) || 0
      if (!Number.isNaN(val) && c > 0) {
        total += c
        sum += val * c
      }
    }
    return total > 0 ? sum / total : null
  }
  return null
}

// Extract rich stats from a SimResult object if available
function extractSimStats(simObj: any) {
  if (!simObj || typeof simObj !== 'object') {
    return { expectedScore: null, avgWicketsLost: null }
  }

  const expectedScore =
    typeof simObj.expectedFinalScore === 'number'
      ? simObj.expectedFinalScore
      : calcDistributionMean(simObj.finalScoreDistribution ?? simObj.runsDist)

  // outcomeDistribution.winByWickets stores wickets-in-hand (1..10) on wins
  const avgWicketsInHand = calcDistributionMean(simObj.outcomeDistribution?.winByWickets)
  const avgWicketsLost =
    avgWicketsInHand !== null ? Math.max(0, 10 - avgWicketsInHand) : null

  return { expectedScore, avgWicketsLost }
}

// Format a single edit with optional ball detail lookup
function formatSingleEdit(edit: any, editedBallMap?: Map<string, any>): string {
  if (!edit) return 'counterfactual edit'

  const location =
    typeof edit.over === 'number' && typeof edit.ball === 'number'
      ? `Over ${edit.over}.${edit.ball}`
      : typeof edit.ballIndex === 'number'
        ? `Ball #${edit.ballIndex + 1}`
        : 'selected delivery'

  const key =
    typeof edit.over === 'number' && typeof edit.ball === 'number'
      ? `${edit.over}.${edit.ball}`
      : typeof edit.ballIndex === 'number'
        ? `idx:${edit.ballIndex}`
        : ''

  const ballInfo = key && editedBallMap ? editedBallMap.get(key) : null
  const matchup =
    ballInfo?.batter && ballInfo?.bowler
      ? ` (${ballInfo.batter} vs ${ballInfo.bowler}${ballInfo.originalOutcome ? `, originally ${ballInfo.originalOutcome}` : ''})`
      : ''

  const detail = edit.newOutcome
    ? ` -> changed to "${edit.newOutcome}"`
    : edit.inPlayerId || edit.replacementPlayerId
      ? ` -> swapped to ${edit.inPlayerId || edit.replacementPlayerId}`
      : ''

  return `${String(edit.type || 'edit').replace('_', ' ')} at ${location}${matchup}${detail}`
}

// Format all edits into a readable summary list
function formatAllEditsSummary(edits: any[], editedBalls?: any[]): string {
  if (!edits || edits.length === 0) return 'No edits specified'

  const ballMap = new Map<string, any>()
  if (Array.isArray(editedBalls)) {
    for (const b of editedBalls) {
      if (b.over !== undefined && b.ball !== undefined) {
        ballMap.set(`${b.over}.${b.ball}`, b)
      }
      if (b.ballIndex !== undefined) {
        ballMap.set(`idx:${b.ballIndex}`, b)
      }
    }
  }

  if (edits.length === 1) {
    return formatSingleEdit(edits[0], ballMap)
  }

  return edits.map((ed, i) => `${i + 1}. ${formatSingleEdit(ed, ballMap)}`).join('\n')
}

// Build comprehensive match & simulation context block for prompts
function buildContextBlock(params: {
  matchContext: any
  edits: any[]
  baseline: any
  counterfactual: any
  baselineWinProb: number
  counterfactualWinProb: number
  swing: number
  pValue: string
}): string {
  const {
    matchContext,
    edits,
    baseline,
    counterfactual,
    baselineWinProb,
    counterfactualWinProb,
    swing,
    pValue,
  } = params

  const baseStats = extractSimStats(baseline)
  const cfStats = extractSimStats(counterfactual)

  const ci = Array.isArray(matchContext?.confidenceInterval)
    ? matchContext.confidenceInterval
    : Array.isArray(counterfactual?.confidenceInterval)
      ? counterfactual.confidenceInterval
      : null

  const lines: string[] = [
    `MATCH DETAILS:`,
    `- Fixture: ${matchContext?.team1 || 'Team 1'} (1st innings) vs ${matchContext?.team2 || 'Team 2'} (chasing)`,
    `- Target to win: ${matchContext?.target ?? 'unknown'} runs`,
    `- Actual real-life winner: ${matchContext?.winner || 'unknown'}${matchContext?.actualMargin ? ` (${matchContext.actualMargin})` : ''}`,
  ]

  if (matchContext?.season) lines.push(`- IPL Season: ${matchContext.season}`)
  if (matchContext?.venue) lines.push(`- Venue: ${matchContext.venue}`)
  if (matchContext?.totalChaseBalls) {
    lines.push(`- Total balls in 2nd innings: ${matchContext.totalChaseBalls}`)
  }

  lines.push('', `COUNTERFACTUAL EDITS APPLIED (${edits.length}):`)
  lines.push(formatAllEditsSummary(edits, matchContext?.editedBalls))

  lines.push('', `MONTE CARLO SIMULATION RESULTS (5,000 paired runs per scenario):`)
  lines.push(`- Baseline win probability (real timeline): ${(baselineWinProb * 100).toFixed(1)}%`)
  lines.push(`- Counterfactual win probability (edited timeline): ${(counterfactualWinProb * 100).toFixed(1)}%`)
  lines.push(`- Net win probability swing: ${swing > 0 ? '+' : ''}${(swing * 100).toFixed(1)} percentage points (pp)`)
  lines.push(`- Statistical significance (two-tailed p-value): ${pValue} (${Number(pValue) < 0.05 ? 'statistically significant at p < 0.05' : 'not statistically significant at p >= 0.05'})`)

  if (ci && ci.length === 2) {
    lines.push(`- 95% Confidence Interval on swing: [${Number(ci[0]).toFixed(1)}pp, ${Number(ci[1]).toFixed(1)}pp]`)
  }

  if (baseStats.expectedScore !== null && cfStats.expectedScore !== null) {
    const scoreDiff = cfStats.expectedScore - baseStats.expectedScore
    lines.push(
      `- Expected final chase score: ${cfStats.expectedScore.toFixed(1)} runs (was ${baseStats.expectedScore.toFixed(1)} runs, ${scoreDiff >= 0 ? '+' : ''}${scoreDiff.toFixed(1)} runs)`
    )
  }

  if (baseStats.avgWicketsLost !== null && cfStats.avgWicketsLost !== null) {
    lines.push(
      `- Average wickets lost (in winning chases): ${cfStats.avgWicketsLost.toFixed(1)} wkts (was ${baseStats.avgWicketsLost.toFixed(1)} wkts)`
    )
  }

  if (Array.isArray(matchContext?.battingOrder) && matchContext.battingOrder.length > 0) {
    lines.push(`- Chasing batting lineup: ${matchContext.battingOrder.join(', ')}`)
  }
  if (Array.isArray(matchContext?.bowlingOrder) && matchContext.bowlingOrder.length > 0) {
    lines.push(`- Defending bowlers: ${matchContext.bowlingOrder.join(', ')}`)
  }
  
if (Array.isArray(matchContext?.ballsSummary) && matchContext.ballsSummary.length > 0) {
    lines.push('', `SECOND INNINGS BALL-BY-BALL LOG (Over.Ball: Batter vs Bowler -> Outcome):`)
    lines.push(matchContext.ballsSummary.join('\n'))
  }
  return lines.join('\n')
}

// Number guard - preserves all valid simulation percentages while replacing hallucinated ones
function guardNumbers(
  text: string,
  baseline: number,
  counterfactual: number,
  swing: number,
  ci?: [number, number] | null
): string {
  const allowed = new Set([
    (baseline * 100).toFixed(1),
    (counterfactual * 100).toFixed(1),
    (Math.abs(swing) * 100).toFixed(1),
    Math.round(baseline * 100).toString(),
    Math.round(counterfactual * 100).toString(),
    Math.round(Math.abs(swing) * 100).toString(),
    '5',
    '95',
  ])

  if (Array.isArray(ci) && ci.length === 2) {
    allowed.add(Math.abs(Number(ci[0])).toFixed(1))
    allowed.add(Math.abs(Number(ci[1])).toFixed(1))
  }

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
  commentator: (match: any, _edits: any[], results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    const direction = results.swing > 0 ? 'boosted' : 'dented'
    const chasingTeam = match?.team2 || 'the chasing side'
    const winner = match?.winner || 'the winning side'
    return `What a turn of events! The edit ${direction} ${chasingTeam}'s chances by ${Math.abs(Number(swing))} percentage points. In the original timeline, ${winner} came out on top. But in this alternate reality, the story takes a different path as every delivery rewrites the chase.`
  },
  hinglish: (match: any, _edits: any[], results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    const chasingTeam = match?.team2 || 'chasing team'
    const winner = match?.winner || 'original winner'
    return `Kya baat hai! Edit ne ${chasingTeam} ke chances ko ${Math.abs(Number(swing))}% ${results.swing > 0 ? 'badha diya' : 'ghata diya'}. Asli match mein ${winner} ne jeet liya tha, lekin yeh alternate timeline kuch aur hi kahani bata raha hai.`
  },
  plain: (match: any, _edits: any[], results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    const chasingTeam = match?.team2 || 'the chasing team'
    const winner = match?.winner || 'the original winner'
    return `The edit ${results.swing > 0 ? 'increased' : 'decreased'} ${chasingTeam}'s win probability by ${Math.abs(Number(swing))}%. Originally ${winner} won the match. The Monte Carlo engine ran 5,000 simulations per scenario to estimate this shift.`
  },
}

function getFallbackNarrative(match: any, edits: any[], results: any): NarrativeOutput {
  return {
    commentator: FALLBACK_NARRATIVES.commentator(match, edits, results),
    hinglish: FALLBACK_NARRATIVES.hinglish(match, edits, results),
    plain: FALLBACK_NARRATIVES.plain(match, edits, results),
    caveat: 'Simulations use historical data and are estimates, not predictions.',
  }
}

function getFallbackFollowup(
  question: string,
  edits: any[],
  _baseline: number,
  counterfactual: number,
  swing: number
): string {
  const q = question.toLowerCase()
  const editDesc = edits.length === 1 ? formatSingleEdit(edits[0]) : `${edits.length} edits`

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
  if (!groqClient) {
    console.error('[Groq] Missing GROQ_API_KEY in environment')
    return null
  }

  const jsonSchema = zodToJsonSchema(zodSchema)

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await groqClient.chat.completions.create({
        model: resolvedModel,
        messages: [
          {
            role: 'system',
            content: `You are an expert IPL cricket data analyst for the "What-If Machine" counterfactual simulator. Output ONLY a raw JSON object (no markdown, no explanation) matching this JSON Schema:\n${JSON.stringify(jsonSchema)}`,
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 4096,
        ...(resolvedModel.includes('gpt-oss') ? { reasoning_effort: 'low' as const } : {}),
      })

      const text = response.choices[0]?.message?.content
      if (!text) continue

      const parsed = extractJsonObject(text)
      const validated = zodSchema.safeParse(parsed)
      if (!validated.success) {
        console.error('[Groq] Zod validation failed:', validated.error.flatten())
        continue
      }
      return validated.data
    } catch (error: any) {
      const msg = error?.message || String(error)
      console.error(`[Groq] Attempt ${attempt + 1} failed (${resolvedModel}):`, msg)

      if (msg.includes('model_not_found') || error?.status === 404) {
        const fallbackModel = await pickAvailableGroqModel()
        if (fallbackModel && fallbackModel !== resolvedModel) {
          console.error(`[Groq] Switching model to ${fallbackModel}`)
          resolvedModel = fallbackModel
          continue
        }
      }

      if (attempt === maxRetries - 1) return null
      await new Promise(r => setTimeout(r, 300 * (attempt + 1)))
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
    const allEdits: any[] = Array.isArray(edits) && edits.length > 0 ? edits : edit ? [edit] : []

    if (!type || !matchId) {
      return res.status(400).json({ error: 'Missing required fields: type and matchId' })
    }

    if (question && typeof question === 'string' && question.length > 400) {
      return res.status(400).json({ error: 'Question too long (max 400 characters)' })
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

Ball-by-ball log (recent deliveries):
${matchContext?.recentBalls?.map((b: any) => `${b.over}.${b.ball}: ${b.batter} vs ${b.bowler} - ${b.outcome} (${b.total_runs} runs${b.wicket ? ', W' : ''})`).join('\n') || 'Not provided'}

Previous edits in this conversation: ${formatAllEditsSummary(matchContext?.previousEdits || [])}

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

    if (allEdits.length === 0 || baselineWinProb === undefined || counterfactualWinProb === undefined) {
      return res.status(400).json({ error: 'Missing required simulation fields (edit/edits, baseline, counterfactual)' })
    }

    const swing = counterfactualWinProb - baselineWinProb
    const pValue = calculatePValue(baselineWinProb, counterfactualWinProb, 5000)
    const ci = Array.isArray(matchContext?.confidenceInterval)
      ? matchContext.confidenceInterval
      : Array.isArray(counterfactual?.confidenceInterval)
        ? counterfactual.confidenceInterval
        : null

    const fullContext = buildContextBlock({
      matchContext,
      edits: allEdits,
      baseline,
      counterfactual,
      baselineWinProb,
      counterfactualWinProb,
      swing,
      pValue,
    })

    if (type === 'narrate') {
      const prompt = `You are a cricket commentator writing an alternate timeline story based on a Monte Carlo simulation.

${fullContext}

Write THREE versions (80-120 words each):
1. commentator: Exciting, dramatic, like a live TV broadcast
2. hinglish: Mix of Hindi/English, conversational, IPL fan voice
3. plain: Clear, factual, analytical, no fluff

Also add ONE honest caveat sentence (e.g., "Simulations use historical ball-by-ball matchup priors and are statistical estimates, not guarantees.").

Use ONLY the supplied numbers and facts. Never invent events, never claim a catch was dropped unless explicitly stated in the edit, and respect real players.`

      const narrative = await callGroqWithSchema<NarrativeOutput>(prompt, NarrativeSchema)
      const rawNarrative = narrative || getFallbackNarrative(matchContext, allEdits, { swing })

      const finalNarrative: NarrativeOutput = {
        commentator: guardNumbers(rawNarrative.commentator, baselineWinProb, counterfactualWinProb, swing, ci),
        hinglish: guardNumbers(rawNarrative.hinglish, baselineWinProb, counterfactualWinProb, swing, ci),
        plain: guardNumbers(rawNarrative.plain, baselineWinProb, counterfactualWinProb, swing, ci),
        caveat: rawNarrative.caveat || 'Simulations use historical data and are estimates, not predictions.',
      }

      return res.status(200).json({ narrative: finalNarrative })
    }

    if (type === 'explain_swings') {
      const prompt = `You are a cricket analyst explaining key swing moments.

Match: ${matchContext?.team1 || 'Team 1'} vs ${matchContext?.team2 || 'Team 2'}
Target: ${matchContext?.target ?? 'unknown'}

Swing moments (ball index, swing in percentage points):
${matchContext?.swingMoments?.map((m: any) => `Ball ${m.ballIndex + 1}: ${(m.swing * 100).toFixed(1)}pp${m.batter ? ` (${m.batter} vs ${m.bowler})` : ''}`).join('\n') || 'None provided'}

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

      const historyText = Array.isArray(matchContext?.conversationHistory) && matchContext.conversationHistory.length > 0
        ? matchContext.conversationHistory
            .map((c: any) => `Q: ${c.question}\nA: ${c.answer}`)
            .join('\n\n')
        : 'None'

      const prompt = `You are an expert cricket and statistical analyst answering a user's question about their counterfactual IPL simulation.

${fullContext}

ENGINE METHODOLOGY (use this if the user asks how the simulation or math works):
- Runs 5,000 paired Monte Carlo iterations per timeline using Common Random Numbers (Mulberry32 seeds) to cancel out luck.
- Uses Empirical Bayes shrinkage (k=60) toward phase-specific league averages and Log5 odds-ratio batter-vs-bowler matchup probabilities adjusted for required run rate pressure.
- Strictly uses prior-season historical stats (no hindsight leakage).

Previous Q&A in this session:
${historyText}

User's current question: "${question}"

Instructions:
- Answer directly, clearly, and thoroughly in 2-4 sentences.
- You can answer questions about: the win probability swing, why the edit mattered (or didn't), multiple edits compounding together, average final score/wickets, statistical significance (p-value / confidence interval), cricket strategy/match situation, or how the simulation model works.
- Rely strictly on the provided simulation numbers and real cricket context. Never invent match events not listed above.
- If the user asks about who you are or how this assistant works, explain briefly that you are the AI cricket analyst powered by Groq inside the What-If Machine, here to explain their Monte Carlo simulation results.`

      const result = await callGroqWithSchema<FollowupOutput>(prompt, FollowupSchema)

      const answer =
        result?.answer ||
        getFallbackFollowup(question, allEdits, baselineWinProb, counterfactualWinProb, swing)

      return res.status(200).json({ answer })
    }

    return res.status(400).json({ error: 'Invalid type' })
  } catch (error) {
    console.error('AI API error:', error)
    return res.status(500).json({ error: 'Internal server error' })
  }
}