const fetch = require('node-fetch');
const config = require('../config/settings');

/**
 * Kalshi API Fetcher
 * Kalshi is a CFTC-regulated prediction market exchange
 * API Documentation: https://trading-api.readme.io/reference/getting-started
 */
class KalshiFetcher {
    constructor() {
        this.cache = new Map();
        this.lastFetch = new Map();
        this.baseUrl = 'https://trading-api.kalshi.com/trade-api/v2';
        this.token = null;
    }

    /**
     * Authenticate with Kalshi API
     */
    async authenticate() {
        if (!config.kalshiEmail || !config.kalshiPassword) {
            console.warn('⚠️ Kalshi credentials not configured');
            return false;
        }

        try {
            const response = await fetch(`${this.baseUrl}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: config.kalshiEmail,
                    password: config.kalshiPassword
                })
            });

            if (!response.ok) {
                throw new Error(`Kalshi auth failed: ${response.status}`);
            }

            const data = await response.json();
            this.token = data.token;
            console.log('✅ Authenticated with Kalshi');
            return true;

        } catch (error) {
            console.error('❌ Kalshi authentication error:', error.message);
            return false;
        }
    }

    /**
     * Fetch active markets from Kalshi
     */
    async fetchMarkets() {
        const cacheKey = 'markets';
        const now = Date.now();

        // Check cache (60 second TTL)
        if (this.lastFetch.has(cacheKey) &&
            (now - this.lastFetch.get(cacheKey)) < 60000) {
            return this.cache.get(cacheKey) || [];
        }

        // Ensure authenticated
        if (!this.token && !(await this.authenticate())) {
            return [];
        }

        try {
            console.log('🔄 Fetching markets from Kalshi...');

            const response = await fetch(`${this.baseUrl}/events?status=open&limit=100`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (response.status === 401) {
                // Re-authenticate if token expired
                this.token = null;
                if (await this.authenticate()) {
                    return this.fetchMarkets(); // Retry
                }
                return [];
            }

            if (!response.ok) {
                throw new Error(`Kalshi API error: ${response.status}`);
            }

            const data = await response.json();
            const events = data.events || [];

            // Transform to standard format
            const markets = [];
            for (const event of events) {
                if (event.markets && event.markets.length > 0) {
                    for (const market of event.markets) {
                        markets.push({
                            id: market.ticker,
                            event: event.title,
                            question: market.subtitle || event.title,
                            category: event.category,
                            yes_price: market.yes_bid || market.yes_ask,
                            no_price: market.no_bid || market.no_ask,
                            yes_bid: market.yes_bid,
                            yes_ask: market.yes_ask,
                            no_bid: market.no_bid,
                            no_ask: market.no_ask,
                            volume: market.volume,
                            liquidity: market.open_interest,
                            close_time: market.close_time,
                            source: 'kalshi'
                        });
                    }
                }
            }

            this.cache.set(cacheKey, markets);
            this.lastFetch.set(cacheKey, now);

            console.log(`✅ Fetched ${markets.length} markets from Kalshi`);
            return markets;

        } catch (error) {
            console.error('❌ Kalshi fetch error:', error.message);
            return this.cache.get(cacheKey) || [];
        }
    }

    /**
     * Get formatted data for frontend
     */
    async getData() {
        const markets = await this.fetchMarkets();
        return {
            timestamp: Date.now(),
            markets: markets,
            source: 'kalshi'
        };
    }
}

module.exports = new KalshiFetcher();
