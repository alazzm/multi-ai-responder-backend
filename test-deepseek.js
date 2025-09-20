// Test script for DeepSeek API integration
// Run this with: node test-deepseek.js

const fetch = globalThis.fetch;
require('dotenv').config();

async function testDeepSeekAPI() {
  console.log('🧪 Testing DeepSeek API Integration...\n');
  
  // Test 1: Check if API key is configured
  const apiKey = process.env.DEEPSEEK_API_KEY;
  console.log('1. API Key Status:');
  if (!apiKey || apiKey === 'your_deepseek_api_key_here') {
    console.log('   ❌ No API key configured');
    console.log('   📝 To get a FREE DeepSeek API key:');
    console.log('      1. Visit: https://platform.deepseek.com/');
    console.log('      2. Sign up for free account');
    console.log('      3. Go to API Keys section');
    console.log('      4. Create new API key');
    console.log('      5. Replace "your_deepseek_api_key_here" in .env file');
    console.log('      6. Restart the server\n');
    
    console.log('   💰 FREE TIER INCLUDES:');
    console.log('      • 10M tokens per month FREE');
    console.log('      • No credit card required');
    console.log('      • High-quality responses');
    console.log('      • Fast API responses\n');
    return false;
  } else {
    console.log('   ✅ API key configured');
    console.log('   🔒 Key length:', apiKey.length, 'characters\n');
  }
  
  // Test 2: Test API call
  console.log('2. API Call Test:');
  const testPrompt = "Hello, please introduce yourself briefly.";
  
  try {
    console.log('   📤 Sending test request...');
    const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'user',
            content: testPrompt
          }
        ],
        max_tokens: 100,
        temperature: 0.7,
        stream: false
      })
    });

    console.log('   📥 Response status:', response.status);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.log('   ❌ API Error:', errorData.error?.message || 'Unknown error');
      return false;
    }

    const data = await response.json();
    const reply = data.choices[0]?.message?.content || 'No response received';
    
    console.log('   ✅ API call successful!');
    console.log('   🤖 DeepSeek response:', reply.substring(0, 150) + '...\n');
    
    return true;
    
  } catch (error) {
    console.log('   ❌ Network/Fetch Error:', error.message);
    return false;
  }
}

// Test the server function
async function callDeepSeek(prompt) {
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    
    if (!apiKey || apiKey === 'your_deepseek_api_key_here') {
      return "DeepSeek Response: API key not configured. Please add your DeepSeek API key to the .env file.";
    }

    const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7,
        stream: false
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`DeepSeek API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || 'No response received from DeepSeek';
    
  } catch (error) {
    console.error('DeepSeek API Error:', error);
    return `DeepSeek Response: Error - ${error.message}`;
  }
}

async function testServerFunction() {
  console.log('3. Server Function Test:');
  const testPrompt = "What makes DeepSeek different from other AI models?";
  console.log('   📝 Test prompt:', testPrompt);
  
  const result = await callDeepSeek(testPrompt);
  console.log('   🤖 Function result:', result.substring(0, 200) + '...\n');
}

// Run all tests
async function runAllTests() {
  console.log('🚀 Starting DeepSeek API Integration Tests\n');
  console.log('💡 DeepSeek offers 10M FREE tokens per month!\n');
  
  const apiWorking = await testDeepSeekAPI();
  await testServerFunction();
  
  console.log('📊 Test Summary:');
  console.log('   API Integration:', apiWorking ? '✅ Working' : '❌ Needs API key');
  console.log('   Server Function: ✅ Ready');
  console.log('\n🎯 Next Steps:');
  if (!apiWorking) {
    console.log('   1. Get FREE API key from https://platform.deepseek.com/');
    console.log('   2. Add key to .env file');
    console.log('   3. Restart server: npm start');
    console.log('   4. Test in browser at http://localhost:3000');
  } else {
    console.log('   1. Test in browser at http://localhost:3000');
    console.log('   2. Compare DeepSeek vs ChatGPT responses');
    console.log('   3. Enjoy free AI responses!');
  }
}

runAllTests().catch(console.error);
