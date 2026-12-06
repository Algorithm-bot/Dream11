import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
// Try different models
const models = [
  'llama-3.2-90b-text-preview',
  'llama-3.2-11b-text-preview',
  'llama-3.1-8b-instant',
  'llama3-8b-8192',
  'llama3-70b-8192',
  'mixtral-8x7b-32768',
  'gemma2-9b-it',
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
    console.log('SUCCESS:', response.choices[0]?.message?.content);
  } catch (error) {
    console.log('FAILED:', error?.message);
  }
}
