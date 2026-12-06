import Groq from 'groq-sdk';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const models = ['qwen/qwen3.8-27b', 'openai/gpt-oss-20b', 'openai/gpt-oss-120b'];

const groqClient = new Groq({ apiKey: GROQ_API_KEY });

const NarrativeSchema = z.object({
  commentator: z.string(),
  hinglish: z.string(),
  plain: z.string(),
  caveat: z.string(),
});
const NarrativeJsonSchema = zodToJsonSchema(NarrativeSchema);

const schema = {
  type: 'json_schema',
  json_schema: {
    name: 'response',
    schema: NarrativeJsonSchema,
  },
};

const prompt = `You are a cricket commentator writing an alternate timeline story.

Match: CSK vs MI
Target: 180
Original winner: CSK
Edit: change_ball at ball 1

Simulation results (5,000 runs):
- Baseline win probability: 50.0%
- Counterfactual win probability: 60.0%
- Swing: +10.0pp
- p-value: 0.045

Write THREE versions (80-120 words each):
1. COMMENTATOR STYLE: Exciting, dramatic, like a TV broadcast
2. HINGLISH STYLE: Mix of Hindi/English, conversational, fan voice
3. PLAIN STYLE: Clear, factual, no fluff

Also add ONE honest caveat sentence (e.g., "This models batting/bowling only; fielding and tactics not simulated.")

Use ONLY the supplied numbers and facts. Never invent events, never claim a catch was dropped unless in data, never predict. Respect real players.`;

for (const model of models) {
  console.log(`\n=== Testing ${model} ===`);
  try {
    const response = await groqClient.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: 'You are a cricket analyst. Output only valid JSON matching the provided schema.' },
        { role: 'user', content: prompt },
      ],
      response_format: schema,
      temperature: 0.3,
      max_tokens: 1500,
    });
    console.log('SUCCESS:', response.choices[0]?.message?.content);
  } catch (error) {
    console.log('FAILED:', error?.message);
  }
}
