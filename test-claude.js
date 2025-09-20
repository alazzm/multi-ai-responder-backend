const fs = require('fs');
const path = require('path');

// Read the AI modules to see current status
const modulesPath = path.join(__dirname, 'data', 'ai-modules.json');
const modules = JSON.parse(fs.readFileSync(modulesPath, 'utf8'));

console.log('Current AI Modules Status:');
modules.forEach(module => {
    console.log(`${module.name}: ${module.enabled ? '✅ Enabled' : '❌ Disabled'}`);
});

// Test Claude specifically
const claudeModule = modules.find(m => m.name === 'Claude');
console.log('\nClaude Configuration:');
console.log(JSON.stringify(claudeModule, null, 2));

// Check environment variables
console.log('\nAPI Keys Status:');
console.log('OPENAI_API_KEY:', process.env.OPENAI_API_KEY ? '✅ Set' : '❌ Missing');
console.log('DEEPSEEK_API_KEY:', process.env.DEEPSEEK_API_KEY ? '✅ Set' : '❌ Missing');
console.log('GOOGLE_API_KEY:', process.env.GOOGLE_API_KEY ? '✅ Set' : '❌ Missing');
console.log('REPLICATE_API_TOKEN:', process.env.REPLICATE_API_TOKEN ? '✅ Set' : '❌ Missing');
console.log('ANTHROPIC_API_KEY:', process.env.ANTHROPIC_API_KEY ? '✅ Set' : '❌ Missing');
