/**
 * TabOut Options Page Script - Updated for modular architecture
 * Handles options page UI interactions and data management
 */
class OptionsManager {
    constructor() {
        this.analytics = null;
        this.currentTab = 'analytics';
        
        this.init();
    }

    async init() {
        // Set up event listeners
        this.setupEventListeners();
        
        // Load initial data
        await this.loadData();
        
        // Charts temporarily disabled for CSP compatibility
        console.log('Charts disabled for compatibility - data still tracked');
    }

    setupEventListeners() {
        // Tab switching
        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });
        
        // Blocking functionality
        document.getElementById('addBlockedSite').addEventListener('click', () => {
            this.addBlockedSite();
        });
        
        document.getElementById('blockDomainInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addBlockedSite();
            }
        });
        
        document.getElementById('clearAllBlocks').addEventListener('click', () => {
            this.clearAllBlocks();
        });
        
        // Time limits functionality
        document.getElementById('setTimeLimit').addEventListener('click', () => {
            this.setTimeLimit();
        });
        
        document.getElementById('limitDomainInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.setTimeLimit();
            }
        });
        
        document.getElementById('limitMinutesInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.setTimeLimit();
            }
        });
        
        document.getElementById('clearAllTimeLimits').addEventListener('click', () => {
            this.clearAllTimeLimits();
        });

        
        
        // Settings
        document.getElementById('loadDemoData').addEventListener('click', () => {
            this.loadDemoData();
        });
        
        document.getElementById('resetAllData').addEventListener('click', () => {
            this.resetAllData();
        });
        
        // Check extension status when settings tab is opened
        document.querySelector('[data-tab="settings"]').addEventListener('click', () => {
            this.checkExtensionStatus();
        });
        
        // Event delegation for dynamically created buttons
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-action]')) {
                const action = e.target.dataset.action;
                const domain = e.target.dataset.domain;
                
                switch (action) {
                    case 'block':
                        this.blockSite(domain);
                        break;
                    case 'unblock':
                        this.unblockSite(domain);
                        break;
                    case 'setLimit':
                        this.setLimitForSite(domain);
                        break;
                    case 'removeLimit':
                        this.removeTimeLimit(domain);
                        break;
                }
            }
        });
    }

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab').forEach(tab => {
            tab.classList.remove('active');
        });
        const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
        if (tabButton) {
            tabButton.classList.add('active');
        }
        
        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        const tabContent = document.getElementById(tabName);
        if (tabContent) {
            tabContent.classList.add('active');
        }
        
        this.currentTab = tabName;
        
        // Load tab-specific data
        this.loadTabData(tabName);
    }

    async loadData() {
        try {
            const response = await this.sendMessage({ type: 'getAnalytics' });
            
            this.analytics = response && response.success ? (response.data || {}) : (response || {});
            this.updateAnalytics();
        } catch (error) {
            console.error('Error loading data:', error);
            this.showNotification('Failed to load data', 'error');
        }
    }

    async loadTabData(tabName) {
        switch (tabName) {
            case 'analytics':
                this.updateAnalytics();
                break;
            case 'blocking':
                this.updateBlockedSites();
                break;
            case 'limits':
                this.updateTimeLimits();
                break;
            case 'settings':
                this.checkExtensionStatus();
                break;
        }
    }

    updateAnalytics() {
        if (!this.analytics) return;
        
        // Update stats
        const totalSeconds = Object.values(this.analytics.dailyUsage || {}).reduce((sum, time) => sum + time, 0);
        const totalMinutes = Math.floor(totalSeconds / 60);
        const totalHours = Math.floor(totalMinutes / 60);
        const remainingMinutes = totalMinutes % 60;
        
        document.getElementById('totalTimeToday').textContent = 
            totalHours > 0 ? `${totalHours}h ${remainingMinutes}m` : `${totalMinutes}m`;
        

        
        document.getElementById('blockedSitesCount').textContent = 
            (this.analytics.blockedSites || []).length.toString();
        
        // Find most used site
        const mostUsed = Object.entries(this.analytics.dailyUsage || {})
            .sort(([,a], [,b]) => b - a)[0];
        

        
        // Update top sites list
        this.updateTopSitesList();
        
        // Charts disabled - data still tracked
    }

    updateTopSitesList() {
        if (!this.analytics || !this.analytics.recentSites) {
            document.getElementById('topSitesList').innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📈</div>
                    <div>No data available</div>
                </div>
            `;
            return;
        }
        
        const recentSites = (this.analytics.recentSites || []).slice(0, 5);
        
        if (recentSites.length === 0) {
            document.getElementById('topSitesList').innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">→</div>
                    <div>Start browsing to see your recently opened sites</div>
                </div>
            `;
            return;
        }
        
        // Update list with recent sites
        document.getElementById('topSitesList').innerHTML = recentSites.map(site => {
            const domain = typeof site === 'string' ? site : site && site.domain ? site.domain : '';
            if (!domain) { return ''; }
            const usage = this.analytics.dailyUsage || {};
            const timeSpent = usage[domain] || 0;
            const minutes = Math.floor(timeSpent / 60);
            const blocked = this.analytics.blockedSites || [];
            const limits = this.analytics.timeLimits || {};
            const isBlocked = blocked.includes(domain);
            const hasLimit = !!limits[domain];
            
            return `
                <div class="site-item">
                    <div class="site-info">
                        <div class="site-domain">
                            ${this.extractDomainName(domain)}
                            ${isBlocked ? ' [BLOCKED]' : ''}
                            ${hasLimit ? ' [LIMITED]' : ''}
                        </div>
                        <div class="site-time">${this.formatTime(minutes)}</div>
                    </div>
                    <div class="site-actions">
                        ${!isBlocked ? `<button class="btn btn-danger" data-action="block" data-domain="${domain}">Block</button>` : `<button class="btn btn-success" data-action="unblock" data-domain="${domain}">Unblock</button>`}
                        ${!hasLimit ? `<button class="btn btn-primary" data-action="setLimit" data-domain="${domain}">Set Limit</button>` : `<button class="btn btn-warning" data-action="removeLimit" data-domain="${domain}">Remove Limit</button>`}
                    </div>
                </div>
            `;
        }).join('');
        
        // Create top sites by time list with progress bars
        this.updateTopSitesByTimeList();
    }

    updateTopSitesByTimeList() {
        if (!this.analytics || !this.analytics.dailyUsage) {
            document.getElementById('topSitesByTimeList').innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📈</div>
                    <div>No data available</div>
                </div>
            `;
            return;
        }
        
        // Get top sites by time spent, excluding extension ID and newtab
        const topSites = Object.entries(this.analytics.dailyUsage)
            .filter(([domain]) => 
                domain !== 'aknmoglgnalglmjlmbkhknnihnijneec' && 
                domain !== 'extensions' && 
                domain !== 'newtab'
            )
            .sort(([,a], [,b]) => b - a)
            .slice(0, 5);
        
        if (topSites.length === 0) {
            document.getElementById('topSitesByTimeList').innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">→</div>
                    <div>Start browsing to see your top sites</div>
                </div>
            `;
            return;
        }
        
        // Update list without progress bars
        document.getElementById('topSitesByTimeList').innerHTML = topSites.map(([domain, time]) => {
            const minutes = Math.floor(time / 60);
            const blocked = this.analytics.blockedSites || [];
            const limits = this.analytics.timeLimits || {};
            const isBlocked = blocked.includes(domain);
            const hasLimit = !!limits[domain];
            
            return `
                <div class="site-item">
                    <div class="site-info">
                        <div class="site-domain">
                            ${this.extractDomainName(domain)}
                            ${isBlocked ? ' [BLOCKED]' : ''}
                            ${hasLimit ? ' [LIMITED]' : ''}
                        </div>
                        <div class="site-time">${this.formatTime(minutes)}</div>
                    </div>
                    <div class="site-actions">
                        ${!isBlocked ? `<button class="btn btn-danger" data-action="block" data-domain="${domain}">Block</button>` : `<button class="btn btn-success" data-action="unblock" data-domain="${domain}">Unblock</button>`}
                        ${!hasLimit ? `<button class="btn btn-primary" data-action="setLimit" data-domain="${domain}">Set Limit</button>` : `<button class="btn btn-warning" data-action="removeLimit" data-domain="${domain}">Remove Limit</button>`}
                    </div>
                </div>
            `;
        }).join('');
    }

    updateBlockedSites() {
        if (!this.analytics || !this.analytics.blockedSites) {
            document.getElementById('blockedSitesList').innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">→</div>
                    <div>No blocked sites</div>
                </div>
            `;
            return;
        }
        
        if (this.analytics.blockedSites.length === 0) {
            document.getElementById('blockedSitesList').innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">→</div>
                    <div>No blocked sites</div>
                </div>
            `;
            return;
        }
        
        document.getElementById('blockedSitesList').innerHTML = this.analytics.blockedSites.map(domain => `
            <div class="blocked-site">
                <div class="blocked-domain">${this.extractDomainName(domain)}</div>
                <button class="btn btn-success" data-action="unblock" data-domain="${domain}">Unblock</button>
            </div>
        `).join('');
    }

    updateTimeLimits() {
        if (!this.analytics || !this.analytics.timeLimits) {
            document.getElementById('timeLimitsList').innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">→</div>
                    <div>No time limits set</div>
                </div>
            `;
            return;
        }
        
        const limits = Object.entries(this.analytics.timeLimits);
        
        if (limits.length === 0) {
            document.getElementById('timeLimitsList').innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">→</div>
                    <div>No time limits set</div>
                </div>
            `;
            return;
        }
        
        document.getElementById('timeLimitsList').innerHTML = limits.map(([domain, limit]) => {
            const currentUsage = this.analytics.dailyUsage[domain] || 0;
            const currentMinutes = Math.floor(currentUsage / 60);
            const progress = Math.min((currentMinutes / limit) * 100, 100);
            
            return `
                <div class="site-item">
                    <div class="site-info">
                        <div class="site-domain">${this.extractDomainName(domain)}</div>
                        <div class="site-time">${currentMinutes}m / ${limit}m (${Math.round(progress)}%)</div>
                    </div>
                    <div class="site-actions">
                        <button class="btn btn-danger" data-action="removeLimit" data-domain="${domain}">Remove</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Chart methods removed for CSP compatibility

    async addBlockedSite() {
        const domain = document.getElementById('blockDomainInput').value.trim();
        if (!domain) {
            this.showNotification('Please enter a domain', 'error');
            return;
        }
        
        try {
            await this.sendMessage({ type: 'blockSite', domain });
            document.getElementById('blockDomainInput').value = '';
            await this.loadData();
            this.updateBlockedSites();
            this.showNotification(`Blocked ${domain}`, 'success');
        } catch (error) {
            console.error('Error blocking site:', error);
            this.showNotification('Failed to block site', 'error');
        }
    }



    async blockSite(domain) {
        try {
            await this.sendMessage({ type: 'blockSite', domain });
            await this.loadData();
            this.updateBlockedSites();
            this.showNotification(`Blocked ${domain}`, 'success');
        } catch (error) {
            console.error('Error blocking site:', error);
            this.showNotification('Failed to block site', 'error');
        }
    }

    async unblockSite(domain) {
        try {
            await this.sendMessage({ type: 'unblockSite', domain });
            await this.loadData();
            this.updateBlockedSites();
            this.showNotification(`Unblocked ${domain}`, 'success');
        } catch (error) {
            console.error('Error unblocking site:', error);
            this.showNotification('Failed to unblock site', 'error');
        }
    }

    async blockSite(domain) {
        try {
            await this.sendMessage({ type: 'blockSite', domain });
            await this.loadData();
            this.updateBlockedSites();
            this.updateTopSitesList();
            this.showNotification(`Blocked ${domain}`, 'success');
        } catch (error) {
            console.error('Error blocking site:', error);
            this.showNotification('Failed to block site', 'error');
        }
    }

    async setTimeLimit() {
        const domain = document.getElementById('limitDomainInput').value.trim();
        const limit = parseInt(document.getElementById('limitMinutesInput').value);
        
        if (!domain || !limit || limit < 1) {
            this.showNotification('Please enter a valid domain and time limit', 'error');
            return;
        }
        
        try {
            await this.sendMessage({ type: 'setTimeLimit', domain, minutes: limit });
            document.getElementById('limitDomainInput').value = '';
            document.getElementById('limitMinutesInput').value = '';
            await this.loadData();
            this.updateTimeLimits();
            this.showNotification(`Set ${limit} minute limit for ${domain}`, 'success');
        } catch (error) {
            console.error('Error setting time limit:', error);
            this.showNotification('Failed to set time limit', 'error');
        }
    }

    async setLimitForSite(domain) {
        const limit = prompt(`Enter daily time limit in minutes for ${domain}:`, '30');
        if (!limit || isNaN(limit) || limit < 1) {
            return;
        }
        
        try {
            await this.sendMessage({ type: 'setTimeLimit', domain, minutes: parseInt(limit) });
            await this.loadData();
            this.updateTimeLimits();
            this.updateTopSitesList();
            this.showNotification(`Set ${limit} minute limit for ${domain}`, 'success');
        } catch (error) {
            console.error('Error setting time limit:', error);
            this.showNotification('Failed to set time limit', 'error');
        }
    }

    async removeTimeLimit(domain) {
        try {
            await this.sendMessage({ type: 'removeTimeLimit', domain });
            await this.loadData();
            this.updateTimeLimits();
            this.showNotification(`Removed time limit for ${domain}`, 'success');
        } catch (error) {
            console.error('Error removing time limit:', error);
            this.showNotification('Failed to remove time limit', 'error');
        }
    }

    async loadDemoData() {
        try {
            await this.sendMessage({ type: 'loadDemoData' });
            await this.loadData();
            this.updateAnalytics();
            this.updateBlockedSites();
            this.updateTimeLimits();
            this.showNotification('Demo data loaded successfully!', 'success');
        } catch (error) {
            console.error('Error loading demo data:', error);
            this.showNotification('Failed to load demo data', 'error');
        }
    }

    async clearAllBlocks() {
        if (!confirm('Are you sure you want to clear all blocked sites? This will unblock all currently blocked websites.')) {
            return;
        }
        
        try {
            await this.sendMessage({ type: 'clearAllBlocks' });
            await this.loadData();
            this.updateBlockedSites();
            this.showNotification('All blocks have been cleared', 'success');
        } catch (error) {
            console.error('Error clearing blocks:', error);
            this.showNotification('Failed to clear blocks', 'error');
        }
    }

    async clearAllTimeLimits() {
        if (!confirm('Are you sure you want to clear all time limits? This will remove all daily time restrictions.')) {
            return;
        }
        
        try {
            await this.sendMessage({ type: 'clearAllTimeLimits' });
            await this.loadData();
            this.updateTimeLimits();
            this.showNotification('All time limits have been cleared', 'success');
        } catch (error) {
            console.error('Error clearing time limits:', error);
            this.showNotification('Failed to clear time limits', 'error');
        }
    }

    async resetAllData() {
        if (!confirm('Are you sure you want to reset ALL data? This will permanently delete all tracking data, blocked sites, and time limits. This action cannot be undone.')) {
            return;
        }
        
        try {
            await this.sendMessage({ type: 'resetAllData' });
            await this.loadData();
            this.updateAnalytics();
            this.updateBlockedSites();
            this.updateTimeLimits();
            this.showNotification('All data has been reset', 'success');
        } catch (error) {
            console.error('Error resetting data:', error);
            this.showNotification('Failed to reset data', 'error');
        }
    }

    async checkExtensionStatus() {
        try {
            // Check service worker
            const serviceWorkerStatus = document.getElementById('serviceWorkerStatus');
            if (chrome.runtime && chrome.runtime.getManifest) {
                serviceWorkerStatus.textContent = '✅ Active';
                serviceWorkerStatus.style.color = '#4CAF50';
            } else {
                serviceWorkerStatus.textContent = '❌ Error';
                serviceWorkerStatus.style.color = '#f44336';
            }
            
            // Check storage
            const storageStatus = document.getElementById('storageStatus');
            try {
                await chrome.storage.local.get(['blockedSites', 'timeLimits', 'dailyUsage']);
                storageStatus.textContent = '✅ Available';
                storageStatus.style.color = '#4CAF50';
            } catch (error) {
                storageStatus.textContent = '❌ Error';
                storageStatus.style.color = '#f44336';
            }
            
            // Check permissions
            const permissionsStatus = document.getElementById('permissionsStatus');
            if (chrome.tabs && chrome.storage && chrome.declarativeNetRequest) {
                permissionsStatus.textContent = '✅ Granted';
                permissionsStatus.style.color = '#4CAF50';
            } else {
                permissionsStatus.textContent = '❌ Missing';
                permissionsStatus.style.color = '#f44336';
            }
            
        } catch (error) {
            console.error('Error checking extension status:', error);
        }
    }

    async sendMessage(message) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(message, (response) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve(response);
                }
            });
        });
    }

    extractDomainName(domain) {
        return domain.replace('www.', '').split('/')[0];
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

    showNotification(message, type = 'info') {
        // Remove existing notifications
        document.querySelectorAll('.notification').forEach(n => n.remove());
        
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // Remove after 3 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 3000);
    }

    
}

// Initialize options page when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.optionsManager = new OptionsManager();
});
