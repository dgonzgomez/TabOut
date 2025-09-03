/**
 * Tracker - Core time tracking functionality
 * Handles tab activation, time measurement, and usage statistics
 */

import { CONFIG, EVENTS } from '../config/constants.js';
import { eventBus } from './event-bus.js';
import { storageService } from '../services/storage-service.js';
import { URLParser } from '../utils/url-parser.js';
import { TimeFormatter } from '../utils/time-formatter.js';
import { Logger } from '../utils/logger.js';

export class Tracker {
  constructor() {
    this.logger = new Logger('Tracker');
    this.currentTab = null;
    this.currentDomain = null;
    this.startTime = null;
    this.timer = null;
    this.isTracking = false;
    this.dailyUsage = {};
    this.recentSites = [];
    
    this.initialize();
  }

  /**
   * Initialize the tracker
   */
  async initialize() {
    try {
      await this.loadData();
      this.setupEventListeners();
      this.startDailyResetTimer();
      this.logger.info('Tracker initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize tracker:', error);
      throw error;
    }
  }

  /**
   * Load tracking data from storage
   */
  async loadData() {
    try {
      this.dailyUsage = await storageService.get(CONFIG.STORAGE.DAILY_USAGE_KEY, {});
      this.recentSites = await storageService.get(CONFIG.STORAGE.RECENT_SITES_KEY, []);
      this.logger.debug('Tracking data loaded', { 
        sitesCount: Object.keys(this.dailyUsage).length,
        recentSitesCount: this.recentSites.length 
      });
    } catch (error) {
      this.logger.error('Failed to load tracking data:', error);
      throw error;
    }
  }

  /**
   * Save tracking data to storage
   */
  async saveData() {
    try {
      await storageService.setMultiple({
        [CONFIG.STORAGE.DAILY_USAGE_KEY]: this.dailyUsage,
        [CONFIG.STORAGE.RECENT_SITES_KEY]: this.recentSites,
      });
      this.logger.debug('Tracking data saved');
    } catch (error) {
      this.logger.error('Failed to save tracking data:', error);
    }
  }

  /**
   * Setup Chrome event listeners
   */
  setupEventListeners() {
    // Tab activation
    chrome.tabs.onActivated.addListener((activeInfo) => {
      this.handleTabActivated(activeInfo);
    });

    // Tab updates
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      this.handleTabUpdated(tabId, changeInfo, tab);
    });

    // Tab removal
    chrome.tabs.onRemoved.addListener((tabId) => {
      this.handleTabRemoved(tabId);
    });

    // Window focus changes
    chrome.windows.onFocusChanged.addListener((windowId) => {
      this.handleWindowFocusChanged(windowId);
    });

    this.logger.debug('Event listeners set up');
  }

  /**
   * Handle tab activation
   * @param {Object} activeInfo - Tab activation info
   */
  async handleTabActivated(activeInfo) {
    try {
      const tab = await this.getTab(activeInfo.tabId);
      if (!tab) return;

      this.logger.debug('Tab activated', { tabId: activeInfo.tabId, url: tab.url });
      
      // Stop tracking previous tab
      this.stopTracking();
      
      // Start tracking new tab
      this.startTracking(tab);
      
      eventBus.emit(EVENTS.TAB_ACTIVATED, { tab, activeInfo });
    } catch (error) {
      this.logger.error('Error handling tab activation:', error);
    }
  }

  /**
   * Handle tab updates
   * @param {number} tabId - Tab ID
   * @param {Object} changeInfo - Change information
   * @param {Object} tab - Tab object
   */
  async handleTabUpdated(tabId, changeInfo, tab) {
    try {
      // Only handle URL changes
      if (changeInfo.status !== 'complete' || !changeInfo.url) return;

      this.logger.debug('Tab updated', { tabId, url: changeInfo.url });
      
      // If this is the current tab, restart tracking with new URL
      if (this.currentTab && this.currentTab.id === tabId) {
        this.stopTracking();
        this.startTracking(tab);
      }
      
      eventBus.emit(EVENTS.TAB_UPDATED, { tabId, changeInfo, tab });
    } catch (error) {
      this.logger.error('Error handling tab update:', error);
    }
  }

  /**
   * Handle tab removal
   * @param {number} tabId - Tab ID
   */
  handleTabRemoved(tabId) {
    try {
      this.logger.debug('Tab removed', { tabId });
      
      // If this was the current tab, stop tracking
      if (this.currentTab && this.currentTab.id === tabId) {
        this.stopTracking();
        this.currentTab = null;
        this.currentDomain = null;
      }
      
      eventBus.emit(EVENTS.TAB_REMOVED, { tabId });
    } catch (error) {
      this.logger.error('Error handling tab removal:', error);
    }
  }

  /**
   * Handle window focus changes
   * @param {number} windowId - Window ID
   */
  handleWindowFocusChanged(windowId) {
    try {
      this.logger.debug('Window focus changed', { windowId });
      
      if (windowId === chrome.windows.WINDOW_ID_NONE) {
        // Browser lost focus, pause tracking
        this.pauseTracking();
      } else {
        // Browser gained focus, resume tracking
        this.resumeTracking();
      }
      
      eventBus.emit(EVENTS.WINDOW_FOCUS_CHANGED, { windowId });
    } catch (error) {
      this.logger.error('Error handling window focus change:', error);
    }
  }

  /**
   * Start tracking a tab
   * @param {Object} tab - Tab object
   */
  startTracking(tab) {
    try {
      if (!tab || !tab.url) return;

      const domain = URLParser.extractDomain(tab.url);
      
      // Check if URL should be tracked
      if (!URLParser.shouldTrack(tab.url)) {
        this.logger.debug('Skipping tracking for excluded URL', { url: tab.url, domain });
        return;
      }

      this.currentTab = tab;
      this.currentDomain = domain;
      this.startTime = Date.now();
      this.isTracking = true;

      // Add to recent sites
      this.addToRecentSites(domain);

      // Start timer
      this.startTimer();

      this.logger.debug('Started tracking', { domain, url: tab.url });
      eventBus.emit(EVENTS.TRACKING_STARTED, { domain, tab });
    } catch (error) {
      this.logger.error('Error starting tracking:', error);
    }
  }

  /**
   * Stop tracking current tab
   */
  stopTracking() {
    try {
      if (!this.isTracking || !this.currentDomain) return;

      const timeSpent = this.getTimeSpent();
      if (timeSpent > 0) {
        this.updateUsage(this.currentDomain, timeSpent);
      }

      this.isTracking = false;
      this.currentTab = null;
      this.currentDomain = null;
      this.startTime = null;

      this.stopTimer();

      this.logger.debug('Stopped tracking', { timeSpent });
      eventBus.emit(EVENTS.TRACKING_STOPPED, { timeSpent });
    } catch (error) {
      this.logger.error('Error stopping tracking:', error);
    }
  }

  /**
   * Pause tracking (browser lost focus)
   */
  pauseTracking() {
    if (!this.isTracking) return;

    this.stopTimer();
    this.logger.debug('Tracking paused');
  }

  /**
   * Resume tracking (browser gained focus)
   */
  resumeTracking() {
    if (!this.isTracking || !this.currentDomain) return;

    this.startTimer();
    this.logger.debug('Tracking resumed');
  }

  /**
   * Start the tracking timer
   */
  startTimer() {
    this.stopTimer(); // Clear any existing timer

    this.timer = setInterval(() => {
      if (this.isTracking && this.currentDomain) {
        const timeSpent = this.getTimeSpent();
        this.updateUsage(this.currentDomain, CONFIG.TRACKING.UPDATE_INTERVAL / 1000);
        
        eventBus.emit(EVENTS.TRACKING_UPDATED, {
          domain: this.currentDomain,
          timeSpent,
          totalTime: this.dailyUsage[this.currentDomain] || 0
        });
      }
    }, CONFIG.TRACKING.UPDATE_INTERVAL);
  }

  /**
   * Stop the tracking timer
   */
  stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * Get time spent on current tab
   * @returns {number} Time in seconds
   */
  getTimeSpent() {
    if (!this.startTime) return 0;
    return Math.floor((Date.now() - this.startTime) / 1000);
  }

  /**
   * Update usage statistics
   * @param {string} domain - Domain name
   * @param {number} timeSpent - Time spent in seconds
   */
  updateUsage(domain, timeSpent) {
    try {
      if (!domain || timeSpent <= 0) return;

      // Initialize domain if not exists
      if (!this.dailyUsage[domain]) {
        this.dailyUsage[domain] = 0;
      }

      // Add time spent
      this.dailyUsage[domain] += timeSpent;

      this.logger.debug('Usage updated', { domain, timeSpent, total: this.dailyUsage[domain] });
      
      // Save data periodically
      this.saveData();
    } catch (error) {
      this.logger.error('Error updating usage:', error);
    }
  }

  /**
   * Add domain to recent sites
   * @param {string} domain - Domain name
   */
  addToRecentSites(domain) {
    try {
      if (!domain) return;

      // Remove existing entry
      this.recentSites = this.recentSites.filter(site => site !== domain);
      
      // Add to beginning
      this.recentSites.unshift(domain);
      
      // Limit to max recent sites
      if (this.recentSites.length > CONFIG.STORAGE.MAX_RECENT_SITES) {
        this.recentSites = this.recentSites.slice(0, CONFIG.STORAGE.MAX_RECENT_SITES);
      }

      this.logger.debug('Added to recent sites', { domain, recentSites: this.recentSites.length });
    } catch (error) {
      this.logger.error('Error adding to recent sites:', error);
    }
  }

  /**
   * Get tab by ID
   * @param {number} tabId - Tab ID
   * @returns {Promise<Object>} Tab object
   */
  async getTab(tabId) {
    try {
      return await chrome.tabs.get(tabId);
    } catch (error) {
      this.logger.error('Error getting tab:', error);
      return null;
    }
  }

  /**
   * Get current tracking status
   * @returns {Object} Tracking status
   */
  getStatus() {
    return {
      isTracking: this.isTracking,
      currentDomain: this.currentDomain,
      currentTab: this.currentTab,
      timeSpent: this.getTimeSpent(),
      dailyUsage: this.dailyUsage,
      recentSites: this.recentSites,
    };
  }

  /**
   * Get analytics data
   * @returns {Object} Analytics data
   */
  getAnalytics() {
    const totalTime = Object.values(this.dailyUsage).reduce((sum, time) => sum + time, 0);
    const topSites = this.getTopSites();

    return {
      totalTime,
      dailyUsage: this.dailyUsage,
      recentSites: this.recentSites.slice(0, CONFIG.ANALYTICS.TOP_SITES_LIMIT),
      topSites,
      currentDomain: this.currentDomain,
      isTracking: this.isTracking,
    };
  }

  /**
   * Get top sites by time spent
   * @returns {Array} Top sites array
   */
  getTopSites() {
    return Object.entries(this.dailyUsage)
      .sort(([, a], [, b]) => b - a)
      .slice(0, CONFIG.ANALYTICS.TOP_SITES_LIMIT)
      .map(([domain, time]) => ({ domain, time }));
  }

  /**
   * Start daily reset timer
   */
  startDailyResetTimer() {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(CONFIG.TRACKING.DAILY_RESET_HOUR, 0, 0, 0);

    const timeUntilReset = tomorrow.getTime() - now.getTime();

    setTimeout(() => {
      this.resetDailyData();
      this.startDailyResetTimer(); // Schedule next reset
    }, timeUntilReset);

    this.logger.debug('Daily reset timer scheduled', { 
      resetTime: tomorrow.toISOString(),
      timeUntilReset: TimeFormatter.formatTime(timeUntilReset / 1000)
    });
  }

  /**
   * Reset daily data
   */
  async resetDailyData() {
    try {
      this.dailyUsage = {};
      await this.saveData();
      
      this.logger.info('Daily data reset');
      eventBus.emit(EVENTS.DAILY_RESET, { timestamp: Date.now() });
    } catch (error) {
      this.logger.error('Error resetting daily data:', error);
    }
  }

  /**
   * Reset all tracking data
   */
  async resetAllData() {
    try {
      this.stopTracking();
      this.dailyUsage = {};
      this.recentSites = [];
      await this.saveData();
      
      this.logger.info('All tracking data reset');
      eventBus.emit(EVENTS.DATA_RESET, { service: 'Tracker' });
    } catch (error) {
      this.logger.error('Error resetting all data:', error);
    }
  }

  /**
   * Load demo data for testing
   */
  async loadDemoData() {
    try {
      this.dailyUsage = {
        'youtube.com': 3600, // 1 hour
        'facebook.com': 1800, // 30 minutes
        'twitter.com': 900, // 15 minutes
        'github.com': 7200, // 2 hours
        'stackoverflow.com': 1800, // 30 minutes
      };
      
      this.recentSites = ['github.com', 'stackoverflow.com', 'youtube.com', 'facebook.com', 'twitter.com'];
      
      await this.saveData();
      
      this.logger.info('Demo data loaded');
      eventBus.emit(EVENTS.DATA_LOADED, { service: 'Tracker', demo: true });
    } catch (error) {
      this.logger.error('Error loading demo data:', error);
    }
  }
}
