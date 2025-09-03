/**
 * Time Limits - Time limit management functionality
 * Handles setting, enforcing, and managing daily time limits for websites
 */

import { CONFIG, EVENTS } from '../config/constants.js';
import { eventBus } from './event-bus.js';
import { storageService } from '../services/storage-service.js';
import { URLParser } from '../utils/url-parser.js';
import { TimeFormatter } from '../utils/time-formatter.js';
import { Logger } from '../utils/logger.js';

export class TimeLimits {
  constructor() {
    this.logger = new Logger('TimeLimits');
    this.timeLimits = new Map(); // domain -> limit in seconds
    this.limitNotifications = new Map(); // domain -> notification sent flag
    
    this.initialize();
  }

  /**
   * Initialize the time limits manager
   */
  async initialize() {
    try {
      await this.loadTimeLimits();
      this.setupEventListeners();
      this.logger.info('Time limits initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize time limits:', error);
      throw error;
    }
  }

  /**
   * Load time limits from storage
   */
  async loadTimeLimits() {
    try {
      const timeLimitsData = await storageService.get(CONFIG.STORAGE.TIME_LIMITS_KEY, {});
      
      // Convert object to Map
      this.timeLimits.clear();
      for (const [domain, limit] of Object.entries(timeLimitsData)) {
        this.timeLimits.set(domain, limit);
      }
      
      this.logger.debug('Time limits loaded', { count: this.timeLimits.size });
    } catch (error) {
      this.logger.error('Failed to load time limits:', error);
      throw error;
    }
  }

  /**
   * Save time limits to storage
   */
  async saveTimeLimits() {
    try {
      const timeLimitsData = Object.fromEntries(this.timeLimits);
      await storageService.set(CONFIG.STORAGE.TIME_LIMITS_KEY, timeLimitsData);
      this.logger.debug('Time limits saved', { count: this.timeLimits.size });
    } catch (error) {
      this.logger.error('Failed to save time limits:', error);
    }
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Listen for tracking updates to check limits
    eventBus.on(EVENTS.TRACKING_UPDATED, (data) => {
      this.checkTimeLimit(data.domain, data.totalTime);
    });

    // Listen for daily reset to clear notification flags
    eventBus.on(EVENTS.DAILY_RESET, () => {
      this.limitNotifications.clear();
    });
  }

  /**
   * Set a time limit for a domain
   * @param {string} domain - Domain to set limit for
   * @param {number} minutes - Time limit in minutes
   * @returns {Promise<boolean>} Success status
   */
  async setTimeLimit(domain, minutes) {
    try {
      if (!domain || typeof domain !== 'string') {
        throw new Error('Invalid domain provided');
      }

      if (!minutes || minutes <= 0) {
        throw new Error('Invalid time limit provided');
      }

      const normalizedDomain = this.normalizeDomain(domain);
      const limitInSeconds = minutes * 60;

      this.timeLimits.set(normalizedDomain, limitInSeconds);
      await this.saveTimeLimits();

      this.logger.info('Time limit set', { 
        domain: normalizedDomain, 
        minutes, 
        seconds: limitInSeconds 
      });

      eventBus.emit(EVENTS.TIME_LIMIT_SET, { 
        domain: normalizedDomain, 
        minutes, 
        seconds: limitInSeconds 
      });

      return true;
    } catch (error) {
      this.logger.error('Failed to set time limit:', error);
      return false;
    }
  }

  /**
   * Remove a time limit for a domain
   * @param {string} domain - Domain to remove limit for
   * @returns {Promise<boolean>} Success status
   */
  async removeTimeLimit(domain) {
    try {
      if (!domain || typeof domain !== 'string') {
        throw new Error('Invalid domain provided');
      }

      const normalizedDomain = this.normalizeDomain(domain);
      
      if (!this.timeLimits.has(normalizedDomain)) {
        this.logger.warn('No time limit found for domain', { domain: normalizedDomain });
        return false;
      }

      this.timeLimits.delete(normalizedDomain);
      await this.saveTimeLimits();

      this.logger.info('Time limit removed', { domain: normalizedDomain });
      eventBus.emit(EVENTS.TIME_LIMIT_REMOVED, { domain: normalizedDomain });

      return true;
    } catch (error) {
      this.logger.error('Failed to remove time limit:', error);
      return false;
    }
  }

  /**
   * Get time limit for a domain
   * @param {string} domain - Domain to get limit for
   * @returns {number} Time limit in seconds, or 0 if no limit
   */
  getTimeLimit(domain) {
    if (!domain) return 0;
    const normalizedDomain = this.normalizeDomain(domain);
    return this.timeLimits.get(normalizedDomain) || 0;
  }

  /**
   * Check if domain has a time limit
   * @param {string} domain - Domain to check
   * @returns {boolean} Has time limit
   */
  hasTimeLimit(domain) {
    if (!domain) return false;
    const normalizedDomain = this.normalizeDomain(domain);
    return this.timeLimits.has(normalizedDomain);
  }

  /**
   * Get all time limits
   * @returns {Array} Array of time limit objects
   */
  getAllTimeLimits() {
    return Array.from(this.timeLimits.entries()).map(([domain, limit]) => ({
      domain,
      limit,
      minutes: Math.floor(limit / 60),
      formatted: TimeFormatter.formatTime(limit)
    }));
  }

  /**
   * Check if time limit is reached for a domain
   * @param {string} domain - Domain to check
   * @param {number} timeSpent - Time spent in seconds
   * @returns {boolean} Is limit reached
   */
  isTimeLimitReached(domain, timeSpent) {
    const limit = this.getTimeLimit(domain);
    if (!limit) return false;
    
    return timeSpent >= limit;
  }

  /**
   * Check time limit and trigger actions if exceeded
   * @param {string} domain - Domain to check
   * @param {number} timeSpent - Time spent in seconds
   */
  async checkTimeLimit(domain, timeSpent) {
    try {
      if (!domain || !this.hasTimeLimit(domain)) return;

      const limit = this.getTimeLimit(domain);
      const isExceeded = this.isTimeLimitReached(domain, timeSpent);
      const percentage = TimeFormatter.calculatePercentage(timeSpent, limit);

      // Check if we should send notification (at 80% and 100%)
      if (percentage >= 80 && !this.limitNotifications.get(domain)) {
        this.sendLimitNotification(domain, timeSpent, limit, percentage);
        this.limitNotifications.set(domain, true);
      }

      // If limit exceeded, trigger blocking
      if (isExceeded) {
        await this.handleTimeLimitExceeded(domain, timeSpent, limit);
      }
    } catch (error) {
      this.logger.error('Error checking time limit:', error);
    }
  }

  /**
   * Handle time limit exceeded
   * @param {string} domain - Domain that exceeded limit
   * @param {number} timeSpent - Time spent in seconds
   * @param {number} limit - Time limit in seconds
   */
  async handleTimeLimitExceeded(domain, timeSpent, limit) {
    try {
      this.logger.warn('Time limit exceeded', { 
        domain, 
        timeSpent, 
        limit, 
        exceeded: timeSpent - limit 
      });

      // Send notification
      this.sendLimitExceededNotification(domain, timeSpent, limit);

      // Emit event for other modules to handle
      eventBus.emit(EVENTS.TIME_LIMIT_REACHED, { 
        domain, 
        timeSpent, 
        limit, 
        exceeded: timeSpent - limit 
      });

      // Force refresh current tab if it's the blocked domain
      await this.forceRefreshCurrentTab(domain);
    } catch (error) {
      this.logger.error('Error handling time limit exceeded:', error);
    }
  }

  /**
   * Send limit warning notification
   * @param {string} domain - Domain
   * @param {number} timeSpent - Time spent
   * @param {number} limit - Time limit
   * @param {number} percentage - Percentage used
   */
  sendLimitNotification(domain, timeSpent, limit, percentage) {
    try {
      const remaining = TimeFormatter.getTimeRemaining(timeSpent, limit);
      const remainingFormatted = TimeFormatter.formatTime(remaining);

      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'TabOut - Time Limit Warning',
        message: `You've used ${percentage.toFixed(0)}% of your daily limit for ${domain}. ${remainingFormatted} remaining.`
      });

      this.logger.info('Limit warning notification sent', { domain, percentage });
    } catch (error) {
      this.logger.error('Failed to send limit notification:', error);
    }
  }

  /**
   * Send limit exceeded notification
   * @param {string} domain - Domain
   * @param {number} timeSpent - Time spent
   * @param {number} limit - Time limit
   */
  sendLimitExceededNotification(domain, timeSpent, limit) {
    try {
      const exceeded = timeSpent - limit;
      const exceededFormatted = TimeFormatter.formatTime(exceeded);

      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'TabOut - Time Limit Exceeded',
        message: `You've exceeded your daily limit for ${domain} by ${exceededFormatted}. The site will be blocked.`
      });

      this.logger.info('Limit exceeded notification sent', { domain, exceeded });
    } catch (error) {
      this.logger.error('Failed to send limit exceeded notification:', error);
    }
  }

  /**
   * Force refresh current tab if it matches the domain
   * @param {string} domain - Domain to check
   */
  async forceRefreshCurrentTab(domain) {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs.length === 0) return;

      const currentTab = tabs[0];
      const currentDomain = URLParser.extractDomain(currentTab.url);

      if (currentDomain === domain) {
        await chrome.tabs.reload(currentTab.id);
        this.logger.info('Refreshed current tab due to time limit', { domain });
      }
    } catch (error) {
      this.logger.error('Failed to refresh current tab:', error);
    }
  }

  /**
   * Clear all time limits
   * @returns {Promise<boolean>} Success status
   */
  async clearAllTimeLimits() {
    try {
      this.timeLimits.clear();
      this.limitNotifications.clear();
      await this.saveTimeLimits();

      this.logger.info('All time limits cleared');
      eventBus.emit(EVENTS.DATA_RESET, { service: 'TimeLimits' });

      return true;
    } catch (error) {
      this.logger.error('Failed to clear all time limits:', error);
      return false;
    }
  }

  /**
   * Normalize domain name
   * @param {string} domain - Domain to normalize
   * @returns {string} Normalized domain
   */
  normalizeDomain(domain) {
    if (!domain) return '';

    // Remove protocol
    let normalized = domain.replace(/^https?:\/\//, '');
    
    // Remove www prefix
    normalized = normalized.replace(/^www\./, '');
    
    // Remove trailing slash
    normalized = normalized.replace(/\/$/, '');
    
    // Remove path
    normalized = normalized.split('/')[0];
    
    // Remove port
    normalized = normalized.split(':')[0];
    
    return normalized.toLowerCase();
  }

  /**
   * Get time limit statistics
   * @returns {Object} Time limit statistics
   */
  getStats() {
    return {
      timeLimitsCount: this.timeLimits.size,
      timeLimits: Array.from(this.timeLimits.entries()).map(([domain, limit]) => ({
        domain,
        limit,
        minutes: Math.floor(limit / 60)
      })),
      notificationsSent: this.limitNotifications.size,
    };
  }

  /**
   * Reset all time limit data
   */
  async resetAllData() {
    try {
      this.timeLimits.clear();
      this.limitNotifications.clear();
      await this.saveTimeLimits();

      this.logger.info('All time limit data reset');
      eventBus.emit(EVENTS.DATA_RESET, { service: 'TimeLimits' });
    } catch (error) {
      this.logger.error('Error resetting time limit data:', error);
    }
  }

  /**
   * Load demo time limits
   */
  async loadDemoData() {
    try {
      const demoLimits = {
        'youtube.com': 30 * 60, // 30 minutes
        'facebook.com': 15 * 60, // 15 minutes
        'twitter.com': 10 * 60, // 10 minutes
        'instagram.com': 20 * 60, // 20 minutes
      };

      for (const [domain, limit] of Object.entries(demoLimits)) {
        this.timeLimits.set(domain, limit);
      }

      await this.saveTimeLimits();

      this.logger.info('Demo time limits loaded');
      eventBus.emit(EVENTS.DATA_LOADED, { service: 'TimeLimits', demo: true });
    } catch (error) {
      this.logger.error('Error loading demo time limits:', error);
    }
  }
}
