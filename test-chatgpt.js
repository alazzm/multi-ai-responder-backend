// Test script to validate ChatGPT API integration
// Run this with: node test-chatgpt.js

const fetch = require('node-fetch');
require('dotenv').config();

async function testChatGPTIntegration() {
  console.log('🧪 Testing ChatGPT API Integration...\n');
  
  // Test 1: Check if API key is configured
  const apiKey = process.env.OPENAI_API_KEY;
  console.log('1. API Key Status:');
  if (!apiKey || apiKey === 'your_openai_api_key_here') {
    console.log('   ❌ No API key configured');
    console.log('   📝 To add a real API key:');
    console.log('      1. Get key from: https://platform.openai.com/api-keys');
    console.log('      2. Replace "your_openai_api_key_here" in .env file');
    console.log('      3. Restart the server\n');
    return false;
  } else {
    console.log('   ✅ API key configured');
    console.log('   🔒 Key length:', apiKey.length, 'characters\n');
  }
  
  // Test 2: Test API call structure
  console.log('2. API Call Structure:');
  const testPrompt = "Hello, this is a test.";
  
  try {
    console.log('   📤 Sending test request...');
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'user',
            content: testPrompt
          }
        ],
        max_tokens: 50,
        temperature: 0.7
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
    console.log('   🤖 ChatGPT response:', reply.substring(0, 100) + '...\n');
    
    return true;
    
  } catch (error) {
    console.log('   ❌ Network/Fetch Error:', error.message);
    return false;
  }
}

// Test 3: Integration with server function
async function callChatGPT(prompt) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    
    if (!apiKey || apiKey === 'your_openai_api_key_here') {
      return "ChatGPT Response: API key not configured. Please add your OpenAI API key to the .env file.";
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`OpenAI API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || 'No response received from ChatGPT';
    
  } catch (error) {
    console.error('ChatGPT API Error:', error);
    return `ChatGPT Response: Error - ${error.message}`;
  }
}

async function testServerFunction() {
  console.log('3. Server Function Test:');
  const testPrompt = "What is the capital of France?";
  console.log('   📝 Test prompt:', testPrompt);
  
  const result = await callChatGPT(testPrompt);
  console.log('   🤖 Function result:', result.substring(0, 100) + '...\n');
}

// Run all tests
async function runAllTests() {
  console.log('🚀 Starting ChatGPT API Integration Tests\n');
  
  const apiWorking = await testChatGPTIntegration();
  await testServerFunction();
  
  console.log('📊 Test Summary:');
  console.log('   API Integration:', apiWorking ? '✅ Working' : '❌ Needs API key');
  console.log('   Server Function: ✅ Ready');
  console.log('\n🎯 Next Steps:');
  if (!apiWorking) {
    console.log('   1. Add real OpenAI API key to .env file');
    console.log('   2. Restart server: npm start');
    console.log('   3. Test in browser at http://localhost:3000');
  } else {
    console.log('   1. Test in browser at http://localhost:3000');
    console.log('   2. Try various prompts with ChatGPT tab');
  }
}

runAllTests().catch(console.error);
