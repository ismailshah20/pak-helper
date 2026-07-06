// Direct test of web search functions without running the full server
import { webSearchWithFallback } from './lib/webSearchApi.js';

async function testWebSearch() {
  console.log('=== Testing DuckDuckGo Web Search ===\n');
  
  try {
    console.log('Query: NUST university Pakistan admission 2025 programs requirements deadline fee');
    const result = await webSearchWithFallback('NUST university Pakistan admission 2025 programs requirements deadline fee');
    console.log('\n--- Result ---');
    console.log('Answer:', result.answer);
    console.log('\nResults count:', result.results.length);
    result.results.forEach((r, i) => {
      console.log(`\n[${i+1}] ${r.title}`);
      console.log(`    URL: ${r.url}`);
      console.log(`    Snippet: ${r.snippet.substring(0, 100)}...`);
    });
  } catch (err) {
    console.error('ERROR:', err);
  }

  console.log('\n\n=== Testing Job Search Query ===\n');
  
  try {
    console.log('Query: Software Engineer jobs Pakistan 2025 rozee.pk OR mustakbil.com');
    const result2 = await webSearchWithFallback('Software Engineer jobs Pakistan 2025 rozee.pk OR mustakbil.com');
    console.log('\n--- Result ---');
    console.log('Answer:', result2.answer);
    console.log('\nResults count:', result2.results.length);
    result2.results.forEach((r, i) => {
      console.log(`\n[${i+1}] ${r.title}`);
      console.log(`    URL: ${r.url}`);
      console.log(`    Snippet: ${r.snippet.substring(0, 100)}...`);
    });
  } catch (err) {
    console.error('ERROR:', err);
  }
}

testWebSearch();
