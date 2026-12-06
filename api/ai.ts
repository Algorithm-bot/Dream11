import type { VercelRequest, VercelResponse } from '@vercel/node'
import { GoogleGenAI } from '@google/genai'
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
  return (req.headers['x-forwarded-for'] as string) ||
         (req.headers['x-real-ip'] as string) ||
         'unknown'
}

// Initialize Gemini client
const GEMINI_API_KEY = process.env.GEMINI_API_KEY
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'

let aiClient: GoogleGenAI | null = null
if (GEMINI_API_KEY) {
  aiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
}

// Number guard - ensure numbers in narrative match simulation
function guardNumbers(text: string, baseline: number, counterfactual: number, swing: number): string {
  const baselinePct = (baseline * 100).toFixed(1)
  const counterfactualPct = (counterfactual * 100).toFixed(1)
  const swingPct = (Math.abs(swing) * 100).toFixed(1)

  // Replace any percentage-like numbers that don't match
  return text
    .replace(/\d+\.?\d*%\s*(?:win|probability|chance)/gi, `${counterfactualPct}% win probability`)
    .replace(/\d+\.?\d*\s*percentage\s*points?/gi, `${swingPct} percentage points`)
}

// Zod schemas for structured output
const EditSchema = z.object({
  type: z.enum(['change_ball', 'reprieve', 'add_wicket', 'swap_player']),
  ballIndex: z.number().int().min(0).max(119),
  newOutcome: z.string().optional(),
  batterId: z.string().optional(),
  replacementPlayerId: z.string().optional(),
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
  explanations: z.array(z.object({
    ballIndex: z.number(),
    description: z.string(),
  })),
})

// JSON Schema versions for Gemini API
const EditJsonSchema = zodToJsonSchema(EditSchema)
const NarrativeJsonSchema = zodToJsonSchema(NarrativeSchema)
const FollowupJsonSchema = zodToJsonSchema(FollowupSchema)
const ExplainSwingsJsonSchema = zodToJsonSchema(ExplainSwingsSchema)

// Fallback narratives (used when AI is unavailable)
const FALLBACK_NARRATIVES = {
  commentator: (match: any, edit: any, results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    const direction = results.swing > 0 ? 'boosted' : 'dented'
    return `What a turn of events! The edit ${direction} ${match.team2}'s chances by ${Math.abs(swing)} percentage points. In the original timeline, ${match.winner} pulled off a stunning chase. But in this alternate reality, the story takes a different path. The crowd holds its breath as every ball rewrites destiny.`
  },
  hinglish: (match: any, edit: any, results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    return `Kya baat hai! Edit ne ${match.team2} ke chances ko ${Math.abs(swing)}% ${results.swing > 0 ? 'badha diya' : 'ghata diya'}. Asli match mein ${match.winner} ne jeet liya tha, lekin yeh alternate timeline kuch aur hi kahani bata raha hai. Har ball ke saath match ka hisaab badal raha hai.`
  },
  plain: (match: any, edit: any, results: any) => {
    const swing = (results.swing * 100).toFixed(1)
    return `The edit ${results.swing > 0 ? 'increased' : 'decreased'} ${match.team2}'s win probability by ${Math.abs(swing)}%. Originally ${match.winner} won the chase. In this alternate timeline, the outcome shifts. The simulation ran 5,000 times to estimate this change.`
  },
}

function getFallbackNarrative(match: any, edit: any, results: any) {
  return {
    commentator: FALLBACK_NARRATIVES.commentator(match, edit, results),
    hinglish: FALLBACK_NARRATIVES.hinglish(match, edit, results),
    plain: FALLBACK_NARRATIVES.plain(match, edit, results),
    caveat: 'Simulations use historical data and are estimates, not predictions.',
  }
}

function getFallbackFollowup(question: string, edit: any, baseline: number, counterfactual: number, swing: number): string {
  const q = question.toLowerCase()

  if (q.includes('why') || q.includes('reason')) {
    return `The ${edit.type.replace('_', ' ')} at ball ${edit.ballIndex + 1} changed the match state significantly. The swing of ${(swing * 100).toFixed(1)}pp reflects how this single moment altered the probability landscape across 5,000 simulations.`
  }

  if (q.includes('earlier') || q.includes('later') || q.includes('timing')) {
    return `Timing is crucial in cricket. An edit earlier in the innings has more balls to compound its effect, while a late edit has higher leverage per ball but less time to recover. The exact impact depends on the match situation at that moment.`
  }

  if (q.includes('compare') || q.includes('other') || q.includes('famous')) {
    return `This chase is comparable to other dramatic IPL finishes. The ${(counterfactual * 100).toFixed(1)}% counterfactual win probability puts it in similar territory to other last-over thrillers.`
  }

  if (q.includes('player') || q.includes('impact') || q.includes('batter') || q.includes('bowler')) {
    return `In the counterfactual simulation, the changed match state altered the pressure on subsequent batters and bowlers. The model accounts for phase-specific performance and required run rate effects.`
  }

  return `That's a great question! The simulation shows a ${(swing * 100).toFixed(1)}pp swing from the edit. The odds-ratio model with shrinkage and chase pressure adjustment captures how single moments cascade through the innings.`
}

async function callGeminiWithSchema<T>(
  prompt: string,
  jsonSchema: any,
  maxRetries = 2
): Promise<T | null> {
  if (!aiClient) return null

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await aiClient.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: jsonSchema,
          temperature: 0.3,
          maxOutputTokens: 1000,
        },
      })

      const text = response.text
      if (!text) return null

      const parsed = JSON.parse(text)
      return parsed as T
    } catch (error) {
      console.error(`Gemini attempt ${attempt + 1} failed:`, error)
      if (attempt === maxRetries - 1) return null
      // Wait before retry
      await new Promise(r => setTimeout(r, 500 * (attempt + 1)))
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
  if (JSON.stringify(req.body).length > 50000) {
    return res.status(413).json({ error: 'Request too large' })
  }

  try {
    const { type, matchId, edit, baseline, counterfactual, question, matchContext } = req.body

    // Validate required fields
    if (!type || !matchId || !edit || baseline === undefined || counterfactual === undefined) {
      return res.status(400).json({ error: 'Missing required fields' })
    }

    // Cap input text length
    if (question && question.length > 300) {
      return res.status(400).json({ error: 'Question too long (max 300 characters)' })
    }

    const swing = counterfactual - baseline

    // Load fallback narratives if available
    let fallbackNarrative = null
    try {
      const fallbackRes = await fetch(`https://${req.headers.host}/data/narratives/${matchId}.json`)
      if (fallbackRes.ok) {
        fallbackNarrative = await fallbackRes.json()
      }
    } catch {
      // Ignore, will use generated fallbacks
    }

    if (type === 'parse') {
      // Parse plain English into Edit object
      if (!question) {
        return res.status(400).json({ error: 'Question required for parse mode' })
      }

      const prompt = `You are a cricket analyst parsing a fan's what-if question into a structured edit.

Match context:
- Match: ${matchContext?.team1} vs ${matchContext?.team2}
- Target: ${matchContext?.target}
- Batting order: ${matchContext?.battingOrder?.join(', ') || 'unknown'}
- Bowling order: ${matchContext?.bowlingOrder?.join(', ') || 'unknown'}

Ball-by-ball log (last 20 balls):
${matchContext?.recentBalls?.map((b: any) => `${b.over}.${b.ball}: ${b.batter} vs ${b.bowler} - ${b.outcome} (${b.total_runs} runs${b.wicket ? ', W' : ''})`).join('\n') || 'Not provided'}

Previous edits in this conversation: ${matchContext?.previousEdits?.map((e: any) => `${e.type} at ball ${e.ballIndex}`).join(', ') || 'None'}

User question: "${question}"

Parse this into ONE edit. Return JSON matching the schema exactly.
- change_ball: change the outcome of a specific ball
- reprieve: turn a wicket into a dot (batter survives)
- add_wicket: force a dismissal on a ball
- swap_player: replace a batter with another player

If ambiguous, return a clarifying question in a "clarification" field instead of the edit.`

      const EditWithClarificationSchema = EditSchema.extend({
        clarification: z.string().optional(),
      })
      const EditWithClarificationJsonSchema = zodToJsonSchema(EditWithClarificationSchema)

      const parsed = await callGeminiWithSchema(prompt, EditWithClarificationJsonSchema)

      if (!parsed) {
        return res.status(500).json({ error: 'Failed to parse question' })
      }

      if (parsed.clarification) {
        return res.status(200).json({ clarification: parsed.clarification })
      }

      // Validate the edit
      if (parsed.ballIndex < 0 || parsed.ballIndex >= 120) {
        return res.status(400).json({ error: 'Invalid ball index' })
      }

      return res.status(200).json({ edit: parsed })
    }

    if (type === 'narrate') {
      // Generate narrative in three styles
      const prompt = `You are a cricket commentator writing an alternate timeline story.

Match: ${matchContext?.team1} vs ${matchContext?.team2}
Target: ${matchContext?.target}
Original winner: ${matchContext?.winner}
Edit: ${edit.type} at ball ${edit.ballIndex + 1}${edit.newOutcome ? ` (${edit.newOutcome})` : ''}${edit.replacementPlayerId ? ` (swapped to ${edit.replacementPlayerId})` : ''}

Simulation results (5,000 runs):
- Baseline win probability: ${(baseline * 100).toFixed(1)}%
- Counterfactual win probability: ${(counterfactual * 100).toFixed(1)}%
- Swing: ${swing > 0 ? '+' : ''}${(swing * 100).toFixed(1)}pp
${(() => {
        if (swing === 0) return '1.000';
        const denom = Math.sqrt(2 * (baseline * (1 - baseline) / 5000 + counterfactual * (1 - counterfactual) / 5000));
        const z = Math.abs(swing) / denom;
        const p = 2 * (1 - 0.5 * (1 + Math.erf(z)));
        return p.toFixed(3);
      })()}

Write THREE versions (80-120 words each):
1. COMMENTATOR STYLE: Exciting, dramatic, like a TV broadcast
2. HINGLISH STYLE: Mix of Hindi/English, conversational, fan voice
3. PLAIN STYLE: Clear, factual, no fluff

Also add ONE honest caveat sentence (e.g., "This models batting/bowling only; fielding and tactics not simulated.")

Use ONLY the supplied numbers and facts. Never invent events, never claim a catch was dropped unless in data, never predict. Respect real players.`

      const narrative = await callGeminiWithSchema(prompt, NarrativeJsonSchema)

      let finalNarrative = narrative || getFallbackNarrative(matchContext, edit, { swing })

      // Apply number guard
      if (finalNarrative) {
        finalNarrative = {
          commentator: guardNumbers(finalNarrative.commentator, baseline, counterfactual, swing),
          hinglish: guardNumbers(finalNarrative.hinglish, baseline, counterfactual, swing),
          plain: guardNumbers(finalNarrative.plain, baseline, counterfactual, swing),
          caveat: finalNarrative.caveat || 'Simulations use historical data and are estimates, not predictions.',
        }
      } else {
        finalNarrative = getFallbackNarrative(matchContext, edit, { swing })
      }

      return res.status(200).json({ narrative: finalNarrative })
    }

    if (type === 'explain_swings') {
      // Generate one-sentence explanations for swing moments
      const prompt = `You are a cricket analyst explaining key swing moments.

Match: ${matchContext?.team1} vs ${matchContext?.team2}
Target: ${matchContext?.target}

Swing moments (ball index, swing in percentage points):
${matchContext?.swingMoments?.map((m: any) => `Ball ${m.ballIndex + 1}: ${(m.swing * 100).toFixed(1)}pp`).join('\n') || 'None provided'}

For each moment, write ONE clear sentence explaining WHY the win probability shifted at that point. Use only the swing data provided. No invented events. Max 25 words per sentence.`

      const result = await callGeminiWithSchema(prompt, ExplainSwingsJsonSchema)

      return res.status(200).json({
        explanations: result?.explanations || []
      })
    }

    if (type === 'followup') {
      if (!question) {
        return res.status(400).json({ error: 'Question required for followup' })
      }

      const prompt = `You are a cricket analyst answering a follow-up question about a what-if simulation.

Match: ${matchContext?.team1} vs ${matchContext?.team2}
Target: ${matchContext?.target}
Original winner: ${matchContext?.winner}
Edit applied: ${edit.type} at ball ${edit.ballIndex + 1}${edit.newOutcome ? ` (${edit.newOutcome})` : ''}
Baseline win %: ${(baseline * 100).toFixed(1)}%
Counterfactual win %: ${(counterfactual * 100).toFixed(1)}%
Swing: ${swing > 0 ? '+' : ''}${(swing * 100).toFixed(1)}pp

Previous Q&A: ${matchContext?.conversationHistory?.map((c: any) => `Q: ${c.question}\nA: ${c.answer}`).join('\n\n') || 'None'}

Current question: "${question}"

Answer in 2-3 sentences. Use ONLY the simulation results and cricket knowledge. Be concise and respectful. No invented events.`

      const result = await callGeminiWithSchema(prompt, FollowupJsonSchema)

      const answer = result?.answer || getFallbackFollowup(question, edit, baseline, counterfactual, swing)

      return res.status(200).json({ answer })
    }

    return res.status(400).json({ error: 'Invalid type' })
  } catch (error) {
    console.error('AI API error:', error)
    return res.status(500).json({ error: 'Internal server error' })
  }
}