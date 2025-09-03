/**
 * TabOut Popup Script - Updated for modular architecture
 * Handles popup UI interactions and data display
 */
class PopupManager {
    constructor() {
        this.analytics = null;
        this.currentTab = null;
        this.updateInterval = null;
        
        this.init();
    }

    async init() {
        // Set up event listeners
        this.setupEventListeners();
        
        // Load initial data
        await this.loadData();
        
        // Start real-time updates
        this.startUpdates();
    }

    setupEventListeners() {
        // Options page button
        document.getElementById('openOptions').addEventListener('click', (e) => {
            e.preventDefault();
            chrome.runtime.openOptionsPage();
        });
    }

    async loadData() {
        try {
            // Get analytics data
            this.analytics = await this.sendMessage({ type: 'getAnalytics' });
            
            // Get current active tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            this.currentTab = tab;
            
            // Update UI
            this.updateUI();
            
            // Hide loading, show content
            document.getElementById('loading').style.display = 'none';
            document.getElementById('content').style.display = 'block';
            
        } catch (error) {
            console.error('Error loading data:', error);
            this.showError('Failed to load data');
        }
    }

    updateUI() {
        this.updateStats();
        this.updateCurrentSite();
        this.updateTopSites();
    }

    updateStats() {
        if (!this.analytics) return;
        
        // Calculate total time
        const totalSeconds = Object.values(this.analytics.dailyUsage || {}).reduce((sum, time) => sum + time, 0);
        const totalMinutes = Math.floor(totalSeconds / 60);
        
        document.getElementById('totalTime').textContent = this.formatTime(totalMinutes);
        document.getElementById('blockedSites').textContent = (this.analytics.blockedSites || []).length.toString();
    }

    updateCurrentSite() {
        if (!this.currentTab || !this.currentTab.url) {
            document.getElementById('currentSiteCard').style.display = 'none';
            return;
        }
        
        const domain = this.extractDomain(this.currentTab.url);
        if (!domain) {
            document.getElementById('currentSiteCard').style.display = 'none';
            return;
        }
        
        const timeSpent = this.analytics.dailyUsage[domain] || 0;
        const timeLimit = this.analytics.timeLimits[domain];
        
        document.getElementById('currentDomain').textContent = domain;
        document.getElementById('currentTime').textContent = this.formatTime(Math.floor(timeSpent / 60));
        
        // Show progress bar if there's a time limit
        if (timeLimit) {
            const progress = Math.min((timeSpent / 60) / timeLimit * 100, 100);
            document.getElementById('currentProgress').style.width = `${progress}%`;
        } else {
            document.getElementById('currentProgress').style.width = '0%';
        }
        
        document.getElementById('currentSiteCard').style.display = 'block';
    }

    updateTopSites() {
        if (!this.analytics || !this.analytics.dailyUsage) {
            return;
        }
        
        const sites = Object.entries(this.analytics.dailyUsage)
            .sort(([,a], [,b]) => b - a)
            .slice(0, 5);
        
        const container = document.getElementById('topSitesList');
        
        if (sites.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📈</div>
                    <div>Start browsing to see your top sites</div>
                </div>
            `;
            return;
        }
        
        container.innerHTML = sites.map(([domain, time]) => {
            const minutes = Math.floor(time / 60);
            const isBlocked = this.analytics.blockedSites.includes(domain);
            const hasLimit = this.analytics.timeLimits[domain];
            
            return `
                <div class="site-item">
                    <div class="site-domain" title="${domain}">
                        ${domain}
                        ${isBlocked ? ' [BLOCKED]' : ''}
                        ${hasLimit ? ' [LIMITED]' : ''}
                    </div>
                    <div class="site-time">${this.formatTime(minutes)}</div>
                </div>
            `;
        }).join('');
    }

    startUpdates() {
        // Update every 5 seconds
        this.updateInterval = setInterval(async () => {
            try {
                this.analytics = await this.sendMessage({ type: 'getAnalytics' });
                this.updateUI();
            } catch (error) {
                console.error('Error updating data:', error);
            }
        }, 5000);
    }

    stopUpdates() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }

    async sendMessage(message) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(message, (response) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve(response && response.success ? response.data : response);
                }
            });
        });
    }

    extractDomain(url) {
        try {
            const urlObj = new URL(url);
            return urlObj.hostname.replace('www.', '');
        } catch (error) {
            return null;
        }
    }

    formatTime(minutes) {
        if (minutes < 60) {
            return `${minutes}m`;
        } else {
            const hours = Math.floor(minutes / 60);
            const remainingMinutes = minutes % 60;
            return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
        }
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 1rem;
            left: 1rem;
            right: 1rem;
            padding: 0.75rem;
            border-radius: 8px;
            font-size: 0.9rem;
            font-weight: 500;
            text-align: center;
            z-index: 1000;
            animation: slideIn 0.3s ease;
            ${type === 'success' ? 'background: rgba(76, 175, 80, 0.9);' : ''}
            ${type === 'error' ? 'background: rgba(244, 67, 54, 0.9);' : ''}
            ${type === 'info' ? 'background: rgba(33, 150, 243, 0.9);' : ''}
        `;
        notification.textContent = message;
        
        // Add animation styles
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateY(-100%); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateY(0); opacity: 1; }
                to { transform: translateY(-100%); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
        
        document.body.appendChild(notification);
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PopupManager();
});

// Clean up when popup is closed
window.addEventListener('beforeunload', () => {
    // Cleanup is handled automatically by browser
});
