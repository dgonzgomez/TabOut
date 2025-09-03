/**
 * URL Parser - Utility functions for URL manipulation and domain extraction
 * Handles various URL formats and edge cases
 */

import { CONFIG } from '../config/constants.js';

export class URLParser {
  /**
   * Extract domain from URL
   * @param {string} url - Full URL
   * @returns {string} Domain name
   */
  static extractDomain(url) {
    if (!url || typeof url !== 'string') {
      return 'unknown';
    }

    try {
      // Handle special URLs
      if (this.isSpecialUrl(url)) {
        return this.getSpecialUrlDomain(url);
      }

      // Parse URL
      const urlObj = new URL(url);
      return urlObj.hostname.toLowerCase();
    } catch (error) {
      // Fallback for malformed URLs
      return this.extractDomainFallback(url);
    }
  }

  /**
   * Extract domain name without subdomain
   * @param {string} url - Full URL
   * @returns {string} Root domain name
   */
  static extractRootDomain(url) {
    const domain = this.extractDomain(url);
    
    if (domain === 'unknown' || this.isSpecialUrl(url)) {
      return domain;
    }

    const parts = domain.split('.');
    
    // Handle domains with multiple parts
    if (parts.length >= 2) {
      // For domains like 'www.example.co.uk', return 'example.co.uk'
      if (parts.length > 2 && parts[0] === 'www') {
        return parts.slice(1).join('.');
      }
      // For domains like 'example.com', return 'example.com'
      return parts.slice(-2).join('.');
    }
    
    return domain;
  }

  /**
   * Get display name for domain
   * @param {string} url - Full URL
   * @returns {string} Display name
   */
  static getDisplayName(url) {
    const domain = this.extractRootDomain(url);
    
    // Capitalize first letter
    return domain.charAt(0).toUpperCase() + domain.slice(1);
  }

  /**
   * Check if URL should be tracked
   * @param {string} url - Full URL
   * @returns {boolean} Should track
   */
  static shouldTrack(url) {
    if (!url || typeof url !== 'string') {
      return false;
    }

    // Check excluded domains
    for (const excluded of CONFIG.EXCLUDED_DOMAINS) {
      if (url.includes(excluded)) {
        return false;
      }
    }

    // Check for valid protocols
    const validProtocols = ['http:', 'https:'];
    try {
      const urlObj = new URL(url);
      return validProtocols.includes(urlObj.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Check if URL is a special URL (chrome://, about:, etc.)
   * @param {string} url - Full URL
   * @returns {boolean} Is special URL
   */
  static isSpecialUrl(url) {
    const specialProtocols = [
      'chrome://',
      'chrome-extension://',
      'moz-extension://',
      'edge://',
      'about:',
      'file://',
      'data:',
    ];

    return specialProtocols.some(protocol => url.startsWith(protocol));
  }

  /**
   * Get domain for special URLs
   * @param {string} url - Special URL
   * @returns {string} Domain name
   */
  static getSpecialUrlDomain(url) {
    if (url.startsWith('chrome://')) {
      return 'chrome';
    }
    if (url.startsWith('chrome-extension://')) {
      return 'extension';
    }
    if (url.startsWith('moz-extension://')) {
      return 'extension';
    }
    if (url.startsWith('edge://')) {
      return 'edge';
    }
    if (url.startsWith('about:')) {
      return 'about';
    }
    if (url.startsWith('file://')) {
      return 'file';
    }
    if (url.startsWith('data:')) {
      return 'data';
    }
    
    return 'unknown';
  }

  /**
   * Fallback domain extraction for malformed URLs
   * @param {string} url - Malformed URL
   * @returns {string} Extracted domain
   */
  static extractDomainFallback(url) {
    // Try to extract domain using regex
    const domainMatch = url.match(/(?:https?:\/\/)?(?:www\.)?([^\/\?]+)/);
    if (domainMatch && domainMatch[1]) {
      return domainMatch[1].toLowerCase();
    }
    
    return 'unknown';
  }

  /**
   * Normalize URL for consistent tracking
   * @param {string} url - Original URL
   * @returns {string} Normalized URL
   */
  static normalizeUrl(url) {
    if (!url || typeof url !== 'string') {
      return '';
    }

    try {
      const urlObj = new URL(url);
      
      // Remove www prefix for consistency
      if (urlObj.hostname.startsWith('www.')) {
        urlObj.hostname = urlObj.hostname.substring(4);
      }
      
      // Remove trailing slash
      if (urlObj.pathname === '/') {
        urlObj.pathname = '';
      }
      
      return urlObj.toString();
    } catch {
      return url;
    }
  }

  /**
   * Check if two URLs belong to the same domain
   * @param {string} url1 - First URL
   * @param {string} url2 - Second URL
   * @returns {boolean} Same domain
   */
  static isSameDomain(url1, url2) {
    const domain1 = this.extractRootDomain(url1);
    const domain2 = this.extractRootDomain(url2);
    
    return domain1 === domain2 && domain1 !== 'unknown';
  }

  /**
   * Get URL category based on domain
   * @param {string} url - Full URL
   * @returns {string} Category
   */
  static getUrlCategory(url) {
    const domain = this.extractRootDomain(url);
    
    // Social media
    const socialDomains = ['facebook.com', 'twitter.com', 'instagram.com', 'linkedin.com', 'tiktok.com'];
    if (socialDomains.includes(domain)) {
      return 'social';
    }
    
    // Entertainment
    const entertainmentDomains = ['youtube.com', 'netflix.com', 'twitch.tv', 'reddit.com'];
    if (entertainmentDomains.includes(domain)) {
      return 'entertainment';
    }
    
    // News
    const newsDomains = ['cnn.com', 'bbc.com', 'nytimes.com', 'reuters.com'];
    if (newsDomains.includes(domain)) {
      return 'news';
    }
    
    // Shopping
    const shoppingDomains = ['amazon.com', 'ebay.com', 'shopify.com'];
    if (shoppingDomains.includes(domain)) {
      return 'shopping';
    }
    
    // Work/Productivity
    const workDomains = ['gmail.com', 'outlook.com', 'slack.com', 'zoom.us'];
    if (workDomains.includes(domain)) {
      return 'work';
    }
    
    return 'other';
  }

  /**
   * Validate URL format
   * @param {string} url - URL to validate
   * @returns {boolean} Is valid URL
   */
  static isValidUrl(url) {
    if (!url || typeof url !== 'string') {
      return false;
    }

    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get URL without protocol
   * @param {string} url - Full URL
   * @returns {string} URL without protocol
   */
  static removeProtocol(url) {
    if (!url) return '';
    
    return url.replace(/^https?:\/\//, '');
  }

  /**
   * Get URL with protocol
   * @param {string} url - URL without protocol
   * @param {string} protocol - Protocol to add (default: https)
   * @returns {string} URL with protocol
   */
  static addProtocol(url, protocol = 'https') {
    if (!url) return '';
    
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    
    return `${protocol}://${url}`;
  }
}
