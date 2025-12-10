const fetch = require('node-fetch');
const config = require('../config/settings');

/**
 * Polymarket API Fetcher
 * Polymarket is a decentralized prediction market on Polygon
 * API Documentation: https://docs.polymarket.com/
 */
class PolymarketFetcher {
    constructor() {
        this.cache = new Map();
        this.lastFetch = new Map();
        // Polymarket uses CLOB API (no auth required for reading)
        this.baseUrl = 'https://clob.polymarket.com';
        this.gammaUrl = 'https://gamma-api.polymarket.com';
    }

    /**
     * Fetch active markets from Polymarket
     */
    async fetchMarkets() {
        const cacheKey = 'markets';
        const now = Date.now();

        // Check cache (30 second TTL for more frequent updates)
        if (this.lastFetch.has(cacheKey) &&
            (now - this.lastFetch.get(cacheKey)) < 30000) {
            return this.cache.get(cacheKey) || [];
        }

        try {
            console.log('🔄 Fetching markets from Polymarket...');

            // Fetch from Gamma API (public endpoint)
            const response = await fetch(`${this.gammaUrl}/markets?closed=false&limit=100`);

            if (!response.ok) {
                throw new Error(`Polymarket API error: ${response.status}`);
            }

            const markets = await response.json();

            // Transform to standard format
            const formattedMarkets = markets.map(market => {
                // Polymarket prices are in decimals (0-1), convert to percentages
                let yesPrice = null;
                let noPrice = null;

                try {
                    if (market.outcomePrices) {
                        const prices = JSON.parse(market.outcomePrices);
                        yesPrice = parseFloat(prices[0]);
                        noPrice = parseFloat(prices[1]);
                    }
                } catch (e) {
                    // Fallback if already an array or parsing fails
                    if (Array.isArray(market.outcomePrices)) {
                        yesPrice = parseFloat(market.outcomePrices[0]);
                        noPrice = parseFloat(market.outcomePrices[1]);
                    }
                }

                return {
                    id: market.id || market.conditionId,
                    event: market.groupItemTitle || market.question,
                    question: market.question,
                    category: market.category || 'General',
                    yes_price: yesPrice ? yesPrice * 100 : null,
                    no_price: noPrice ? noPrice * 100 : null,
                    yes_bid: yesPrice ? yesPrice * 100 : null, // Simplified
                    yes_ask: yesPrice ? yesPrice * 100 : null,
                    no_bid: noPrice ? noPrice * 100 : null,
                    no_ask: noPrice ? noPrice * 100 : null,
                    volume: market.volume ? parseFloat(market.volume) : 0,
                    liquidity: market.liquidity ? parseFloat(market.liquidity) : 0,
                    close_time: market.endDate || market.closingDate,
                    active: market.active !== false,
                    source: 'polymarket'
                };
            }).filter(m => m.active && m.yes_price !== null);

            this.cache.set(cacheKey, formattedMarkets);
            this.lastFetch.set(cacheKey, now);

            console.log(`✅ Fetched ${formattedMarkets.length} markets from Polymarket`);
            return formattedMarkets;

        } catch (error) {
            console.error('❌ Polymarket fetch error:', error.message);
            return this.cache.get(cacheKey) || [];
        }
    }

    /**
     * Fetch specific market details with order book
     */
    async fetchMarketDetails(conditionId) {
        try {
            const url = `${this.clobUrl}/markets/${conditionId}`;
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`Failed to fetch market ${conditionId}: ${response.status}`);
            }

            const data = await response.json();
            return data;

        } catch (error) {
            console.error(`Error fetching market ${conditionId}:`, error.message);
            return null;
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
            source: 'polymarket'
        };
    }
}

module.exports = new PolymarketFetcher();
