const fetch = require('node-fetch');
const config = require('../config/settings');
const realtimeFetcher = require('./realtime-fetcher');
const { coinMarketCap, coinCap } = require('./additional-fetchers');

class CryptoFetcher {
    constructor() {
        this.cache = new Map();
        this.lastFetch = null;

        // Start real-time WebSocket feeds (Binance, Coinbase, CoinCap)
        realtimeFetcher.startRealtimeFeeds();

        this.lastError = null;
    }

    /**
     * Fetch crypto prices from CoinGecko API
     * Uses free tier - no API key needed for basic usage
     */
    async fetchPrices() {
        const now = Date.now();

        // Check cache
        if (this.lastFetch && (now - this.lastFetch) < config.cryptoCacheDuration) {
            console.log('📦 Using cached crypto prices');
            return this.cache.get('prices');
        }

        try {
            console.log('🔄 Fetching fresh crypto prices from CoinGecko...');

            // Fetch prices for all configured cryptocurrencies
            const ids = config.cryptoCurrencies.join(',');
            const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`CoinGecko API error: ${response.status}`);
            }

            const data = await response.json();

            // Fetch exchange-specific prices (tickers)
            const pricesByExchange = await this.fetchExchangePrices();

            // Cache the results
            const result = {
                timestamp: now,
                globalPrices: data,
                exchangePrices: pricesByExchange
            };

            this.cache.set('prices', result);
            this.lastFetch = now;

            console.log(`✅ Fetched prices for ${Object.keys(data).length} cryptocurrencies`);
            this.lastError = null;
            return result;

        } catch (error) {
            console.error('❌ Error fetching crypto prices:', error.message);
            this.lastError = error.message;

            // Return cached data if available
            if (this.cache.has('prices')) {
                console.log('📦 Returning stale cached data');
                return this.cache.get('prices');
            }

            return { timestamp: now, globalPrices: {}, exchangePrices: {} };
        }
    }

    /**
     * Fetch prices from specific exchanges
     */
    async fetchExchangePrices() {
        try {
            const exchangePrices = {};

            // Use CoinGecko's ticker endpoint to get exchange-specific prices
            // We'll focus on Bitcoin and Ethereum for exchange arbitrage
            const coins = ['bitcoin', 'ethereum'];

            for (const coin of coins) {
                const url = `https://api.coingecko.com/api/v3/coins/${coin}/tickers?include_exchange_logo=false`;
                const response = await fetch(url);

                if (!response.ok) continue;

                const data = await response.json();

                if (!exchangePrices[coin]) {
                    exchangePrices[coin] = {};
                }

                // Parse tickers and organize by exchange
                if (data.tickers) {
                    for (const ticker of data.tickers) {
                        const exchangeName = ticker.market?.identifier?.toLowerCase();

                        // Only include exchanges we're monitoring
                        if (config.cryptoExchanges.includes(exchangeName)) {
                            if (!exchangePrices[coin][exchangeName]) {
                                exchangePrices[coin][exchangeName] = [];
                            }

                            // Focus on USD pairs
                            if (ticker.target === 'USD' || ticker.target === 'USDT' || ticker.target === 'USDC') {
                                exchangePrices[coin][exchangeName].push({
                                    pair: `${ticker.base}/${ticker.target}`,
                                    price: ticker.last,
                                    volume: ticker.converted_volume?.usd || 0,
                                    timestamp: ticker.timestamp
                                });
                            }
                        }
                    }
                }
            }

            return exchangePrices;

        } catch (error) {
            console.error('⚠️ Error fetching exchange-specific prices:', error.message);
            return {};
        }
    }

    /**
     * Get formatted crypto data for frontend
     * Combines CoinGecko, Real-time WebSocket (Binance, Coinbase, CoinCap), and additional APIs
     */
    async getData() {
        const prices = await this.fetchPrices();

        // Get real-time prices from WebSocket feeds
        const realtimePrices = realtimeFetcher.getRealtimePrices();

        // Merge real-time exchange-specific data with CoinGecko data
        const mergedExchanges = { ...prices.exchangePrices };

        for (const [symbol, exchanges] of Object.entries(realtimePrices)) {
            if (!mergedExchanges[symbol]) {
                mergedExchanges[symbol] = {};
            }

            // Add real-time exchange data
            for (const [exchange, data] of Object.entries(exchanges)) {
                mergedExchanges[symbol][exchange] = [{
                    pair: `${symbol.toUpperCase()}/USD`,
                    price: data.price,
                    volume: data.volume || 0,
                    timestamp: data.timestamp,
                    realtime: true
                }];
            }
        }

        // Optionally fetch from CoinCap REST as additional source (100% free)
        try {
            const coinCapPrices = await coinCap.fetchPrices();
            for (const [symbol, data] of Object.entries(coinCapPrices)) {
                if (!mergedExchanges[symbol]) {
                    mergedExchanges[symbol] = {};
                }
                mergedExchanges[symbol].coincap_rest = [{
                    pair: `${symbol.toUpperCase()}/USD`,
                    price: data.price,
                    volume: data.volume_24h,
                    timestamp: Date.now()
                }];
            }
        } catch (error) {
            console.error('⚠️ CoinCap REST fetch error:', error.message);
        }

        return {
            timestamp: prices.timestamp,
            coins: prices.globalPrices,
            exchanges: mergedExchanges,
            sources: {
                coingecko: true,
                binance_ws: realtimePrices.btc?.binance ? true : false,
                coinbase_ws: realtimePrices.btc?.coinbase ? true : false,
                coincap_ws: realtimePrices.btc?.coincap ? true : false,
                coincap_rest: true
            }
        };
    }
}

module.exports = new CryptoFetcher();
