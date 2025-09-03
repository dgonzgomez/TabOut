/**
 * Logger - Centralized logging system with different log levels
 * Provides structured logging with context and filtering
 */

export class Logger {
  constructor(context = 'TabOut') {
    this.context = context;
    this.logLevel = this.getLogLevel();
    this.logHistory = [];
    this.maxHistorySize = 1000;
  }

  /**
   * Get current log level from environment or default
   * @returns {string} Log level
   */
  getLogLevel() {
    // In production, only show errors and warnings
    // In development, show all logs
    const env = (typeof process !== 'undefined' && process && process.env && process.env.NODE_ENV) ? process.env.NODE_ENV : 'production';
    return env === 'development' ? 'debug' : 'warn';
  }

  /**
   * Set log level
   * @param {string} level - Log level (debug, info, warn, error)
   */
  setLogLevel(level) {
    this.logLevel = level;
  }

  /**
   * Get numeric value for log level
   * @param {string} level - Log level
   * @returns {number} Numeric value
   */
  getLevelValue(level) {
    const levels = { debug: 0, info: 1, warn: 2, error: 3 };
    return levels[level] || 0;
  }

  /**
   * Check if log level should be output
   * @param {string} level - Log level
   * @returns {boolean} Should output
   */
  shouldLog(level) {
    return this.getLevelValue(level) >= this.getLevelValue(this.logLevel);
  }

  /**
   * Format log message
   * @param {string} level - Log level
   * @param {string} message - Log message
   * @param {*} data - Additional data
   * @returns {Object} Formatted log entry
   */
  formatLog(level, message, data = null) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      context: this.context,
      message,
      data,
    };

    // Add to history
    this.logHistory.push(logEntry);
    if (this.logHistory.length > this.maxHistorySize) {
      this.logHistory.shift();
    }

    return logEntry;
  }

  /**
   * Output log to console
   * @param {Object} logEntry - Formatted log entry
   */
  outputLog(logEntry) {
    const { timestamp, level, context, message, data } = logEntry;
    const prefix = `[${timestamp}] [${level.toUpperCase()}] [${context}]`;
    
    switch (level) {
      case 'debug':
        console.debug(prefix, message, data || '');
        break;
      case 'info':
        console.info(prefix, message, data || '');
        break;
      case 'warn':
        console.warn(prefix, message, data || '');
        break;
      case 'error':
        console.error(prefix, message, data || '');
        break;
      default:
        console.log(prefix, message, data || '');
    }
  }

  /**
   * Debug level logging
   * @param {string} message - Log message
   * @param {*} data - Additional data
   */
  debug(message, data = null) {
    if (!this.shouldLog('debug')) return;
    
    const logEntry = this.formatLog('debug', message, data);
    this.outputLog(logEntry);
  }

  /**
   * Info level logging
   * @param {string} message - Log message
   * @param {*} data - Additional data
   */
  info(message, data = null) {
    if (!this.shouldLog('info')) return;
    
    const logEntry = this.formatLog('info', message, data);
    this.outputLog(logEntry);
  }

  /**
   * Warning level logging
   * @param {string} message - Log message
   * @param {*} data - Additional data
   */
  warn(message, data = null) {
    if (!this.shouldLog('warn')) return;
    
    const logEntry = this.formatLog('warn', message, data);
    this.outputLog(logEntry);
  }

  /**
   * Error level logging
   * @param {string} message - Log message
   * @param {*} data - Additional data
   */
  error(message, data = null) {
    if (!this.shouldLog('error')) return;
    
    const logEntry = this.formatLog('error', message, data);
    this.outputLog(logEntry);
  }

  /**
   * Log performance metrics
   * @param {string} operation - Operation name
   * @param {number} duration - Duration in milliseconds
   * @param {*} metadata - Additional metadata
   */
  performance(operation, duration, metadata = null) {
    const message = `Performance: ${operation} took ${duration}ms`;
    this.info(message, { operation, duration, ...metadata });
  }

  /**
   * Log user action
   * @param {string} action - Action name
   * @param {*} data - Action data
   */
  userAction(action, data = null) {
    this.info(`User Action: ${action}`, data);
  }

  /**
   * Log system event
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  systemEvent(event, data = null) {
    this.info(`System Event: ${event}`, data);
  }

  /**
   * Get log history
   * @param {string} level - Filter by log level
   * @param {number} limit - Maximum number of entries
   * @returns {Array} Log history
   */
  getHistory(level = null, limit = null) {
    let history = this.logHistory;
    
    if (level) {
      history = history.filter(entry => entry.level === level);
    }
    
    if (limit) {
      history = history.slice(-limit);
    }
    
    return history;
  }

  /**
   * Clear log history
   */
  clearHistory() {
    this.logHistory = [];
  }

  /**
   * Export logs as JSON
   * @returns {string} JSON string of logs
   */
  exportLogs() {
    return JSON.stringify(this.logHistory, null, 2);
  }

  /**
   * Create a child logger with additional context
   * @param {string} childContext - Additional context
   * @returns {Logger} Child logger instance
   */
  child(childContext) {
    return new Logger(`${this.context}:${childContext}`);
  }
}

// Create default logger instance
export const logger = new Logger('TabOut');
