const fetch = require('node-fetch');

/**
 * CoinMarketCap API Fetcher
 * Free tier: Basic plan with monthly call limits
 */
class CoinMarketCapFetcher {
    constructor() {
        this.cache = null;
        this.lastFetch = 0;
        this.baseUrl = 'https://pro-api.coinmarketcap.com/v1';
    }

    /**
     * Fetch latest cryptocurrency listings
     */
    async fetchPrices(apiKey) {
        const now = Date.now();

        // Cache for 60 seconds
        if (this.cache && (now - this.lastFetch) < 60000) {
            return this.cache;
        }

        if (!apiKey) {
            console.warn('⚠️ No CoinMarketCap API key provided');
            return {};
        }

        try {
            const url = `${this.baseUrl}/cryptocurrency/quotes/latest?symbol=BTC,ETH,BNB,ADA,DOGE,SOL,DOT,LTC,LINK`;

            const response = await fetch(url, {
                headers: {
                    'X-CMC_PRO_API_KEY': apiKey,
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`CoinMarketCap API error: ${response.status}`);
            }

            const data = await response.json();
            const prices = {};

            if (data.data) {
                for (const [symbol, info] of Object.entries(data.data)) {
                    prices[symbol.toLowerCase()] = {
                        price: info.quote?.USD?.price,
                        volume_24h: info.quote?.USD?.volume_24h,
                        market_cap: info.quote?.USD?.market_cap,
                        percent_change_24h: info.quote?.USD?.percent_change_24h
                    };
                }
            }

            this.cache = prices;
            this.lastFetch = now;

            console.log(`✅ Fetched ${Object.keys(prices).length} coins from CoinMarketCap`);
            return prices;

        } catch (error) {
            console.error('❌ CoinMarketCap fetch error:', error.message);
            return this.cache || {};
        }
    }
}

/**
 * CoinCap API Fetcher (100% Free REST endpoint)
 */
class CoinCapFetcher {
    constructor() {
        this.baseUrl = 'https://api.coincap.io/v2';
    }

    /**
     * Fetch assets from CoinCap (100% free)
     */
    async fetchPrices() {
        try {
            const ids = 'bitcoin,ethereum,binance-coin,cardano,dogecoin,solana,polkadot,litecoin,chainlink';
            const url = `${this.baseUrl}/assets?ids=${ids}`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`CoinCap API error: ${response.status}`);
            }

            const data = await response.json();
            const prices = {};

            if (data.data) {
                for (const asset of data.data) {
                    const symbol = this.normalizeSymbol(asset.id);
                    prices[symbol] = {
                        price: parseFloat(asset.priceUsd),
                        volume_24h: parseFloat(asset.volumeUsd24Hr),
                        market_cap: parseFloat(asset.marketCapUsd),
                        percent_change_24h: parseFloat(asset.changePercent24Hr)
                    };
                }
            }

            console.log(`✅ Fetched ${Object.keys(prices).length} coins from CoinCap`);
            return prices;

        } catch (error) {
            console.error('❌ CoinCap fetch error:', error.message);
            return {};
        }
    }

    normalizeSymbol(id) {
        const mapping = {
            'bitcoin': 'btc',
            'ethereum': 'eth',
            'binance-coin': 'bnb',
            'cardano': 'ada',
            'dogecoin': 'doge',
            'solana': 'sol',
            'polkadot': 'dot',
            'litecoin': 'ltc',
            'chainlink': 'link'
        };
        return mapping[id] || id;
    }
}

module.exports = {
    coinMarketCap: new CoinMarketCapFetcher(),
    coinCap: new CoinCapFetcher()
};
