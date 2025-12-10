
const fetch = require('node-fetch');

/**
 * DexScreener Fetcher
 * Fetches real-time prices from Decentralized Exchanges (DEXs)
 * Free API: https://docs.dexscreener.com/api/reference
 */
class DexScreenerFetcher {
    constructor() {
        this.baseUrl = 'https://api.dexscreener.com/latest/dex';
        this.cache = new Map();
        this.lastFetch = 0;
    }

    /**
     * Fetch top pairs for a specific token address or symbol search
     * We'll search for major tokens to find opportunities
     */
    async fetchTokenPairs(query) {
        try {
            const response = await fetch(`${this.baseUrl}/search?q=${query}`);
            if (!response.ok) throw new Error(`DexScreener error: ${response.status}`);

            const data = await response.json();
            return data.pairs || [];
        } catch (error) {
            console.error(`❌ DexScreener fetch error for ${query}:`, error.message);
            return [];
        }
    }

    /**
     * Scan for arbitrage in top tokens
     */
    async scanArbitrage() {
        const now = Date.now();
        if (now - this.lastFetch < 30000) { // 30s rate limit/cache
            return this.cache.get('last_scan') || [];
        }

        console.log('🔄 Scanning DEXs via DexScreener...');

        // Tokens to scan (Symbol or Address)
        const tokens = ['WETH', 'SOL', 'WBTC', 'USDC', 'USDT', 'BONK', 'PEPE'];
        const opportunities = [];

        for (const token of tokens) {
            const pairs = await this.fetchTokenPairs(token);

            // Group pairs by chain to find intra-chain arbitrage (e.g. Uniswap vs Sushi on Ethereum)
            // Or cross-chain if possible (but that requires bridging)
            // For simplicity, we look for same-chain arbitrage or significant differences

            const chainGroups = {};

            for (const pair of pairs) {
                if (!chainGroups[pair.chainId]) {
                    chainGroups[pair.chainId] = [];
                }
                chainGroups[pair.chainId].push(pair);
            }

            // Analyze each chain
            for (const [chain, chainPairs] of Object.entries(chainGroups)) {
                if (chainPairs.length < 2) continue;

                // Find min and max price on this chain
                chainPairs.sort((a, b) => parseFloat(a.priceUsd) - parseFloat(b.priceUsd));

                const lowest = chainPairs[0];
                const highest = chainPairs[chainPairs.length - 1];

                const lowPrice = parseFloat(lowest.priceUsd);
                const highPrice = parseFloat(highest.priceUsd);

                if (!lowPrice || !highPrice) continue;

                const profit = ((highPrice - lowPrice) / lowPrice) * 100;

                // Min 0.5% profit, Max 50% (filte out glitches/low liquidity scams)
                if (profit > 0.5 && profit < 50 && lowest.liquidity?.usd > 10000 && highest.liquidity?.usd > 10000) {
                    opportunities.push({
                        type: 'crypto_dex',
                        coin: token,
                        chain: chain,
                        buyExchange: `${lowest.dexId} (${chain})`,
                        sellExchange: `${highest.dexId} (${chain})`,
                        buyPrice: lowPrice,
                        sellPrice: highPrice,
                        profit: profit.toFixed(2),
                        volume: Math.min(lowest.volume.h24, highest.volume.h24),
                        url: lowest.url,
                        timestamp: Date.now()
                    });
                }
            }

            await new Promise(r => setTimeout(r, 200)); // nice rate limiting
        }

        this.cache.set('last_scan', opportunities);
        this.lastFetch = now;

        console.log(`✅ Found ${opportunities.length} DEX arbitrage opportunities`);
        return opportunities;
    }
}

module.exports = new DexScreenerFetcher();
