# Privacy Policy

Last updated: 2025-09-03

TabOut collects a minimal set of data to provide time tracking and optional site blocking/limits. All data stays on your device and is not transmitted to any server.

## Data We Collect

- Web history (aggregated): total time spent per domain and a short list of recently opened domains.
- User activity (limited): whether a tab is active/focused to measure time accurately.

We do not collect personal communications, page content, location, financial, health, authentication, or other personally identifiable information.

## How We Use Data

- Display daily usage analytics in the dashboard.
- Enforce optional per-site time limits and blocks you configure.

## Storage and Retention

- Data is stored locally using `chrome.storage.local`.
- No data is sent to external servers or third parties.
- Daily usage totals reset automatically every day. You can clear all data at any time from the Settings tab.

## Sharing and Selling

- We do not share, sell, or transfer data to third parties.

## Permissions Rationale

- `tabs`: detect active tab and tab changes to measure time.
- `storage`: save usage totals, blocked sites, and time limits locally.
- `declarativeNetRequest`: apply local blocking rules when limits are reached or sites are blocked.
- `alarms`: perform daily resets and housekeeping.
- `notifications`: optionally notify when limits are near or reached.

## User Controls

- Load demo data, clear all data, manage blocks and time limits directly from the Options page.

## Contact

For privacy questions or requests, please open an issue on the project’s GitHub repository.


