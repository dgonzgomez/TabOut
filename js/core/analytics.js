/**
 * Analytics - Data analysis and reporting functionality
 * Handles data aggregation, insights, and reporting
 */

import { CONFIG, EVENTS } from '../config/constants.js';
import { eventBus } from './event-bus.js';
import { storageService } from '../services/storage-service.js';
import { URLParser } from '../utils/url-parser.js';
import { TimeFormatter } from '../utils/time-formatter.js';
import { Logger } from '../utils/logger.js';

export class Analytics {
  constructor() {
    this.logger = new Logger('Analytics');
    this.analyticsCache = new Map();
    this.cacheExpiry = 5 * 60 * 1000; // 5 minutes
    
    this.initialize();
  }

  /**
   * Initialize the analytics module
   */
  async initialize() {
    try {
      this.setupEventListeners();
      this.logger.info('Analytics initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize analytics:', error);
      throw error;
    }
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Listen for data changes to invalidate cache
    eventBus.on(EVENTS.TRACKING_UPDATED, () => {
      this.invalidateCache();
    });

    eventBus.on(EVENTS.DATA_SAVED, () => {
      this.invalidateCache();
    });

    eventBus.on(EVENTS.DAILY_RESET, () => {
      this.invalidateCache();
    });
  }

  /**
   * Get comprehensive analytics data
   * @param {boolean} useCache - Whether to use cached data
   * @returns {Promise<Object>} Analytics data
   */
  async getAnalytics(useCache = true) {
    try {
      const cacheKey = 'analytics';
      
      if (useCache && this.analyticsCache.has(cacheKey)) {
        const cached = this.analyticsCache.get(cacheKey);
        if (Date.now() - cached.timestamp < this.cacheExpiry) {
          return cached.data;
        }
      }

      const analytics = await this.generateAnalytics();
      
      // Cache the result
      this.analyticsCache.set(cacheKey, {
        data: analytics,
        timestamp: Date.now()
      });

      return analytics;
    } catch (error) {
      this.logger.error('Failed to get analytics:', error);
      throw error;
    }
  }

  /**
   * Generate analytics data
   * @returns {Promise<Object>} Generated analytics
   */
  async generateAnalytics() {
    try {
      const [dailyUsage, blockedSites, timeLimits, recentSites] = await Promise.all([
        storageService.get(CONFIG.STORAGE.DAILY_USAGE_KEY, {}),
        storageService.get(CONFIG.STORAGE.BLOCKED_SITES_KEY, []),
        storageService.get(CONFIG.STORAGE.TIME_LIMITS_KEY, {}),
        storageService.get(CONFIG.STORAGE.RECENT_SITES_KEY, [])
      ]);

      const totalTime = Object.values(dailyUsage).reduce((sum, time) => sum + time, 0);
      const topSites = this.getTopSites(dailyUsage);
      const siteCategories = this.categorizeSites(dailyUsage);
      const timeDistribution = this.getTimeDistribution(dailyUsage);
      const productivityScore = this.calculateProductivityScore(dailyUsage, siteCategories);

      return {
        // Basic stats
        totalTime,
        totalTimeFormatted: TimeFormatter.formatTime(totalTime),
        sitesCount: Object.keys(dailyUsage).length,
        blockedSitesCount: blockedSites.length,
        timeLimitsCount: Object.keys(timeLimits).length,

        // Site data
        dailyUsage,
        blockedSites,
        timeLimits,
        recentSites: recentSites.slice(0, CONFIG.ANALYTICS.TOP_SITES_LIMIT),
        topSites,

        // Insights
        siteCategories,
        timeDistribution,
        productivityScore,

        // Metadata
        generatedAt: Date.now(),
        date: new Date().toISOString().split('T')[0]
      };
    } catch (error) {
      this.logger.error('Failed to generate analytics:', error);
      throw error;
    }
  }

  /**
   * Get top sites by time spent
   * @param {Object} dailyUsage - Daily usage data
   * @returns {Array} Top sites array
   */
  getTopSites(dailyUsage) {
    return Object.entries(dailyUsage)
      .filter(([domain]) => !this.isExcludedDomain(domain))
      .sort(([, a], [, b]) => b - a)
      .slice(0, CONFIG.ANALYTICS.TOP_SITES_LIMIT)
      .map(([domain, time]) => ({
        domain,
        time,
        timeFormatted: TimeFormatter.formatTime(time),
        percentage: this.calculatePercentage(time, Object.values(dailyUsage).reduce((sum, t) => sum + t, 0)),
        category: URLParser.getUrlCategory(`https://${domain}`)
      }));
  }

  /**
   * Categorize sites by type
   * @param {Object} dailyUsage - Daily usage data
   * @returns {Object} Categorized sites
   */
  categorizeSites(dailyUsage) {
    const categories = {
      social: { time: 0, sites: [], count: 0 },
      entertainment: { time: 0, sites: [], count: 0 },
      work: { time: 0, sites: [], count: 0 },
      news: { time: 0, sites: [], count: 0 },
      shopping: { time: 0, sites: [], count: 0 },
      other: { time: 0, sites: [], count: 0 }
    };

    for (const [domain, time] of Object.entries(dailyUsage)) {
      if (this.isExcludedDomain(domain)) continue;

      const category = URLParser.getUrlCategory(`https://${domain}`);
      if (categories[category]) {
        categories[category].time += time;
        categories[category].sites.push({ domain, time });
        categories[category].count++;
      }
    }

    // Sort sites within each category
    for (const category of Object.values(categories)) {
      category.sites.sort((a, b) => b.time - a.time);
    }

    return categories;
  }

  /**
   * Get time distribution by hour
   * @param {Object} dailyUsage - Daily usage data
   * @returns {Array} Time distribution array
   */
  getTimeDistribution(dailyUsage) {
    // This would require more detailed tracking data
    // For now, return a placeholder
    return Array.from({ length: 24 }, (_, hour) => ({
      hour,
      time: 0,
      formatted: TimeFormatter.formatTime(0)
    }));
  }

  /**
   * Calculate productivity score
   * @param {Object} dailyUsage - Daily usage data
   * @param {Object} siteCategories - Categorized sites
   * @returns {number} Productivity score (0-100)
   */
  calculateProductivityScore(dailyUsage, siteCategories) {
    const totalTime = Object.values(dailyUsage).reduce((sum, time) => sum + time, 0);
    if (totalTime === 0) return 100;

    const workTime = siteCategories.work.time;
    const socialTime = siteCategories.social.time;
    const entertainmentTime = siteCategories.entertainment.time;

    // Simple scoring algorithm
    const workScore = (workTime / totalTime) * 100;
    const distractionScore = ((socialTime + entertainmentTime) / totalTime) * 100;
    
    const productivityScore = Math.max(0, workScore - distractionScore);
    return Math.round(productivityScore);
  }

  /**
   * Get insights and recommendations
   * @param {Object} analytics - Analytics data
   * @returns {Array} Insights array
   */
  getInsights(analytics) {
    const insights = [];

    // Time usage insights
    if (analytics.totalTime > 8 * 3600) { // More than 8 hours
      insights.push({
        type: 'warning',
        title: 'High Usage',
        message: `You've spent ${analytics.totalTimeFormatted} online today. Consider taking breaks.`
      });
    }

    // Productivity insights
    if (analytics.productivityScore < 30) {
      insights.push({
        type: 'suggestion',
        title: 'Low Productivity',
        message: 'Consider blocking distracting sites during work hours.'
      });
    }

    // Top site insights
    if (analytics.topSites.length > 0) {
      const topSite = analytics.topSites[0];
      if (topSite.category === 'entertainment' && topSite.percentage > 50) {
        insights.push({
          type: 'suggestion',
          title: 'Entertainment Focus',
          message: `${topSite.domain} is taking up ${topSite.percentage.toFixed(0)}% of your time.`
        });
      }
    }

    return insights;
  }

  /**
   * Get usage trends (placeholder for future implementation)
   * @returns {Object} Usage trends
   */
  getUsageTrends() {
    // This would require historical data storage
    return {
      daily: [],
      weekly: [],
      monthly: []
    };
  }

  /**
   * Calculate percentage
   * @param {number} value - Value
   * @param {number} total - Total
   * @returns {number} Percentage
   */
  calculatePercentage(value, total) {
    if (!total || total === 0) return 0;
    return (value / total) * 100;
  }

  /**
   * Check if domain should be excluded from analytics
   * @param {string} domain - Domain to check
   * @returns {boolean} Should exclude
   */
  isExcludedDomain(domain) {
    return CONFIG.EXCLUDED_DOMAINS.some(excluded => domain.includes(excluded));
  }

  /**
   * Invalidate analytics cache
   */
  invalidateCache() {
    this.analyticsCache.clear();
    this.logger.debug('Analytics cache invalidated');
  }

  /**
   * Get analytics for specific time period (placeholder)
   * @param {string} period - Time period
   * @returns {Promise<Object>} Period analytics
   */
  async getPeriodAnalytics(period) {
    // This would require historical data storage
    this.logger.warn('Period analytics not implemented yet', { period });
    return {};
  }

  /**
   * Export analytics data
   * @param {string} format - Export format (json, csv)
   * @returns {Promise<string>} Exported data
   */
  async exportAnalytics(format = 'json') {
    try {
      const analytics = await this.getAnalytics(false);
      
      if (format === 'json') {
        return JSON.stringify(analytics, null, 2);
      } else if (format === 'csv') {
        return this.convertToCSV(analytics);
      }
      
      throw new Error(`Unsupported export format: ${format}`);
    } catch (error) {
      this.logger.error('Failed to export analytics:', error);
      throw error;
    }
  }

  /**
   * Convert analytics to CSV format
   * @param {Object} analytics - Analytics data
   * @returns {string} CSV data
   */
  convertToCSV(analytics) {
    const csvRows = [];
    
    // Header
    csvRows.push('Domain,Time (seconds),Time (formatted),Category,Percentage');
    
    // Data rows
    for (const site of analytics.topSites) {
      csvRows.push([
        site.domain,
        site.time,
        site.timeFormatted,
        site.category,
        site.percentage.toFixed(2)
      ].join(','));
    }
    
    return csvRows.join('\n');
  }

  /**
   * Get analytics statistics
   * @returns {Object} Analytics statistics
   */
  getStats() {
    return {
      cacheSize: this.analyticsCache.size,
      cacheExpiry: this.cacheExpiry,
      lastGenerated: this.analyticsCache.has('analytics') ? 
        new Date(this.analyticsCache.get('analytics').timestamp) : null
    };
  }

  /**
   * Reset all analytics data
   */
  async resetAllData() {
    try {
      this.invalidateCache();
      this.logger.info('All analytics data reset');
      eventBus.emit(EVENTS.DATA_RESET, { service: 'Analytics' });
    } catch (error) {
      this.logger.error('Error resetting analytics data:', error);
    }
  }
}
