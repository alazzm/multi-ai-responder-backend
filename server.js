const express = require('express');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
require('dotenv').config();

// Import services and middleware
const authService = require('./services/authService');
const aiModulesService = require('./services/aiModulesService');
const usageTracker = require('./services/usageTracker');
const {
  generalLimiter,
  authLimiter,
  apiLimiter,
  authenticateToken,
  requireRole,
  handleValidationErrors,
  loginValidation,
  setupValidation,
  moduleValidation,
  idValidation,
  securityHeaders,
  errorHandler
} = require('./middleware/security');

// Use built-in fetch in Node.js 18+
const fetch = globalThis.fetch;

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false
}));

app.use(securityHeaders);
app.use(generalLimiter);

// CORS configuration
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://your-frontend-url.vercel.app', 'https://your-frontend-url.netlify.app']
    : ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining']
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

// Admin Authentication Routes
app.get('/api/admin/setup-status', async (req, res) => {
  try {
    const requiresSetup = await authService.requiresSetup();
    res.json({ requiresSetup });
  } catch (error) {
    console.error('Setup status error:', error);
    res.status(500).json({ error: 'Failed to check setup status' });
  }
});

app.post('/api/admin/setup', authLimiter, setupValidation, handleValidationErrors, async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const result = await authService.setupInitialAdmin(username, email, password);
    res.json(result);
  } catch (error) {
    console.error('Setup error:', error);
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/admin/login', authLimiter, loginValidation, handleValidationErrors, async (req, res) => {
  try {
    const { username, password } = req.body;
    const result = await authService.authenticateAdmin(username, password);
    res.json(result);
  } catch (error) {
    console.error('Login error:', error);
    res.status(401).json({ error: error.message });
  }
});

app.post('/api/admin/logout', authenticateToken, (req, res) => {
  // In a stateless JWT system, logout is handled client-side
  res.json({ message: 'Logged out successfully' });
});

app.post('/api/admin/change-password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long' });
    }

    const result = await authService.changePassword(req.admin.id, currentPassword, newPassword);
    res.json(result);
  } catch (error) {
    console.error('Change password error:', error);
    res.status(400).json({ error: error.message });
  }
});

// AI Modules Management Routes
app.get('/api/admin/modules', authenticateToken, async (req, res) => {
  try {
    const modules = await aiModulesService.getAllModules();
    res.json({ modules });
  } catch (error) {
    console.error('Get modules error:', error);
    res.status(500).json({ error: 'Failed to fetch AI modules' });
  }
});

app.get('/api/admin/modules/:id', authenticateToken, idValidation, handleValidationErrors, async (req, res) => {
  try {
    const module = await aiModulesService.getModuleById(req.params.id);
    if (!module) {
      return res.status(404).json({ error: 'Module not found' });
    }
    res.json({ module });
  } catch (error) {
    console.error('Get module error:', error);
    res.status(500).json({ error: 'Failed to fetch AI module' });
  }
});

app.post('/api/admin/modules', authenticateToken, requireRole('admin'), moduleValidation, handleValidationErrors, async (req, res) => {
  try {
    const validationErrors = aiModulesService.validateModule(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({ error: 'Validation failed', details: validationErrors });
    }

    const module = await aiModulesService.createModule(req.body);
    res.status(201).json({ module, message: 'AI module created successfully' });
  } catch (error) {
    console.error('Create module error:', error);
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/admin/modules/:id', authenticateToken, requireRole('admin'), idValidation, moduleValidation, handleValidationErrors, async (req, res) => {
  try {
    const validationErrors = aiModulesService.validateModule(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({ error: 'Validation failed', details: validationErrors });
    }

    const module = await aiModulesService.updateModule(req.params.id, req.body);
    res.json({ module, message: 'AI module updated successfully' });
  } catch (error) {
    console.error('Update module error:', error);
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/admin/modules/:id', authenticateToken, requireRole('admin'), idValidation, handleValidationErrors, async (req, res) => {
  try {
    const deletedModule = await aiModulesService.deleteModule(req.params.id);
    res.json({ module: deletedModule, message: 'AI module deleted successfully' });
  } catch (error) {
    console.error('Delete module error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Usage Statistics API endpoints
app.get('/api/admin/usage/dashboard', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const stats = await usageTracker.getDashboardStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch usage statistics' });
  }
});

app.get('/api/admin/usage/weekly', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const weeklyStats = await usageTracker.getWeeklyStats();
    res.json(weeklyStats);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch weekly statistics' });
  }
});

app.get('/api/admin/usage/models', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const modelStats = await usageTracker.getModelStats();
    res.json(modelStats);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch model statistics' });
  }
});

app.patch('/api/admin/modules/:id/toggle', authenticateToken, requireRole('admin'), idValidation, handleValidationErrors, async (req, res) => {
  try {
    const { enabled } = req.body;
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'Enabled must be a boolean value' });
    }

    const module = await aiModulesService.toggleModule(req.params.id, enabled);
    res.json({ module, message: `AI module ${enabled ? 'enabled' : 'disabled'} successfully` });
  } catch (error) {
    console.error('Toggle module error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Enhanced AI calling function using dynamic modules
async function callAIModule(moduleId, prompt, conversationContext = []) {
  const startTime = Date.now();
  try {
    const module = await aiModulesService.getModuleById(moduleId);
    
    if (!module) {
      await usageTracker.trackRequest(moduleId, false, 0, 'Module not found');
      return `${moduleId} Response: Module not found`;
    }

    if (!module.enabled) {
      await usageTracker.trackRequest(moduleId, false, 0, 'Module disabled');
      return `${module.name} Response: Module is currently disabled`;
    }

    const apiKey = process.env[module.apiKeyEnvVar];
    
    if (!apiKey) {
      const error = `API key not configured. Please add ${module.apiKeyEnvVar} to environment variables.`;
      await usageTracker.trackRequest(moduleId, false, 0, error);
      return `${module.name} Response: ${error}`;
    }

    // Build conversation messages array
    let messages = [];
    
    // Add conversation context if provided
    if (conversationContext && conversationContext.length > 0) {
      messages = [...conversationContext];
    }
    
    // Add current user message
    messages.push({ role: 'user', content: prompt });

    // Build request based on format
    let requestBody;
    let headers = {
      ...module.headers
    };
    let apiEndpoint = module.apiEndpoint;

    switch (module.requestFormat) {
      case 'openai':
        headers['Authorization'] = `Bearer ${apiKey}`;
        requestBody = {
          model: module.model,
          messages: messages,
          max_tokens: module.maxTokens,
          temperature: module.temperature
        };
        break;
      case 'anthropic':
        headers['x-api-key'] = apiKey;
        headers['anthropic-version'] = '2023-06-01';
        requestBody = {
          model: module.model,
          max_tokens: module.maxTokens,
          messages: messages
        };
        break;
      case 'google':
        // Add API key as URL parameter for Google
        apiEndpoint = `${module.apiEndpoint}?key=${apiKey}`;
        requestBody = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: module.maxTokens,
            temperature: module.temperature
          }
        };
        break;
      case 'replicate':
        headers['Authorization'] = `Token ${apiKey}`;
        requestBody = {
          version: "02e509c789964a7ea8736978a43525956ef40397be9033abf9fd2badfe68c9e3",
          input: {
            prompt: prompt,
            max_length: module.maxTokens,
            temperature: module.temperature,
            top_p: 1,
            repetition_penalty: 1
          }
        };
        break;
      default:
        headers['Authorization'] = `Bearer ${apiKey}`;
        requestBody = {
          model: module.model,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: module.maxTokens,
          temperature: module.temperature
        };
    }

    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      let errorMessage = `${module.name} API error: ${response.status} - ${errorData.error?.message || errorData.message || 'Unknown error'}`;
      
      // Add helpful guidance for common errors
      if (response.status === 429) {
        errorMessage += ' (Quota exceeded - please check your billing)';
      } else if (response.status === 401) {
        errorMessage += ' (Invalid API key - please check your credentials)';
      } else if (response.status === 402) {
        errorMessage += ' (Payment required - please update your billing)';
      } else if (response.status === 400 && errorData.message?.includes('credit balance')) {
        errorMessage += ' (Insufficient credits - please add funds to your account)';
      } else if (response.status === 404) {
        errorMessage += ' (Model not found - please check model name)';
      }
      
      await usageTracker.trackRequest(moduleId, false, Date.now() - startTime, errorMessage);
      throw new Error(errorMessage);
    }

    const data = await response.json();
    
    // Extract response based on format
    let responseText = '';
    switch (module.requestFormat) {
      case 'openai':
        responseText = data.choices[0]?.message?.content || 'No response received';
        break;
      case 'anthropic':
        responseText = data.content[0]?.text || 'No response received';
        break;
      case 'google':
        responseText = data.candidates[0]?.content?.parts[0]?.text || 'No response received';
        break;
      case 'replicate':
        // Replicate returns a prediction ID, need to poll for results
        if (data.id) {
          // For now, return prediction ID - in production you'd poll for completion
          responseText = `Prediction started with ID: ${data.id}. Note: Replicate API requires polling for completion.`;
        } else {
          responseText = data.output || 'No response received';
        }
        break;
      default:
        responseText = data.choices[0]?.message?.content || data.response || 'No response received';
    }

    // Track successful request
    await usageTracker.trackRequest(moduleId, true, Date.now() - startTime);
    return responseText;
    
  } catch (error) {
    console.error(`${moduleId} API Error:`, error);
    await usageTracker.trackRequest(moduleId, false, Date.now() - startTime, error.message);
    return `${moduleId} Response: Error - ${error.message}`;
  }
}

// Test functions for API modules
async function testDeepSeekAPI(apiKey) {
  try {
    const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: 'Hello, respond with just "Test successful"' }],
        max_tokens: 10,
        temperature: 0.1
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content || 'No response';
    
    return { success: true, response: content };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function testOpenAIAPI(apiKey) {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: 'Hello, respond with just "Test successful"' }],
        max_tokens: 10,
        temperature: 0.1
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content || 'No response';
    
    return { success: true, response: content };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function testAnthropicAPI(apiKey) {
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        messages: [{ role: 'user', content: 'Hello, respond with just "Test successful"' }],
        max_tokens: 10
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const content = data.content[0]?.text || 'No response';
    
    return { success: true, response: content };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function testGoogleAPI(apiKey) {
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: 'Hello, respond with just "Test successful"' }]
        }],
        generationConfig: {
          maxOutputTokens: 10,
          temperature: 0.1
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const content = data.candidates[0]?.content?.parts[0]?.text || 'No response';
    
    return { success: true, response: content };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// API endpoint to handle multi-AI requests
app.post('/api/ask', apiLimiter, async (req, res) => {
  try {
    const { prompt, aiType, selectedAIs, conversationContext } = req.body;
    
    if (!prompt || prompt.trim() === '') {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    // Sanitize input
    if (prompt.length > 5000) {
      return res.status(400).json({ error: 'Prompt too long. Maximum 5000 characters allowed.' });
    }

    console.log(`Received prompt: ${prompt}`);
    console.log(`Selected AIs: ${selectedAIs ? JSON.stringify(selectedAIs) : 'none provided'}`);
    console.log(`Conversation context: ${conversationContext ? conversationContext.length + ' messages' : 'none'}`);
    console.log(`Legacy aiType: ${aiType || 'none'}`);

    // If specific AI type requested (legacy support), call only that one
    if (aiType) {
      const response = await callAIModule(aiType, prompt, conversationContext);
      return res.json({ [aiType]: response });
    }

    // Get enabled modules dynamically
    const enabledModules = await aiModulesService.getEnabledModules();
    console.log(`Available enabled modules: ${enabledModules.map(m => m.id).join(', ')}`);
    
    if (enabledModules.length === 0) {
      return res.status(503).json({ error: 'No AI modules are currently enabled' });
    }

    // Determine which modules to call
    let modulesToCall = enabledModules;
    
    // If selectedAIs is provided and is a valid array, filter the modules
    if (selectedAIs && Array.isArray(selectedAIs) && selectedAIs.length > 0) {
      console.log(`Filtering modules based on selection: ${selectedAIs.join(', ')}`);
      modulesToCall = enabledModules.filter(module => selectedAIs.includes(module.id));
      
      if (modulesToCall.length === 0) {
        console.log('No matching modules found for selection');
        return res.status(400).json({ 
          error: 'None of the selected AI models are available',
          selectedAIs,
          availableModules: enabledModules.map(m => m.id)
        });
      }
    } else {
      console.log('No valid selectedAIs provided, using all enabled modules');
    }

    console.log(`Calling modules: ${modulesToCall.map(m => m.id).join(', ')}`);

    // Call selected AI modules in parallel
    const promises = modulesToCall.map(module => 
      callAIModule(module.id, prompt, conversationContext).catch(error => {
        console.error(`Error calling ${module.id}:`, error.message);
        return `${module.name} Response: Error - ${error.message}`;
      })
    );

    const responses = await Promise.all(promises);

    // Build response object
    const result = {};
    modulesToCall.forEach((module, index) => {
      result[module.id] = responses[index];
    });

    console.log(`Response keys: ${Object.keys(result).join(', ')}`);
    res.json(result);

  } catch (error) {
    console.error('Error processing request:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Settings API endpoints
// Get all modules (for settings page)
app.get('/api/settings/modules', async (req, res) => {
  try {
    const allModules = await aiModulesService.getAllModules();
    const modulesWithStatus = allModules.map(module => ({
      id: module.id,
      name: module.name,
      description: module.description,
      icon: module.icon,
      enabled: module.enabled,
      model: module.model,
      maxTokens: module.maxTokens,
      temperature: module.temperature,
      requestFormat: module.requestFormat,
      hasApiKey: !!process.env[module.apiKeyEnvVar]
    }));
    res.json(modulesWithStatus);
  } catch (error) {
    console.error('Error fetching modules for settings:', error);
    res.status(500).json({ error: 'Failed to fetch modules' });
  }
});

// Update module status
app.put('/api/settings/modules/:moduleId', async (req, res) => {
  try {
    const { moduleId } = req.params;
    const { enabled } = req.body;
    
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'Enabled status must be a boolean' });
    }
    
    const success = await aiModulesService.updateModuleStatus(moduleId, enabled);
    
    if (success) {
      console.log(`Module ${moduleId} ${enabled ? 'enabled' : 'disabled'}`);
      res.json({ success: true, message: `Module ${enabled ? 'enabled' : 'disabled'} successfully` });
    } else {
      res.status(404).json({ error: 'Module not found' });
    }
  } catch (error) {
    console.error('Error updating module status:', error);
    res.status(500).json({ error: 'Failed to update module status' });
  }
});

// Update module configuration (API key, settings, etc.)
app.put('/api/settings/modules/:moduleId/config', async (req, res) => {
  try {
    const { moduleId } = req.params;
    const { apiKey, maxTokens, temperature } = req.body;
    
    console.log(`🔧 Updating configuration for module ${moduleId}`);
    console.log('Request body keys:', Object.keys(req.body));
    console.log('Has API key:', !!apiKey);
    console.log('Max tokens:', maxTokens);
    console.log('Temperature:', temperature);
    
    let hasApiKey = false;
    
    // Set environment variable for API key if provided
    if (apiKey && apiKey.trim() !== '' && apiKey !== '••••••••••••••••') {
      const envVarName = `${moduleId.toUpperCase()}_API_KEY`;
      process.env[envVarName] = apiKey.trim();
      hasApiKey = true;
      console.log(`✅ Set environment variable ${envVarName} (value: ****${apiKey.slice(-4)})`);
    } else {
      // Check if API key already exists
      const envVarName = `${moduleId.toUpperCase()}_API_KEY`;
      hasApiKey = !!process.env[envVarName];
      console.log(`ℹ️ No new API key provided. Existing key status: ${hasApiKey}`);
    }
    
    // Update other configuration settings
    const updateData = {};
    if (maxTokens !== undefined) updateData.maxTokens = maxTokens;
    if (temperature !== undefined) updateData.temperature = temperature;
    
    console.log('Update data for module service:', updateData);
    
    // Save to module service if there are settings to update
    if (Object.keys(updateData).length > 0) {
      const updateResult = await aiModulesService.updateModule(moduleId, updateData);
      console.log('Module service update result:', updateResult);
    }
    
    const response = { 
      success: true, 
      message: 'Configuration updated successfully',
      hasApiKey: hasApiKey,
      moduleId: moduleId
    };
    
    console.log('✅ Configuration update successful:', response);
    res.json(response);
    
  } catch (error) {
    console.error('❌ Error updating module configuration:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update module configuration: ' + error.message 
    });
  }
});

// Get usage analytics
app.get('/api/settings/usage', async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const stats = await usageTracker.getUsageStats(parseInt(days));
    res.json(stats);
  } catch (error) {
    console.error('Error fetching usage stats:', error);
    res.status(500).json({ error: 'Failed to fetch usage statistics' });
  }
});

// Get detailed usage report
app.get('/api/settings/usage/detailed', async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const detailedStats = await usageTracker.getDetailedStats(parseInt(days));
    res.json(detailedStats);
  } catch (error) {
    console.error('Error fetching detailed usage stats:', error);
    res.status(500).json({ error: 'Failed to fetch detailed statistics' });
  }
});

// Export usage report
app.get('/api/settings/usage/export', async (req, res) => {
  try {
    const { days = 7, format = 'json' } = req.query;
    const stats = await usageTracker.getUsageStats(parseInt(days));
    
    if (format === 'csv') {
      // Convert to CSV format
      let csv = 'Module,Requests,Success Rate,Avg Response Time,Last Used\n';
      Object.entries(stats.moduleStats || {}).forEach(([module, data]) => {
        csv += `${module},${data.requests},${(data.successRate * 100).toFixed(1)}%,${data.avgResponseTime}ms,${data.lastUsed}\n`;
      });
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="usage-report-${days}days.csv"`);
      res.send(csv);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="usage-report-${days}days.json"`);
      res.json(stats);
    }
  } catch (error) {
    console.error('Error exporting usage report:', error);
    res.status(500).json({ error: 'Failed to export usage report' });
  }
});

// Test module configuration
app.post('/api/settings/modules/:moduleId/test', async (req, res) => {
  try {
    const { moduleId } = req.params;
    
    // Get module configuration
    const module = await aiModulesService.getModuleById(moduleId);
    if (!module) {
      return res.status(404).json({ error: 'Module not found' });
    }
    
    // Check if API key is configured
    const apiKey = process.env[module.apiKeyEnvVar];
    if (!apiKey) {
      return res.status(400).json({ 
        error: `API key not configured. Please set ${module.apiKeyEnvVar} environment variable.`,
        success: false 
      });
    }
    
    // Perform actual API test based on module type
    try {
      let testResult;
      
      if (moduleId === 'deepseek') {
        testResult = await testDeepSeekAPI(apiKey);
      } else if (moduleId === 'chatgpt') {
        testResult = await testOpenAIAPI(apiKey);
      } else if (moduleId === 'claude') {
        testResult = await testAnthropicAPI(apiKey);
      } else if (moduleId === 'gemini') {
        testResult = await testGoogleAPI(apiKey);
      } else {
        return res.status(400).json({ 
          error: 'Module testing not implemented for this provider',
          success: false 
        });
      }
      
      if (testResult.success) {
        res.json({ 
          success: true, 
          message: `${module.name} configuration test successful!`,
          response: testResult.response 
        });
      } else {
        res.status(400).json({ 
          success: false, 
          error: testResult.error 
        });
      }
      
    } catch (testError) {
      console.error(`Error testing ${moduleId}:`, testError);
      res.status(500).json({ 
        success: false, 
        error: `Test failed: ${testError.message}` 
      });
    }
    
  } catch (error) {
    console.error('Error testing module configuration:', error);
    res.status(500).json({ error: 'Failed to test module configuration' });
  }
});

// Get enabled modules for frontend
app.get('/api/modules', async (req, res) => {
  try {
    const modules = await aiModulesService.getEnabledModules();
    const publicModules = modules.map(module => ({
      id: module.id,
      name: module.name,
      description: module.description,
      icon: module.icon,
      enabled: module.enabled,
      model: module.model,
      hasApiKey: !!process.env[module.apiKeyEnvVar]
    }));
    res.json({ modules: publicModules });
  } catch (error) {
    console.error('Get public modules error:', error);
    res.status(500).json({ error: 'Failed to fetch modules' });
  }
});

// Serve the frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Serve admin panel
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/admin.html'));
});

// Serve status dashboard
app.get('/status', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/status.html'));
});

// Serve settings page
app.get('/settings', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/settings.html'));
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Error handling middleware
app.use(errorHandler);

// Only start the server if this file is run directly (not when imported by tests)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

// Export the Express app for testing
module.exports = app;
