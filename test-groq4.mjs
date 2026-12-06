import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
// Try newer models
const models = [
  'llama-3.3-70b-specdec',
  'llama-3.1-70b-specdec',
  'llama-3.2-1b-preview',
  'llama-3.2-3b-preview',
  'qwen-2.5-32b',
  'qwen-2.5-coder-32b',
  'deepseek-r1-distill-llama-70b',
];

const groqClient = new Groq({ apiKey: GROQ_API_KEY });

for (const model of models) {
  console.log(`\n--- Testing ${model} ---`);
  try {
    const response = await groqClient.chat.completions.create({
      model,
      messages: [{ role: 'user', content: 'Say hello' }],
      temperature: 0.3,
      max_tokens: 50,
    });
    console.log('SUCCESS:', response.choices[0]?.message?.content);
  } catch (error) {
    console.log('FAILED:', error?.message);
  }
}
