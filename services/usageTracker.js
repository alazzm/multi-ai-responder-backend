const fs = require('fs').promises;
const path = require('path');

class UsageTracker {
  constructor() {
    this.usageFile = path.join(__dirname, '..', 'data', 'usage-stats.json');
    this.initializeUsageFile();
  }

  async initializeUsageFile() {
    try {
      await fs.access(this.usageFile);
    } catch (error) {
      // File doesn't exist, create it
      const initialData = {
        totalRequests: 0,
        models: {},
        dailyStats: {},
        lastUpdated: new Date().toISOString()
      };
      await fs.writeFile(this.usageFile, JSON.stringify(initialData, null, 2));
    }
  }

  async trackRequest(modelId, success = true, responseTime = 0, error = null) {
    try {
      const data = await this.getUsageData();
      const today = new Date().toISOString().split('T')[0];
      
      // Initialize model if not exists
      if (!data.models[modelId]) {
        data.models[modelId] = {
          totalCalls: 0,
          successfulCalls: 0,
          failedCalls: 0,
          averageResponseTime: 0,
          lastUsed: null,
          errors: []
        };
      }

      // Initialize daily stats if not exists
      if (!data.dailyStats[today]) {
        data.dailyStats[today] = {
          totalRequests: 0,
          models: {}
        };
      }

      if (!data.dailyStats[today].models[modelId]) {
        data.dailyStats[today].models[modelId] = {
          requests: 0,
          success: 0,
          failed: 0
        };
      }

      // Update global stats
      data.totalRequests++;
      data.lastUpdated = new Date().toISOString();

      // Update model stats
      const modelStats = data.models[modelId];
      modelStats.totalCalls++;
      modelStats.lastUsed = new Date().toISOString();

      if (success) {
        modelStats.successfulCalls++;
        data.dailyStats[today].models[modelId].success++;
      } else {
        modelStats.failedCalls++;
        data.dailyStats[today].models[modelId].failed++;
        
        // Store error details (keep last 10 errors)
        if (error) {
          modelStats.errors.unshift({
            message: error,
            timestamp: new Date().toISOString()
          });
          if (modelStats.errors.length > 10) {
            modelStats.errors = modelStats.errors.slice(0, 10);
          }
        }
      }

      // Update average response time
      if (responseTime > 0) {
        const totalTime = modelStats.averageResponseTime * (modelStats.totalCalls - 1) + responseTime;
        modelStats.averageResponseTime = Math.round(totalTime / modelStats.totalCalls);
      }

      // Update daily stats
      data.dailyStats[today].totalRequests++;
      data.dailyStats[today].models[modelId].requests++;

      await fs.writeFile(this.usageFile, JSON.stringify(data, null, 2));
    } catch (error) {
      console.error('Error tracking usage:', error);
    }
  }

  async getUsageData() {
    try {
      const data = await fs.readFile(this.usageFile, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Error reading usage data:', error);
      return {
        totalRequests: 0,
        models: {},
        dailyStats: {},
        lastUpdated: new Date().toISOString()
      };
    }
  }

  async getModelStats() {
    const data = await this.getUsageData();
    return data.models;
  }

  async getDashboardStats() {
    const data = await this.getUsageData();
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const stats = {
      overview: {
        totalRequests: data.totalRequests,
        todayRequests: data.dailyStats[today]?.totalRequests || 0,
        yesterdayRequests: data.dailyStats[yesterday]?.totalRequests || 0,
        activeModels: Object.keys(data.models).length
      },
      models: {},
      recentErrors: []
    };

    // Process model stats
    for (const [modelId, modelData] of Object.entries(data.models)) {
      const successRate = modelData.totalCalls > 0 
        ? Math.round((modelData.successfulCalls / modelData.totalCalls) * 100) 
        : 0;

      stats.models[modelId] = {
        ...modelData,
        successRate,
        todayRequests: data.dailyStats[today]?.models[modelId]?.requests || 0
      };

      // Collect recent errors
      if (modelData.errors && modelData.errors.length > 0) {
        stats.recentErrors.push(...modelData.errors.map(err => ({
          ...err,
          modelId,
          modelName: modelId
        })));
      }
    }

    // Sort recent errors by timestamp
    stats.recentErrors.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    stats.recentErrors = stats.recentErrors.slice(0, 20); // Keep last 20 errors

    return stats;
  }

  async getWeeklyStats() {
    const data = await this.getUsageData();
    const weeklyData = [];
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const dayData = data.dailyStats[date] || { totalRequests: 0, models: {} };
      
      weeklyData.push({
        date,
        totalRequests: dayData.totalRequests,
        models: dayData.models
      });
    }
    
    return weeklyData;
  }

  async getUsageStats(days = 7) {
    try {
      const data = await this.getUsageData();
      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - (days * 24 * 60 * 60 * 1000));
      
      // Calculate totals
      let totalRequests = 0;
      let successfulRequests = 0;
      let failedRequests = 0;
      let totalResponseTime = 0;
      let responseTimeCount = 0;
      
      const moduleStats = {};
      const dailyStats = [];
      
      // Process daily stats within date range
      for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split('T')[0];
        const dayStats = data.dailyStats[dateStr];
        
        if (dayStats) {
          totalRequests += dayStats.totalRequests;
          
          dailyStats.push({
            date: dateStr,
            requests: dayStats.totalRequests,
            models: dayStats.models
          });
        } else {
          dailyStats.push({
            date: dateStr,
            requests: 0,
            models: {}
          });
        }
      }
      
      // Process model stats
      Object.entries(data.models).forEach(([modelId, modelData]) => {
        const successRate = modelData.totalCalls > 0 ? (modelData.successCount / modelData.totalCalls) : 0;
        successfulRequests += modelData.successCount;
        failedRequests += (modelData.totalCalls - modelData.successCount);
        
        if (modelData.averageResponseTime > 0) {
          totalResponseTime += modelData.averageResponseTime * modelData.totalCalls;
          responseTimeCount += modelData.totalCalls;
        }
        
        moduleStats[modelId] = {
          requests: modelData.totalCalls,
          successRate: successRate,
          avgResponseTime: modelData.averageResponseTime,
          lastUsed: modelData.lastUsed,
          errors: modelData.errors || []
        };
      });
      
      const avgResponseTime = responseTimeCount > 0 ? Math.round(totalResponseTime / responseTimeCount) : 0;
      
      return {
        summary: {
          totalRequests,
          successfulRequests,
          failedRequests,
          successRate: totalRequests > 0 ? (successfulRequests / totalRequests) : 0,
          avgResponseTime
        },
        moduleStats,
        dailyStats,
        dateRange: {
          start: startDate.toISOString().split('T')[0],
          end: endDate.toISOString().split('T')[0],
          days
        }
      };
    } catch (error) {
      console.error('Error getting usage stats:', error);
      return {
        summary: { totalRequests: 0, successfulRequests: 0, failedRequests: 0, successRate: 0, avgResponseTime: 0 },
        moduleStats: {},
        dailyStats: [],
        dateRange: { start: '', end: '', days }
      };
    }
  }

  async getDetailedStats(days = 7) {
    try {
      const basicStats = await this.getUsageStats(days);
      const data = await this.getUsageData();
      
      // Add more detailed breakdowns
      const hourlyBreakdown = {};
      const errorAnalysis = {};
      const performanceMetrics = {};
      
      // Analyze errors
      Object.entries(data.models).forEach(([modelId, modelData]) => {
        if (modelData.errors && modelData.errors.length > 0) {
          errorAnalysis[modelId] = {
            totalErrors: modelData.errors.length,
            errorTypes: {},
            recentErrors: modelData.errors.slice(-5)
          };
          
          modelData.errors.forEach(error => {
            const errorType = error.message.split(':')[0] || 'Unknown';
            errorAnalysis[modelId].errorTypes[errorType] = (errorAnalysis[modelId].errorTypes[errorType] || 0) + 1;
          });
        }
        
        // Performance metrics
        performanceMetrics[modelId] = {
          avgResponseTime: modelData.averageResponseTime,
          totalCalls: modelData.totalCalls,
          successRate: modelData.totalCalls > 0 ? (modelData.successCount / modelData.totalCalls) : 0,
          reliability: this.calculateReliabilityScore(modelData)
        };
      });
      
      return {
        ...basicStats,
        detailed: {
          errorAnalysis,
          performanceMetrics,
          trends: this.calculateTrends(basicStats.dailyStats)
        }
      };
    } catch (error) {
      console.error('Error getting detailed stats:', error);
      return await this.getUsageStats(days);
    }
  }

  calculateReliabilityScore(modelData) {
    if (modelData.totalCalls === 0) return 0;
    
    const successRate = modelData.successCount / modelData.totalCalls;
    const responseTimeScore = modelData.averageResponseTime < 2000 ? 1 : (modelData.averageResponseTime < 5000 ? 0.8 : 0.5);
    const errorRate = 1 - ((modelData.errors?.length || 0) / Math.max(modelData.totalCalls, 1));
    
    return Math.round((successRate * 0.5 + responseTimeScore * 0.3 + errorRate * 0.2) * 100);
  }

  calculateTrends(dailyStats) {
    if (dailyStats.length < 2) return { requestTrend: 0, direction: 'stable' };
    
    const recent = dailyStats.slice(-3).reduce((sum, day) => sum + day.requests, 0) / 3;
    const previous = dailyStats.slice(-6, -3).reduce((sum, day) => sum + day.requests, 0) / 3;
    
    const trend = previous > 0 ? ((recent - previous) / previous) * 100 : 0;
    const direction = trend > 5 ? 'increasing' : (trend < -5 ? 'decreasing' : 'stable');
    
    return { requestTrend: Math.round(trend), direction };
  }
}

module.exports = new UsageTracker();
