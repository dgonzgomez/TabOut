/**
 * Event Bus - Centralized event management system
 * Implements Observer pattern for loose coupling between modules
 */

export class EventBus {
  constructor() {
    this.events = new Map();
    this.middleware = [];
  }

  /**
   * Subscribe to an event
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   * @param {Object} options - Subscription options
   * @returns {Function} Unsubscribe function
   */
  on(event, callback, options = {}) {
    if (!this.events.has(event)) {
      this.events.set(event, new Set());
    }

    const subscription = {
      callback,
      once: options.once || false,
      priority: options.priority || 0,
      id: this.generateId(),
    };

    this.events.get(event).add(subscription);

    // Return unsubscribe function
    return () => this.off(event, subscription.id);
  }

  /**
   * Subscribe to an event once
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   * @returns {Function} Unsubscribe function
   */
  once(event, callback) {
    return this.on(event, callback, { once: true });
  }

  /**
   * Unsubscribe from an event
   * @param {string} event - Event name
   * @param {string} subscriptionId - Subscription ID
   */
  off(event, subscriptionId) {
    if (!this.events.has(event)) return;

    const subscriptions = this.events.get(event);
    for (const subscription of subscriptions) {
      if (subscription.id === subscriptionId) {
        subscriptions.delete(subscription);
        break;
      }
    }

    // Clean up empty event sets
    if (subscriptions.size === 0) {
      this.events.delete(event);
    }
  }

  /**
   * Emit an event
   * @param {string} event - Event name
   * @param {*} data - Event data
   * @param {Object} options - Emit options
   */
  emit(event, data = null, options = {}) {
    if (!this.events.has(event)) return;

    const subscriptions = Array.from(this.events.get(event))
      .sort((a, b) => b.priority - a.priority); // Higher priority first

    const eventContext = {
      event,
      data,
      timestamp: Date.now(),
      options,
    };

    // Apply middleware
    for (const middleware of this.middleware) {
      if (middleware.beforeEmit) {
        middleware.beforeEmit(eventContext);
      }
    }

    // Execute callbacks
    for (const subscription of subscriptions) {
      try {
        subscription.callback(eventContext.data, eventContext);
        
        // Remove one-time subscriptions
        if (subscription.once) {
          this.events.get(event).delete(subscription);
        }
      } catch (error) {
        console.error(`Error in event handler for ${event}:`, error);
        this.emit('error', { event, error, subscription });
      }
    }

    // Apply post-emit middleware
    for (const middleware of this.middleware) {
      if (middleware.afterEmit) {
        middleware.afterEmit(eventContext);
      }
    }
  }

  /**
   * Add middleware for event processing
   * @param {Object} middleware - Middleware object
   */
  use(middleware) {
    this.middleware.push(middleware);
  }

  /**
   * Remove all listeners for an event
   * @param {string} event - Event name
   */
  removeAllListeners(event) {
    if (event) {
      this.events.delete(event);
    } else {
      this.events.clear();
    }
  }

  /**
   * Get all registered events
   * @returns {Array} Array of event names
   */
  getEvents() {
    return Array.from(this.events.keys());
  }

  /**
   * Get listener count for an event
   * @param {string} event - Event name
   * @returns {number} Number of listeners
   */
  getListenerCount(event) {
    return this.events.has(event) ? this.events.get(event).size : 0;
  }

  /**
   * Generate unique subscription ID
   * @returns {string} Unique ID
   */
  generateId() {
    return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Create a namespaced event bus
   * @param {string} namespace - Namespace prefix
   * @returns {Object} Namespaced event bus
   */
  namespace(namespace) {
    return {
      on: (event, callback, options) => 
        this.on(`${namespace}:${event}`, callback, options),
      once: (event, callback) => 
        this.once(`${namespace}:${event}`, callback),
      off: (event, subscriptionId) => 
        this.off(`${namespace}:${event}`, subscriptionId),
      emit: (event, data, options) => 
        this.emit(`${namespace}:${event}`, data, options),
    };
  }
}

// Create global event bus instance
export const eventBus = new EventBus();

// Add logging middleware in development (guarded for Chrome environment)
try {
  const env = (typeof process !== 'undefined' && process && process.env && process.env.NODE_ENV) ? process.env.NODE_ENV : 'production';
  if (env === 'development') {
    eventBus.use({
      beforeEmit: (context) => {
        console.log(`[EventBus] Emitting: ${context.event}`, context.data);
      },
    });
  }
} catch (_) {
  // no-op
}
