/**
 * Storage Service - Centralized data persistence layer
 * Handles all Chrome storage operations with error handling and validation
 */

import { CONFIG, STORAGE_KEYS, EVENTS } from '../config/constants.js';
import { eventBus } from '../core/event-bus.js';
import { Logger } from '../utils/logger.js';

export class StorageService {
  constructor() {
    this.logger = new Logger('StorageService');
    this.cache = new Map();
    this.isInitialized = false;
  }

  /**
   * Initialize storage service
   */
  async initialize() {
    try {
      await this.loadAllData();
      this.isInitialized = true;
      this.logger.info('Storage service initialized');
      eventBus.emit(EVENTS.DATA_LOADED, { service: 'StorageService' });
    } catch (error) {
      this.logger.error('Failed to initialize storage service:', error);
      throw error;
    }
  }

  /**
   * Load all data from storage
   */
  async loadAllData() {
    const keys = Object.values(STORAGE_KEYS);
    const data = await this.getMultiple(keys);
    
    // Cache all data
    for (const [key, value] of Object.entries(data)) {
      this.cache.set(key, value);
    }
  }

  /**
   * Get data from storage with caching
   * @param {string} key - Storage key
   * @param {*} defaultValue - Default value if key doesn't exist
   * @returns {Promise<*>} Stored value
   */
  async get(key, defaultValue = null) {
    try {
      // Check cache first
      if (this.cache.has(key)) {
        return this.cache.get(key);
      }

      // Load from Chrome storage
      const result = await chrome.storage.local.get([key]);
      const value = result[key] !== undefined ? result[key] : defaultValue;
      
      // Cache the value
      this.cache.set(key, value);
      
      return value;
    } catch (error) {
      this.logger.error(`Failed to get data for key ${key}:`, error);
      return defaultValue;
    }
  }

  /**
   * Get multiple keys from storage
   * @param {Array<string>} keys - Array of storage keys
   * @returns {Promise<Object>} Object with key-value pairs
   */
  async getMultiple(keys) {
    try {
      const result = await chrome.storage.local.get(keys);
      
      // Update cache
      for (const [key, value] of Object.entries(result)) {
        this.cache.set(key, value);
      }
      
      return result;
    } catch (error) {
      this.logger.error(`Failed to get multiple keys:`, error);
      return {};
    }
  }

  /**
   * Set data in storage
   * @param {string} key - Storage key
   * @param {*} value - Value to store
   * @returns {Promise<boolean>} Success status
   */
  async set(key, value) {
    try {
      await chrome.storage.local.set({ [key]: value });
      
      // Update cache
      this.cache.set(key, value);
      
      this.logger.debug(`Data saved for key: ${key}`);
      eventBus.emit(EVENTS.DATA_SAVED, { key, value });
      
      return true;
    } catch (error) {
      this.logger.error(`Failed to set data for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Set multiple key-value pairs
   * @param {Object} data - Object with key-value pairs
   * @returns {Promise<boolean>} Success status
   */
  async setMultiple(data) {
    try {
      await chrome.storage.local.set(data);
      
      // Update cache
      for (const [key, value] of Object.entries(data)) {
        this.cache.set(key, value);
      }
      
      this.logger.debug(`Multiple data saved:`, Object.keys(data));
      eventBus.emit(EVENTS.DATA_SAVED, { data });
      
      return true;
    } catch (error) {
      this.logger.error('Failed to set multiple data:', error);
      return false;
    }
  }

  /**
   * Remove data from storage
   * @param {string} key - Storage key
   * @returns {Promise<boolean>} Success status
   */
  async remove(key) {
    try {
      await chrome.storage.local.remove([key]);
      
      // Remove from cache
      this.cache.delete(key);
      
      this.logger.debug(`Data removed for key: ${key}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to remove data for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Clear all storage data
   * @returns {Promise<boolean>} Success status
   */
  async clear() {
    try {
      await chrome.storage.local.clear();
      
      // Clear cache
      this.cache.clear();
      
      this.logger.info('All storage data cleared');
      eventBus.emit(EVENTS.DATA_RESET, { service: 'StorageService' });
      
      return true;
    } catch (error) {
      this.logger.error('Failed to clear storage:', error);
      return false;
    }
  }

  /**
   * Get storage usage information
   * @returns {Promise<Object>} Storage usage info
   */
  async getUsage() {
    try {
      return await chrome.storage.local.getBytesInUse();
    } catch (error) {
      this.logger.error('Failed to get storage usage:', error);
      return 0;
    }
  }

  /**
   * Get cached value without async operation
   * @param {string} key - Storage key
   * @param {*} defaultValue - Default value
   * @returns {*} Cached value
   */
  getCached(key, defaultValue = null) {
    return this.cache.get(key) || defaultValue;
  }

  /**
   * Update cached value without persisting
   * @param {string} key - Storage key
   * @param {*} value - New value
   */
  updateCache(key, value) {
    this.cache.set(key, value);
  }

  /**
   * Persist all cached data
   * @returns {Promise<boolean>} Success status
   */
  async persistCache() {
    try {
      const data = Object.fromEntries(this.cache);
      await chrome.storage.local.set(data);
      
      this.logger.debug('Cache persisted to storage');
      eventBus.emit(EVENTS.DATA_SAVED, { data });
      
      return true;
    } catch (error) {
      this.logger.error('Failed to persist cache:', error);
      return false;
    }
  }

  /**
   * Get all cached data
   * @returns {Object} All cached data
   */
  getAllCached() {
    return Object.fromEntries(this.cache);
  }

  /**
   * Validate storage key
   * @param {string} key - Storage key
   * @returns {boolean} Is valid key
   */
  isValidKey(key) {
    return Object.values(STORAGE_KEYS).includes(key);
  }

  /**
   * Get storage statistics
   * @returns {Object} Storage statistics
   */
  getStats() {
    return {
      cacheSize: this.cache.size,
      isInitialized: this.isInitialized,
      keys: Array.from(this.cache.keys()),
    };
  }
}

// Create singleton instance
export const storageService = new StorageService();
