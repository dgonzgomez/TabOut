/**
 * TabOut App - Main application orchestrator
 * Coordinates all modules and handles Chrome extension lifecycle
 */

import { CONFIG, EVENTS, MESSAGES } from '../config/constants.js';
import { eventBus } from './event-bus.js';
import { storageService } from '../services/storage-service.js';
import { Tracker } from './tracker.js';
import { Blocker } from './blocker.js';
import { TimeLimits } from './time-limits.js';
import { Analytics } from './analytics.js';
import { Logger } from '../utils/logger.js';

export class TabOutApp {
  constructor() {
    
    this.logger = new Logger('TabOutApp');
    this.isInitialized = false;
    this.modules = {
      tracker: null,
      blocker: null,
      timeLimits: null,
      analytics: null
    };
    
    this.initialize();
  }

  /**
   * Initialize the application
   */
  async initialize() {
    try {
      
      this.logger.info('Initializing TabOut application...');
      
      // Initialize storage service first
      await storageService.initialize();
      
      // Initialize core modules
      await this.initializeModules();
      
      // Setup message handling
      this.setupMessageHandlers();
      
      // Setup event listeners
      this.setupEventListeners();
      
      this.isInitialized = true;
      this.logger.info('TabOut application initialized successfully');
      
      
      // Emit initialization complete event
      eventBus.emit(EVENTS.DATA_LOADED, { service: 'TabOutApp' });
    } catch (error) {
      this.logger.error('Failed to initialize TabOut application:', error);
      throw error;
    }
  }

  /**
   * Initialize all core modules
   */
  async initializeModules() {
    try {
      // Initialize modules in order
      this.modules.tracker = new Tracker();
      this.modules.blocker = new Blocker();
      this.modules.timeLimits = new TimeLimits();
      this.modules.analytics = new Analytics();
      
      // Wait for all modules to initialize
      await Promise.all([
        this.modules.tracker.initialize(),
        this.modules.blocker.initialize(),
        this.modules.timeLimits.initialize(),
        this.modules.analytics.initialize()
      ]);
      
      this.logger.info('All modules initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize modules:', error);
      throw error;
    }
  }

  /**
   * Setup Chrome extension message handlers
   */
  setupMessageHandlers() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async response
    });
  }

  /**
   * Handle incoming messages
   * @param {Object} message - Message object
   * @param {Object} sender - Sender information
   * @param {Function} sendResponse - Response function
   */
  async handleMessage(message, sender, sendResponse) {
    try {
      this.logger.debug('Received message', { type: message.type, sender: sender.tab?.url });
      
      let response = null;
      
      switch (message.type) {
        case MESSAGES.GET_ANALYTICS:
          response = await this.handleGetAnalytics();
          break;
          
        case MESSAGES.BLOCK_SITE:
          response = await this.handleBlockSite(message.domain);
          break;
          
        case MESSAGES.UNBLOCK_SITE:
          response = await this.handleUnblockSite(message.domain);
          break;
          
        case MESSAGES.SET_TIME_LIMIT:
          response = await this.handleSetTimeLimit(message.domain, message.minutes);
          break;
          
        case MESSAGES.REMOVE_TIME_LIMIT:
          response = await this.handleRemoveTimeLimit(message.domain);
          break;
          
        case MESSAGES.CLEAR_ALL_BLOCKS:
          response = await this.handleClearAllBlocks();
          break;
          
        case MESSAGES.CLEAR_ALL_TIME_LIMITS:
          response = await this.handleClearAllTimeLimits();
          break;
          
        case MESSAGES.RESET_ALL_DATA:
          response = await this.handleResetAllData();
          break;
          
        case MESSAGES.LOAD_DEMO_DATA:
          response = await this.handleLoadDemoData();
          break;
          
        case MESSAGES.GET_CURRENT_TAB:
          response = await this.handleGetCurrentTab();
          break;
          
        
          
        default:
          this.logger.warn('Unknown message type', { type: message.type });
          response = { success: false, error: 'Unknown message type' };
      }
      
      sendResponse(response);
    } catch (error) {
      this.logger.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  /**
   * Handle get analytics message
   */
  async handleGetAnalytics() {
    try {
      const analytics = await this.modules.analytics.getAnalytics();
      return { success: true, data: analytics };
    } catch (error) {
      this.logger.error('Error getting analytics:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle block site message
   */
  async handleBlockSite(domain) {
    try {
      const success = await this.modules.blocker.blockSite(domain);
      return { success, domain };
    } catch (error) {
      this.logger.error('Error blocking site:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle unblock site message
   */
  async handleUnblockSite(domain) {
    try {
      const success = await this.modules.blocker.unblockSite(domain);
      return { success, domain };
    } catch (error) {
      this.logger.error('Error unblocking site:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle set time limit message
   */
  async handleSetTimeLimit(domain, minutes) {
    try {
      const success = await this.modules.timeLimits.setTimeLimit(domain, minutes);
      return { success, domain, minutes };
    } catch (error) {
      this.logger.error('Error setting time limit:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle remove time limit message
   */
  async handleRemoveTimeLimit(domain) {
    try {
      const success = await this.modules.timeLimits.removeTimeLimit(domain);
      return { success, domain };
    } catch (error) {
      this.logger.error('Error removing time limit:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle clear all blocks message
   */
  async handleClearAllBlocks() {
    try {
      const success = await this.modules.blocker.clearAllBlockedSites();
      return { success };
    } catch (error) {
      this.logger.error('Error clearing all blocks:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle clear all time limits message
   */
  async handleClearAllTimeLimits() {
    try {
      const success = await this.modules.timeLimits.clearAllTimeLimits();
      return { success };
    } catch (error) {
      this.logger.error('Error clearing all time limits:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle reset all data message
   */
  async handleResetAllData() {
    try {
      await Promise.all([
        this.modules.tracker.resetAllData(),
        this.modules.blocker.resetAllData(),
        this.modules.timeLimits.resetAllData(),
        this.modules.analytics.resetAllData()
      ]);
      
      return { success: true };
    } catch (error) {
      this.logger.error('Error resetting all data:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle load demo data message
   */
  async handleLoadDemoData() {
    try {
      await Promise.all([
        this.modules.tracker.loadDemoData(),
        this.modules.blocker.loadDemoData(),
        this.modules.timeLimits.loadDemoData()
      ]);
      
      return { success: true };
    } catch (error) {
      this.logger.error('Error loading demo data:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle get current tab message
   */
  async handleGetCurrentTab() {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs.length === 0) {
        return { success: false, error: 'No active tab found' };
      }
      
      const currentTab = tabs[0];
      return { 
        success: true, 
        data: {
          id: currentTab.id,
          url: currentTab.url,
          title: currentTab.title,
          domain: this.modules.tracker.currentDomain
        }
      };
    } catch (error) {
      this.logger.error('Error getting current tab:', error);
      return { success: false, error: error.message };
    }
  }

  

  /**
   * Setup application event listeners
   */
  setupEventListeners() {
    // Listen for time limit reached events
    eventBus.on(EVENTS.TIME_LIMIT_REACHED, (data) => {
      this.handleTimeLimitReached(data);
    });

    // Listen for daily reset events
    eventBus.on(EVENTS.DAILY_RESET, () => {
      this.handleDailyReset();
    });

    // Listen for error events
    eventBus.on('error', (data) => {
      this.handleError(data);
    });
  }

  /**
   * Handle time limit reached
   * @param {Object} data - Time limit data
   */
  async handleTimeLimitReached(data) {
    try {
      this.logger.warn('Time limit reached', data);
      
      // Block the site when time limit is reached
      await this.modules.blocker.blockSite(data.domain);
      
      // Send notification
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'TabOut - Time Limit Reached',
        message: `Your daily limit for ${data.domain} has been reached. The site has been blocked.`
      });
    } catch (error) {
      this.logger.error('Error handling time limit reached:', error);
    }
  }

  /**
   * Handle daily reset
   */
  async handleDailyReset() {
    try {
      this.logger.info('Handling daily reset');
      
      // Clear all blocking rules and reapply
      await this.modules.blocker.clearExistingRules();
      await this.modules.blocker.updateBlockingRules();
      
      // Reset notification flags
      this.modules.timeLimits.limitNotifications.clear();
    } catch (error) {
      this.logger.error('Error handling daily reset:', error);
    }
  }

  /**
   * Handle application errors
   * @param {Object} data - Error data
   */
  handleError(data) {
    this.logger.error('Application error:', data);
    
    // Send error notification
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'TabOut - Error',
      message: 'An error occurred in TabOut. Check the console for details.'
    });
  }

  /**
   * Get application status
   * @returns {Object} Application status
   */
  getStatus() {
    return {
      isInitialized: this.isInitialized,
      modules: {
        tracker: this.modules.tracker ? this.modules.tracker.getStatus() : null,
        blocker: this.modules.blocker ? this.modules.blocker.getStats() : null,
        timeLimits: this.modules.timeLimits ? this.modules.timeLimits.getStats() : null,
        analytics: this.modules.analytics ? this.modules.analytics.getStats() : null
      },
      storage: storageService.getStats(),
      version: CONFIG.EXTENSION.VERSION
    };
  }

  /**
   * Shutdown the application
   */
  async shutdown() {
    try {
      this.logger.info('Shutting down TabOut application...');
      
      // Stop tracking
      if (this.modules.tracker) {
        this.modules.tracker.stopTracking();
      }
      
      // Save all data
      await storageService.persistCache();
      
      this.logger.info('TabOut application shutdown complete');
    } catch (error) {
      this.logger.error('Error during shutdown:', error);
    }
  }
}

// Create and initialize the application
const app = new TabOutApp();

// Handle extension lifecycle
chrome.runtime.onStartup.addListener(() => {
  app.logger.info('Extension startup');
});

chrome.runtime.onSuspend.addListener(() => {
  app.shutdown();
});

// Export for testing
export { app };
