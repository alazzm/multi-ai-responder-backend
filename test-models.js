const fetch = require('node-fetch');

async function testAllModels() {
    const baseURL = 'http://localhost:3000';
    const testPrompt = 'What is 2+2? Give a very short answer.';
    
    console.log('🧪 Testing all AI models...\n');
    
    try {
        const response = await fetch(`${baseURL}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: testPrompt })
        });
        
        const data = await response.json();
        
        console.log('📊 Test Results:');
        console.log('================');
        
        if (data.responses) {
            Object.entries(data.responses).forEach(([model, response]) => {
                const status = response.includes('Error') ? '❌' : '✅';
                console.log(`${status} ${model}: ${response.substring(0, 100)}${response.length > 100 ? '...' : ''}`);
            });
        }
        
        console.log('\n🔄 Generating more test data...');
        
        // Generate a few more requests to populate analytics
        const testPrompts = [
            'What is the capital of France?',
            'Explain AI in one sentence.',
            'What is 5 * 6?',
            'Name a famous scientist.'
        ];
        
        for (const prompt of testPrompts) {
            await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second between requests
            
            try {
                await fetch(`${baseURL}/api/chat`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ prompt })
                });
                console.log(`✓ Sent: "${prompt}"`);
            } catch (error) {
                console.log(`✗ Failed: "${prompt}"`);
            }
        }
        
        console.log('\n✅ Test completed! Check the admin panel analytics tab for usage data.');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

testAllModels();
