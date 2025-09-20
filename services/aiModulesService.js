const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class AIModulesService {
  constructor() {
    this.modulesFile = path.join(__dirname, '../data/ai-modules.json');
  }

  async loadModules() {
    try {
      const data = await fs.readFile(this.modulesFile, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      throw new Error('Failed to load AI modules');
    }
  }

  async saveModules(data) {
    try {
      await fs.writeFile(this.modulesFile, JSON.stringify(data, null, 2));
    } catch (error) {
      throw new Error('Failed to save AI modules');
    }
  }

  async getAllModules() {
    const data = await this.loadModules();
    return data.modules;
  }

  async getEnabledModules() {
    const data = await this.loadModules();
    return data.modules.filter(module => module.enabled);
  }

  async getModuleById(id) {
    const data = await this.loadModules();
    return data.modules.find(module => module.id === id);
  }

  async createModule(moduleData) {
    const data = await this.loadModules();
    
    // Validate required fields
    const requiredFields = ['name', 'description', 'icon', 'apiEndpoint', 'model'];
    for (const field of requiredFields) {
      if (!moduleData[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }

    // Check if ID already exists
    const id = moduleData.id || this.generateId(moduleData.name);
    if (data.modules.find(module => module.id === id)) {
      throw new Error('Module with this ID already exists');
    }

    const newModule = {
      id,
      name: moduleData.name,
      description: moduleData.description,
      icon: moduleData.icon,
      enabled: moduleData.enabled !== undefined ? moduleData.enabled : true,
      apiEndpoint: moduleData.apiEndpoint,
      model: moduleData.model,
      apiKeyEnvVar: moduleData.apiKeyEnvVar || `${id.toUpperCase()}_API_KEY`,
      maxTokens: moduleData.maxTokens || 500,
      temperature: moduleData.temperature || 0.7,
      headers: moduleData.headers || { 'Content-Type': 'application/json' },
      requestFormat: moduleData.requestFormat || 'openai',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    data.modules.push(newModule);
    await this.saveModules(data);

    return newModule;
  }

  async updateModule(id, updateData) {
    const data = await this.loadModules();
    const moduleIndex = data.modules.findIndex(module => module.id === id);

    if (moduleIndex === -1) {
      throw new Error('Module not found');
    }

    // Prevent changing ID
    delete updateData.id;
    delete updateData.createdAt;

    // Update the module
    data.modules[moduleIndex] = {
      ...data.modules[moduleIndex],
      ...updateData,
      updatedAt: new Date().toISOString()
    };

    await this.saveModules(data);
    return data.modules[moduleIndex];
  }

  async deleteModule(id) {
    const data = await this.loadModules();
    const moduleIndex = data.modules.findIndex(module => module.id === id);

    if (moduleIndex === -1) {
      throw new Error('Module not found');
    }

    const deletedModule = data.modules.splice(moduleIndex, 1)[0];
    await this.saveModules(data);

    return deletedModule;
  }

  async toggleModule(id, enabled) {
    return this.updateModule(id, { enabled });
  }

  async updateModuleStatus(id, enabled) {
    try {
      const module = await this.updateModule(id, { enabled });
      return module !== null;
    } catch (error) {
      console.error('Error updating module status:', error);
      return false;
    }
  }

  generateId(name) {
    if (!name || typeof name !== 'string') {
      name = 'module';
    }
    return name.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 20) + '_' + crypto.randomBytes(4).toString('hex');
  }

  validateModule(moduleData) {
    const errors = [];

    if (!moduleData.name || moduleData.name.trim().length < 2) {
      errors.push('Name must be at least 2 characters long');
    }

    if (!moduleData.description || moduleData.description.trim().length < 5) {
      errors.push('Description must be at least 5 characters long');
    }

    if (!moduleData.apiEndpoint || !this.isValidUrl(moduleData.apiEndpoint)) {
      errors.push('Valid API endpoint URL is required');
    }

    if (!moduleData.model || moduleData.model.trim().length < 2) {
      errors.push('Model name is required');
    }

    if (moduleData.maxTokens && (moduleData.maxTokens < 1 || moduleData.maxTokens > 4000)) {
      errors.push('Max tokens must be between 1 and 4000');
    }

    if (moduleData.temperature && (moduleData.temperature < 0 || moduleData.temperature > 2)) {
      errors.push('Temperature must be between 0 and 2');
    }

    return errors;
  }

  isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  }
}

module.exports = new AIModulesService();
