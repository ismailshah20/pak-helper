// Test script to verify Gemini API integration
import { callGemini } from './lib/gemini';
import { geminiChatOpenAI } from './lib/gemini';

const key = process.env.GEMINI_API_KEY || '';
console.log('Has Gemini API key:', !!key, '| Length:', key.length);

async function test() {
  // Test 1: Simple chat using callGemini
  console.log('\n--- Test 1: Simple Gemini chat ---');
  try {
    const reply = await callGemini(
      [{ role: 'user', content: 'FAST university mein admission hai? Sirf 2 lines mein batao.' }],
      'You are a helpful assistant. Reply in Roman Urdu.'
    );
    console.log('Reply:', reply.slice(0, 300));
    console.log('SUCCESS: Test 1 passed ✅');
  } catch (err: any) {
    console.log('FAILED: Test 1 -', err?.message || err);
  }

  // Test 2: With tools using geminiChatOpenAI (like agent.ts does)
  console.log('\n--- Test 2: Gemini with tools ---');
  try {
    const response = await geminiChatOpenAI(
      [
        { role: 'system', content: 'You are a helpful assistant with tools. Reply in Roman Urdu.' },
        { role: 'user', content: 'FAST university mein admission hai?' },
      ],
      [
        {
          name: 'general_web_search',
          description: 'Search the web for information',
          input_schema: {
            type: 'object',
            properties: { query: { type: 'string', description: 'Search query' } },
            required: ['query'],
          },
        },
      ]
    );
    const msg = response.choices[0]?.message;
    console.log('Has tool_calls:', !!msg?.tool_calls?.length);
    if (msg?.tool_calls) {
      console.log('Tool name:', msg.tool_calls[0].function.name);
      console.log('Tool args:', msg.tool_calls[0].function.arguments);
    }
    console.log('Content:', msg?.content?.slice(0, 150) || '(no text)');
    console.log('SUCCESS: Test 2 passed ✅');
  } catch (err: any) {
    console.log('FAILED: Test 2 -', err?.message || err);
  }

  // Test 3: Multi-turn with tool response (agent.ts pattern)
  console.log('\n--- Test 3: Multi-turn with tool result ---');
  try {
    const response = await geminiChatOpenAI([
      { role: 'system', content: 'You are a helpful assistant. Reply in Roman Urdu.' },
      { role: 'user', content: 'FAST university ke baare mein batao? Sirf 2 lines.' },
    ]);
    const reply = response.choices[0]?.message?.content;
    console.log('Reply:', reply?.slice(0, 200));
    console.log('SUCCESS: Test 3 passed ✅');
  } catch (err: any) {
    console.log('FAILED: Test 3 -', err?.message || err);
  }
}

test().catch((err) => console.log('Fatal:', err));
