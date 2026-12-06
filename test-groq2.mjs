import Groq from 'groq-sdk';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
// Try a currently supported model
const GROQ_MODEL = 'llama-3.3-70b-versatile';

console.log('API Key:', GROQ_API_KEY?.substring(0, 10) + '...');
console.log('Model:', GROQ_MODEL);

const groqClient = new Groq({ apiKey: GROQ_API_KEY });

const NarrativeSchema = z.object({
  commentator: z.string(),
  hinglish: z.string(),
  plain: z.string(),
  caveat: z.string(),
});

const NarrativeJsonSchema = zodToJsonSchema(NarrativeSchema);
console.log('Schema:', JSON.stringify(NarrativeJsonSchema, null, 2));

const schema = {
  type: 'json_schema',
  json_schema: {
    name: 'response',
    schema: NarrativeJsonSchema,
  },
};

try {
  const response = await groqClient.chat.completions.create({
    model: GROQ_MODEL,
    messages: [
      { role: 'system', content: 'You are a cricket analyst. Output only valid JSON matching the provided schema.' },
      { role: 'user', content: 'Test prompt' },
    ],
    response_format: schema,
    temperature: 0.3,
    max_tokens: 1500,
  });

  console.log('Response:', response.choices[0]?.message?.content);
} catch (error) {
  console.error('Error:', error?.message);
  console.error('Status:', error?.status);
  console.error('Response data:', JSON.stringify(error?.response?.data, null, 2));
}
