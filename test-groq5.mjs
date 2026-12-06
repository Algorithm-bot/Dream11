import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;

const groqClient = new Groq({ apiKey: GROQ_API_KEY });

try {
  // Try to list models if the SDK supports it
  const models = await groqClient.models.list();
  console.log('Available models:');
  models.data?.forEach(m => console.log(`  - ${m.id}: ${m.owned_by || ''}`));
} catch (error) {
  console.log('models.list not available:', error?.message);
  
  // Try making a direct request to the models endpoint
  const response = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { 'Authorization': `Bearer ${GROQ_API_KEY}` }
  });
  const data = await response.json();
  console.log('Models from API:', JSON.stringify(data, null, 2));
}
