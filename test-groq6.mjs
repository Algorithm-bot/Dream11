import Groq from 'groq-sdk';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
// Try the available models
const models = [
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'allam-2-7b',
];

const groqClient = new Groq({ apiKey: GROQ_API_KEY });

for (const model of models) {
  console.log(`\n--- Testing ${model} ---`);
  try {
    const response = await groqClient.chat.completions.create({
      model,
      messages: [{ role: 'user', content: 'Say hello in JSON: {"msg": "hello"}' }],
      response_format: { type: 'json_object' },
      temperature: 0.3,
      max_tokens: 100,
    });
    console.log('SUCCESS (json_object):', response.choices[0]?.message?.content);
  } catch (error) {
    console.log('FAILED (json_object):', error?.message);
  }
  
  // Test with json_schema
  try {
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
    
    const response = await groqClient.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: 'You are a cricket analyst. Output only valid JSON matching the provided schema.' },
        { role: 'user', content: 'Test prompt' },
      ],
      response_format: schema,
      temperature: 0.3,
      max_tokens: 1500,
    });
    console.log('SUCCESS (json_schema):', response.choices[0]?.message?.content?.substring(0, 200));
  } catch (error) {
    console.log('FAILED (json_schema):', error?.message);
  }
}
