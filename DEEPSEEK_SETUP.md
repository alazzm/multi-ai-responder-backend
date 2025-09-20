# 🆓 DeepSeek Free API Setup Guide

## 🎯 Why Choose DeepSeek?
- **10M FREE tokens per month** (worth ~$20)
- **No credit card required**
- **High-quality responses**
- **Fast API responses**
- **Easy integration**

## 📝 Step-by-Step Setup

### Step 1: Create Free Account
1. **Visit:** [https://platform.deepseek.com/](https://platform.deepseek.com/)
2. **Click:** "Sign Up" or "Get Started"
3. **Enter:** Your email and create password
4. **Verify:** Check email and click verification link

### Step 2: Get API Key
1. **Login** to DeepSeek Platform
2. **Navigate** to "API Keys" section
3. **Click** "Create API Key"
4. **Name** your key (e.g., "Multi-AI-App")
5. **Copy** the generated key (starts with `sk-`)

### Step 3: Add to Your App
1. **Open** your `.env` file in the backend folder
2. **Replace** this line:
   ```
   DEEPSEEK_API_KEY=your_deepseek_api_key_here
   ```
   **With:**
   ```
   DEEPSEEK_API_KEY=sk-your-actual-deepseek-key-here
   ```

### Step 4: Restart Server
```bash
# Stop current server (Ctrl+C)
# Then restart:
cd d:\codes\oneai\backend
node server.js
```

### Step 5: Test in Browser
1. **Open:** http://localhost:3000
2. **Enter prompt:** "Introduce yourself as DeepSeek AI"
3. **Click:** "Ask All AIs"
4. **Switch to DeepSeek tab** to see real response

## 🔍 What You'll Get

### Free Tier Benefits:
- ✅ **10M tokens/month** (approximately 7.5M words)
- ✅ **No expiration** on free tier
- ✅ **Same model quality** as paid tiers
- ✅ **Fast response times**
- ✅ **No rate limiting** for reasonable usage

### API Features:
- ✅ **Chat completions**
- ✅ **Code generation**
- ✅ **Text analysis**
- ✅ **Multiple languages**
- ✅ **Customizable parameters**

## 🚀 Expected Results

**Before API Key:**
```
DeepSeek Response: API key not configured. Please add your DeepSeek API key to the .env file.
```

**After API Key:**
```
DeepSeek Response: Hello! I'm DeepSeek, an AI assistant created by DeepSeek AI. I'm designed to help with a wide range of tasks including answering questions, providing explanations, assisting with coding, creative writing, and much more. I aim to be helpful, accurate, and engaging in our conversations. How can I assist you today?
```

## 🔧 Troubleshooting

### Common Issues:

**1. "API key not configured"**
- ✅ Check `.env` file has correct key
- ✅ Restart server after adding key
- ✅ Make sure no extra spaces in key

**2. "API error: 401"**
- ✅ Verify API key is correct
- ✅ Check key hasn't expired
- ✅ Ensure key has proper permissions

**3. "Network error"**
- ✅ Check internet connection
- ✅ Verify DeepSeek service status
- ✅ Try again in a few minutes

## 💰 Cost Comparison

| AI Service | Free Tier | Cost After Free |
|------------|-----------|-----------------|
| **DeepSeek** | 10M tokens/month | Very low cost |
| OpenAI GPT-3.5 | $5 credit (expires) | $0.002/1K tokens |
| Claude | Limited free | $0.025/1K tokens |
| Gemini | Limited free | Variable pricing |

## 🎯 Next Steps

1. **Get your DeepSeek API key** 
2. **Add it to `.env` file**
3. **Restart your server**
4. **Test the integration**
5. **Enjoy free AI responses!**

## 📚 Additional Resources

- **DeepSeek Documentation:** [https://platform.deepseek.com/docs](https://platform.deepseek.com/docs)
- **API Reference:** [https://platform.deepseek.com/api-docs](https://platform.deepseek.com/api-docs)
- **Pricing:** [https://platform.deepseek.com/pricing](https://platform.deepseek.com/pricing)

---

**🎉 Congratulations!** You're about to add a powerful, free AI to your multi-AI application!
