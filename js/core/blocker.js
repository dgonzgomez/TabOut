/**
 * Blocker - Website blocking functionality
 * Handles blocking rules, site management, and blocking enforcement
 */

import { CONFIG, EVENTS } from '../config/constants.js';
import { eventBus } from './event-bus.js';
import { storageService } from '../services/storage-service.js';
import { URLParser } from '../utils/url-parser.js';
import { Logger } from '../utils/logger.js';

export class Blocker {
  constructor() {
    this.logger = new Logger('Blocker');
    this.blockedSites = new Set();
    this.blockingRules = new Map();
    this.ruleIdCounter = 1;
    
    this.initialize();
  }

  /**
   * Initialize the blocker
   */
  async initialize() {
    try {
      await this.loadBlockedSites();
      await this.clearExistingRules();
      await this.updateBlockingRules();
      this.logger.info('Blocker initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize blocker:', error);
      throw error;
    }
  }

  /**
   * Load blocked sites from storage
   */
  async loadBlockedSites() {
    try {
      const blockedSitesArray = await storageService.get(CONFIG.STORAGE.BLOCKED_SITES_KEY, []);
      this.blockedSites = new Set(blockedSitesArray);
      this.logger.debug('Blocked sites loaded', { count: this.blockedSites.size });
    } catch (error) {
      this.logger.error('Failed to load blocked sites:', error);
      throw error;
    }
  }

  /**
   * Save blocked sites to storage
   */
  async saveBlockedSites() {
    try {
      const blockedSitesArray = Array.from(this.blockedSites);
      await storageService.set(CONFIG.STORAGE.BLOCKED_SITES_KEY, blockedSitesArray);
      this.logger.debug('Blocked sites saved', { count: blockedSitesArray.length });
    } catch (error) {
      this.logger.error('Failed to save blocked sites:', error);
    }
  }

  /**
   * Clear existing blocking rules
   */
  async clearExistingRules() {
    try {
      const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
      const ruleIds = existingRules.map(rule => rule.id);
      
      if (ruleIds.length > 0) {
        await chrome.declarativeNetRequest.updateDynamicRules({
          removeRuleIds: ruleIds
        });
        this.logger.debug('Cleared existing rules', { count: ruleIds.length });
      }
    } catch (error) {
      this.logger.error('Failed to clear existing rules:', error);
    }
  }

  /**
   * Update blocking rules for all blocked sites
   */
  async updateBlockingRules() {
    try {
      if (this.blockedSites.size === 0) {
        this.logger.debug('No sites to block');
        return;
      }

      const rules = [];
      const domains = Array.from(this.blockedSites);

      for (const domain of domains) {
        const domainRules = this.createBlockingRules(domain);
        rules.push(...domainRules);
      }

      if (rules.length > 0) {
        await chrome.declarativeNetRequest.updateDynamicRules({
          addRules: rules
        });
        
        this.logger.info('Blocking rules updated', { 
          sites: domains.length, 
          rules: rules.length 
        });
        
        eventBus.emit(EVENTS.BLOCKING_RULES_UPDATED, { 
          sites: domains, 
          rules: rules.length 
        });
      }
    } catch (error) {
      this.logger.error('Failed to update blocking rules:', error);
    }
  }

  /**
   * Create blocking rules for a domain
   * @param {string} domain - Domain to block
   * @returns {Array} Array of blocking rules
   */
  createBlockingRules(domain) {
    const rules = [];
    const blockedPageUrl = chrome.runtime.getURL(CONFIG.BLOCKING.BLOCKED_PAGE_PATH);

    // Rule for domain without www
    rules.push({
      id: this.ruleIdCounter++,
      priority: CONFIG.BLOCKING.RULE_PRIORITY,
      action: {
        type: 'redirect',
        redirect: {
          extensionPath: `${CONFIG.BLOCKING.BLOCKED_PAGE_PATH}?domain=${encodeURIComponent(domain)}`
        }
      },
      condition: {
        urlFilter: `||${domain}/*`,
        resourceTypes: ['main_frame']
      }
    });

    // Rule for domain with www
    rules.push({
      id: this.ruleIdCounter++,
      priority: CONFIG.BLOCKING.RULE_PRIORITY,
      action: {
        type: 'redirect',
        redirect: {
          extensionPath: `${CONFIG.BLOCKING.BLOCKED_PAGE_PATH}?domain=${encodeURIComponent(domain)}`
        }
      },
      condition: {
        urlFilter: `||www.${domain}/*`,
        resourceTypes: ['main_frame']
      }
    });

    return rules;
  }

  /**
   * Block a website
   * @param {string} domain - Domain to block
   * @returns {Promise<boolean>} Success status
   */
  async blockSite(domain) {
    try {
      if (!domain || typeof domain !== 'string') {
        throw new Error('Invalid domain provided');
      }

      // Normalize domain
      const normalizedDomain = this.normalizeDomain(domain);
      
      if (this.blockedSites.has(normalizedDomain)) {
        this.logger.warn('Site already blocked', { domain: normalizedDomain });
        return false;
      }

      // Add to blocked sites
      this.blockedSites.add(normalizedDomain);
      await this.saveBlockedSites();

      // Update blocking rules
      await this.updateBlockingRules();

      this.logger.info('Site blocked successfully', { domain: normalizedDomain });
      eventBus.emit(EVENTS.SITE_BLOCKED, { domain: normalizedDomain });

      return true;
    } catch (error) {
      this.logger.error('Failed to block site:', error);
      return false;
    }
  }

  /**
   * Unblock a website
   * @param {string} domain - Domain to unblock
   * @returns {Promise<boolean>} Success status
   */
  async unblockSite(domain) {
    try {
      if (!domain || typeof domain !== 'string') {
        throw new Error('Invalid domain provided');
      }

      const normalizedDomain = this.normalizeDomain(domain);
      
      if (!this.blockedSites.has(normalizedDomain)) {
        this.logger.warn('Site not blocked', { domain: normalizedDomain });
        return false;
      }

      // Remove from blocked sites
      this.blockedSites.delete(normalizedDomain);
      await this.saveBlockedSites();

      // Update blocking rules
      await this.updateBlockingRules();

      this.logger.info('Site unblocked successfully', { domain: normalizedDomain });
      eventBus.emit(EVENTS.SITE_UNBLOCKED, { domain: normalizedDomain });

      return true;
    } catch (error) {
      this.logger.error('Failed to unblock site:', error);
      return false;
    }
  }

  /**
   * Check if a site is blocked
   * @param {string} domain - Domain to check
   * @returns {boolean} Is blocked
   */
  isSiteBlocked(domain) {
    if (!domain) return false;
    const normalizedDomain = this.normalizeDomain(domain);
    return this.blockedSites.has(normalizedDomain);
  }

  /**
   * Get all blocked sites
   * @returns {Array} Array of blocked domains
   */
  getBlockedSites() {
    return Array.from(this.blockedSites);
  }

  /**
   * Clear all blocked sites
   * @returns {Promise<boolean>} Success status
   */
  async clearAllBlockedSites() {
    try {
      this.blockedSites.clear();
      await this.saveBlockedSites();
      await this.updateBlockingRules();

      this.logger.info('All blocked sites cleared');
      eventBus.emit(EVENTS.BLOCKING_RULES_UPDATED, { sites: [], rules: 0 });

      return true;
    } catch (error) {
      this.logger.error('Failed to clear all blocked sites:', error);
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
   * Validate domain format
   * @param {string} domain - Domain to validate
   * @returns {boolean} Is valid domain
   */
  isValidDomain(domain) {
    if (!domain || typeof domain !== 'string') return false;
    
    // Basic domain validation regex
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    return domainRegex.test(domain);
  }

  /**
   * Get blocking statistics
   * @returns {Object} Blocking statistics
   */
  getStats() {
    return {
      blockedSitesCount: this.blockedSites.size,
      blockedSites: Array.from(this.blockedSites),
      rulesCount: this.blockingRules.size,
    };
  }

  /**
   * Check if URL should be blocked
   * @param {string} url - URL to check
   * @returns {boolean} Should be blocked
   */
  shouldBlockUrl(url) {
    if (!url) return false;
    
    const domain = URLParser.extractDomain(url);
    return this.isSiteBlocked(domain);
  }

  /**
   * Get blocked page URL with domain parameter
   * @param {string} domain - Blocked domain
   * @returns {string} Blocked page URL
   */
  getBlockedPageUrl(domain) {
    const baseUrl = chrome.runtime.getURL(CONFIG.BLOCKING.BLOCKED_PAGE_PATH);
    return `${baseUrl}?domain=${encodeURIComponent(domain)}`;
  }

  /**
   * Reset all blocking data
   */
  async resetAllData() {
    try {
      this.blockedSites.clear();
      this.blockingRules.clear();
      await this.saveBlockedSites();
      await this.clearExistingRules();

      this.logger.info('All blocking data reset');
      eventBus.emit(EVENTS.DATA_RESET, { service: 'Blocker' });
    } catch (error) {
      this.logger.error('Error resetting blocking data:', error);
    }
  }

  /**
   * Load demo blocked sites
   */
  async loadDemoData() {
    try {
      const demoDomains = ['facebook.com', 'twitter.com', 'instagram.com'];
      
      for (const domain of demoDomains) {
        this.blockedSites.add(domain);
      }
      
      await this.saveBlockedSites();
      await this.updateBlockingRules();

      this.logger.info('Demo blocking data loaded');
      eventBus.emit(EVENTS.DATA_LOADED, { service: 'Blocker', demo: true });
    } catch (error) {
      this.logger.error('Error loading demo blocking data:', error);
    }
  }
}
