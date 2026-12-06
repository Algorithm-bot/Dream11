import Groq from 'groq-sdk';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const MODEL = 'qwen/qwen3.8-27b';

const groqClient = new Groq({ apiKey: GROQ_API_KEY });

// Test parse endpoint
const EditSchema = z.object({
  type: z.enum(['change_ball', 'reprieve', 'add_wicket', 'swap_player']),
  ballIndex: z.number().int().min(0).max(119),
  newOutcome: z.string().optional(),
  batterId: z.string().optional(),
  replacementPlayerId: z.string().optional(),
});

const EditWithClarificationSchema = EditSchema.extend({
  clarification: z.string().optional(),
});
const EditJsonSchema = zodToJsonSchema(EditWithClarificationSchema);

const parseSchema = {
  type: 'json_schema',
  json_schema: { name: 'response', schema: EditJsonSchema },
};

// Test followup endpoint
const FollowupSchema = z.object({ answer: z.string() });
const FollowupJsonSchema = zodToJsonSchema(FollowupSchema);
const followupSchema = { type: 'json_schema', json_schema: { name: 'response', schema: FollowupJsonSchema } };

// Test explain_swings endpoint
const ExplainSwingsSchema = z.object({
  explanations: z.array(z.object({
    ballIndex: z.number(),
    description: z.string(),
  })),
});
const ExplainSwingsJsonSchema = zodToJsonSchema(ExplainSwingsSchema);
const explainSwingsSchema = { type: 'json_schema', json_schema: { name: 'response', schema: ExplainSwingsJsonSchema } };

async function testEndpoint(name, prompt, schema) {
  console.log(`\n=== Testing ${name} ===`);
  try {
    const response = await groqClient.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: 'You are a cricket analyst. Output only valid JSON matching the provided schema.' },
        { role: 'user', content: prompt },
      ],
      response_format: schema,
      temperature: 0.3,
      max_tokens: 1500,
    });
    console.log('SUCCESS:', response.choices[0]?.message?.content?.substring(0, 300));
  } catch (error) {
    console.log('FAILED:', error?.message);
  }
}

// Parse test
await testEndpoint('parse', `Match: CSK vs MI, Target: 180
User question: "What if Dhoni hit a six on the last ball?"
Parse into ONE edit.`, parseSchema);

// Followup test
await testEndpoint('followup', `Match: CSK vs MI, Target: 180
Edit: change_ball at ball 1
Baseline: 50%, Counterfactual: 60%, Swing: +10pp
Question: "Why did this change have such a big impact?"
Answer in 2-3 sentences.`, followupSchema);

// Explain swings test
await testEndpoint('explain_swings', `Match: CSK vs MI, Target: 180
Swing moments:
Ball 1: +5.0pp
Ball 10: -3.0pp
Ball 19: +12.0pp
For each, write ONE sentence explaining WHY. Max 25 words.`, explainSwingsSchema);
