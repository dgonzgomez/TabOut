/**
 * Time Formatter - Utility functions for time formatting and calculations
 * Handles various time formats and conversions
 */

export class TimeFormatter {
  /**
   * Format seconds into human-readable time
   * @param {number} seconds - Time in seconds
   * @param {Object} options - Formatting options
   * @returns {string} Formatted time string
   */
  static formatTime(seconds, options = {}) {
    if (!seconds || seconds < 0) {
      return options.short ? '0s' : '0 seconds';
    }

    const {
      short = false,
      showSeconds = true,
      showZero = false,
      maxUnits = 2,
    } = options;

    const timeUnits = this.getTimeUnits(seconds);
    const formattedUnits = this.formatTimeUnits(timeUnits, { short, showSeconds, maxUnits });

    if (formattedUnits.length === 0) {
      return showZero ? (short ? '0s' : '0 seconds') : '';
    }

    return formattedUnits.join(' ');
  }

  /**
   * Get time units breakdown
   * @param {number} seconds - Time in seconds
   * @returns {Object} Time units object
   */
  static getTimeUnits(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    return { hours, minutes, seconds: secs };
  }

  /**
   * Format time units into array of strings
   * @param {Object} timeUnits - Time units object
   * @param {Object} options - Formatting options
   * @returns {Array<string>} Array of formatted time strings
   */
  static formatTimeUnits(timeUnits, options = {}) {
    const { short = false, showSeconds = true, maxUnits = 2 } = options;
    const { hours, minutes, seconds } = timeUnits;
    const units = [];

    // Add hours
    if (hours > 0) {
      units.push(short ? `${hours}h` : `${hours} hour${hours !== 1 ? 's' : ''}`);
    }

    // Add minutes
    if (minutes > 0 || (hours > 0 && units.length < maxUnits)) {
      units.push(short ? `${minutes}m` : `${minutes} minute${minutes !== 1 ? 's' : ''}`);
    }

    // Add seconds
    if (showSeconds && (seconds > 0 || units.length === 0)) {
      if (units.length < maxUnits) {
        units.push(short ? `${seconds}s` : `${seconds} second${seconds !== 1 ? 's' : ''}`);
      }
    }

    return units;
  }

  /**
   * Format time for display in UI
   * @param {number} seconds - Time in seconds
   * @returns {string} UI-formatted time
   */
  static formatForUI(seconds) {
    if (!seconds || seconds < 0) return '0m';

    const { hours, minutes } = this.getTimeUnits(seconds);

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Format time for popup display
   * @param {number} seconds - Time in seconds
   * @returns {string} Popup-formatted time
   */
  static formatForPopup(seconds) {
    if (!seconds || seconds < 0) return '0m';

    const { hours, minutes, seconds: secs } = this.getTimeUnits(seconds);

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }

  /**
   * Format time for chart display
   * @param {number} seconds - Time in seconds
   * @returns {string} Chart-formatted time
   */
  static formatForChart(seconds) {
    if (!seconds || seconds < 0) return '0m';

    const { hours, minutes } = this.getTimeUnits(seconds);

    if (hours > 0) {
      return `${hours}h`;
    } else {
      return `${minutes}m`;
    }
  }

  /**
   * Convert time string to seconds
   * @param {string} timeString - Time string (e.g., "1h 30m", "90m")
   * @returns {number} Time in seconds
   */
  static parseTimeString(timeString) {
    if (!timeString || typeof timeString !== 'string') {
      return 0;
    }

    let totalSeconds = 0;
    const regex = /(\d+)\s*(h|m|s|hour|minute|second)/gi;
    let match;

    while ((match = regex.exec(timeString)) !== null) {
      const value = parseInt(match[1], 10);
      const unit = match[2].toLowerCase();

      switch (unit) {
        case 'h':
        case 'hour':
          totalSeconds += value * 3600;
          break;
        case 'm':
        case 'minute':
          totalSeconds += value * 60;
          break;
        case 's':
        case 'second':
          totalSeconds += value;
          break;
      }
    }

    return totalSeconds;
  }

  /**
   * Get relative time string
   * @param {number} seconds - Time in seconds
   * @returns {string} Relative time string
   */
  static getRelativeTime(seconds) {
    if (!seconds || seconds < 0) return 'just now';

    const { hours, minutes } = this.getTimeUnits(seconds);

    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days} day${days !== 1 ? 's' : ''} ago`;
    } else if (hours > 0) {
      return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
    } else if (minutes > 0) {
      return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
    } else {
      return 'just now';
    }
  }

  /**
   * Calculate percentage of time limit used
   * @param {number} timeSpent - Time spent in seconds
   * @param {number} timeLimit - Time limit in seconds
   * @returns {number} Percentage (0-100)
   */
  static calculatePercentage(timeSpent, timeLimit) {
    if (!timeLimit || timeLimit <= 0) return 0;
    if (!timeSpent || timeSpent <= 0) return 0;

    const percentage = (timeSpent / timeLimit) * 100;
    return Math.min(Math.max(percentage, 0), 100);
  }

  /**
   * Get time remaining
   * @param {number} timeSpent - Time spent in seconds
   * @param {number} timeLimit - Time limit in seconds
   * @returns {number} Time remaining in seconds
   */
  static getTimeRemaining(timeSpent, timeLimit) {
    if (!timeLimit || timeLimit <= 0) return 0;
    if (!timeSpent || timeSpent <= 0) return timeLimit;

    return Math.max(timeLimit - timeSpent, 0);
  }

  /**
   * Check if time limit is exceeded
   * @param {number} timeSpent - Time spent in seconds
   * @param {number} timeLimit - Time limit in seconds
   * @returns {boolean} Is exceeded
   */
  static isTimeLimitExceeded(timeSpent, timeLimit) {
    if (!timeLimit || timeLimit <= 0) return false;
    if (!timeSpent || timeSpent <= 0) return false;

    return timeSpent >= timeLimit;
  }

  /**
   * Format duration for progress bar
   * @param {number} seconds - Time in seconds
   * @returns {string} Progress bar formatted time
   */
  static formatForProgress(seconds) {
    if (!seconds || seconds < 0) return '0s';

    const { hours, minutes, seconds: secs } = this.getTimeUnits(seconds);

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }

  /**
   * Get time of day string
   * @param {Date} date - Date object
   * @returns {string} Time of day string
   */
  static getTimeOfDay(date = new Date()) {
    const hour = date.getHours();

    if (hour < 6) return 'Late Night';
    if (hour < 12) return 'Morning';
    if (hour < 17) return 'Afternoon';
    if (hour < 21) return 'Evening';
    return 'Night';
  }

  /**
   * Get day of week string
   * @param {Date} date - Date object
   * @returns {string} Day of week string
   */
  static getDayOfWeek(date = new Date()) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[date.getDay()];
  }

  /**
   * Format date for display
   * @param {Date} date - Date object
   * @param {Object} options - Formatting options
   * @returns {string} Formatted date string
   */
  static formatDate(date = new Date(), options = {}) {
    const {
      includeTime = false,
      short = false,
      locale = 'en-US',
    } = options;

    const dateOptions = {
      year: 'numeric',
      month: short ? 'short' : 'long',
      day: 'numeric',
    };

    if (includeTime) {
      dateOptions.hour = '2-digit';
      dateOptions.minute = '2-digit';
    }

    return date.toLocaleDateString(locale, dateOptions);
  }
}
