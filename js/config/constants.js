/**
 * TabOut Configuration Constants
 * Centralized configuration for the entire extension
 */

export const CONFIG = {
  // Tracking Configuration
  TRACKING: {
    UPDATE_INTERVAL: 1000, // 1 second
    MAX_SITES: 1000,
    MIN_TRACKING_TIME: 1000, // Minimum 1 second to count
    DAILY_RESET_HOUR: 0, // Midnight
  },

  // Storage Configuration
  STORAGE: {
    DAILY_USAGE_KEY: 'dailyUsage',
    BLOCKED_SITES_KEY: 'blockedSites',
    TIME_LIMITS_KEY: 'timeLimits',
    RECENT_SITES_KEY: 'recentSites',
    SETTINGS_KEY: 'settings',
    MAX_RECENT_SITES: 10,
  },

  // Blocking Configuration
  BLOCKING: {
    MAX_RULES: 100,
    RULE_PRIORITY: 1,
    BLOCKED_PAGE_PATH: '/html/blocked.html',
  },

  // UI Configuration
  UI: {
    POPUP_WIDTH: 400,
    POPUP_HEIGHT: 600,
    CHART_HEIGHT: 300,
    ANIMATION_DURATION: 300,
  },

  // Analytics Configuration
  ANALYTICS: {
    TOP_SITES_LIMIT: 5,
    CHART_UPDATE_INTERVAL: 5000, // 5 seconds
    DATA_RETENTION_DAYS: 30,
  },

  // Extension Configuration
  EXTENSION: {
    VERSION: '2.0.0',
    NAME: 'TabOut',
    DESCRIPTION: 'Smart Tab Tracker & Website Blocker',
  },

  // Excluded Domains (not tracked)
  EXCLUDED_DOMAINS: [
    'chrome://',
    'chrome-extension://',
    'moz-extension://',
    'edge://',
    'about:',
    'newtab',
    'aknmoglgnalglmjlmbkhknnihnijneec', // Extension ID
  ],
};

export const EVENTS = {
  // Tab Events
  TAB_ACTIVATED: 'tab:activated',
  TAB_UPDATED: 'tab:updated',
  TAB_REMOVED: 'tab:removed',
  
  // Window Events
  WINDOW_FOCUS_CHANGED: 'window:focusChanged',
  
  // Tracking Events
  TRACKING_STARTED: 'tracking:started',
  TRACKING_STOPPED: 'tracking:stopped',
  TRACKING_UPDATED: 'tracking:updated',
  
  // Blocking Events
  SITE_BLOCKED: 'blocking:siteBlocked',
  SITE_UNBLOCKED: 'blocking:siteUnblocked',
  BLOCKING_RULES_UPDATED: 'blocking:rulesUpdated',
  
  // Time Limit Events
  TIME_LIMIT_SET: 'limits:timeLimitSet',
  TIME_LIMIT_REACHED: 'limits:timeLimitReached',
  TIME_LIMIT_REMOVED: 'limits:timeLimitRemoved',
  
  // Storage Events
  DATA_LOADED: 'storage:dataLoaded',
  DATA_SAVED: 'storage:dataSaved',
  DATA_RESET: 'storage:dataReset',
  
  // Analytics Events
  ANALYTICS_UPDATED: 'analytics:updated',
  DAILY_RESET: 'analytics:dailyReset',
  
  // UI Events
  POPUP_OPENED: 'ui:popupOpened',
  OPTIONS_OPENED: 'ui:optionsOpened',
  NOTIFICATION_SHOWN: 'ui:notificationShown',
  
};

export const STORAGE_KEYS = {
  DAILY_USAGE: CONFIG.STORAGE.DAILY_USAGE_KEY,
  BLOCKED_SITES: CONFIG.STORAGE.BLOCKED_SITES_KEY,
  TIME_LIMITS: CONFIG.STORAGE.TIME_LIMITS_KEY,
  RECENT_SITES: CONFIG.STORAGE.RECENT_SITES_KEY,
  SETTINGS: CONFIG.STORAGE.SETTINGS_KEY,
};

export const MESSAGES = {
  GET_ANALYTICS: 'getAnalytics',
  BLOCK_SITE: 'blockSite',
  UNBLOCK_SITE: 'unblockSite',
  SET_TIME_LIMIT: 'setTimeLimit',
  REMOVE_TIME_LIMIT: 'removeTimeLimit',
  CLEAR_ALL_BLOCKS: 'clearAllBlocks',
  CLEAR_ALL_TIME_LIMITS: 'clearAllTimeLimits',
  RESET_ALL_DATA: 'resetAllData',
  LOAD_DEMO_DATA: 'loadDemoData',
  GET_CURRENT_TAB: 'getCurrentTab',
  
};
