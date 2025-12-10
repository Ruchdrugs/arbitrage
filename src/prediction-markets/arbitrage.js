const kalshiFetcher = require('./kalshi-fetcher');
const polymarketFetcher = require('./polymarket-fetcher');

/**
 * Prediction Market Arbitrage Engine
 * Detects arbitrage opportunities across Kalshi, Polymarket, and traditional sports books
 */
class PredictionMarketArbitrage {

    /**
     * Detect arbitrage between Kalshi and Polymarket on similar events
     */
    async detectCrossPlatformArbitrage(kalshiMarkets, polymarketMarkets) {
        const opportunities = [];

        // Simple matching based on similar questions (can be improved with ML/NLP)
        for (const kalshi of kalshiMarkets) {
            for (const poly of polymarketMarkets) {
                // Check if questions are similar (basic string matching)
                if (this.questionsAreSimilar(kalshi.question, poly.question)) {

                    // Calculate arbitrage opportunity
                    const arb = this.calculatePredictionArbitrage(kalshi, poly);

                    if (arb && arb.profit > 0.5) { // Min 0.5% profit
                        opportunities.push(arb);
                    }
                }
            }
        }

        return opportunities;
    }

    /**
     * Check if two questions are similar (basic implementation)
     */
    questionsAreSimilar(q1, q2) {
        if (!q1 || !q2) return false;

        const normalize = (str) => str.toLowerCase().replace(/[^a-z0-9\s]/g, '');
        const words1 = new Set(normalize(q1).split(/\s+/));
        const words2 = new Set(normalize(q2).split(/\s+/));

        // Calculate Jaccard similarity
        const intersection = new Set([...words1].filter(x => words2.has(x)));
        const union = new Set([...words1, ...words2]);

        const similarity = intersection.size / union.size;
        return similarity > 0.5; // 50% word overlap
    }

    /**
     * Calculate prediction market arbitrage
     */
    calculatePredictionArbitrage(market1, market2) {
        // For prediction markets, we can arbitrage by betting YES on one platform
        // and NO on another if the combined cost < 100 cents

        const yesCost1 = market1.yes_ask || market1.yes_price;
        const noCost2 = market2.no_ask || market2.no_price;

        const yesCost2 = market2.yes_ask || market2.yes_price;
        const noCost1 = market1.no_ask || market1.no_price;

        if (!yesCost1 || !noCost2 || !yesCost2 || !noCost1) {
            return null;
        }

        // Strategy 1: Buy YES on market1, NO on market2
        const totalCost1 = yesCost1 + noCost2;
        const profit1 = totalCost1 < 100 ? ((100 - totalCost1) / totalCost1) * 100 : 0;

        // Strategy 2: Buy YES on market2, NO on market1
        const totalCost2 = yesCost2 + noCost1;
        const profit2 = totalCost2 < 100 ? ((100 - totalCost2) / totalCost2) * 100 : 0;

        const bestStrategy = profit1 > profit2 ? {
            profit: profit1,
            buyYesOn: market1.source,
            buyNoOn: market2.source,
            yesCost: yesCost1,
            noCost: noCost2,
            totalCost: totalCost1
        } : {
            profit: profit2,
            buyYesOn: market2.source,
            buyNoOn: market1.source,
            yesCost: yesCost2,
            noCost: noCost1,
            totalCost: totalCost2
        };

        if (bestStrategy.profit > 0) {
            return {
                type: 'prediction_market',
                question: market1.question,
                market1: {
                    source: market1.source,
                    id: market1.id,
                    yes_price: market1.yes_price,
                    no_price: market1.no_price
                },
                market2: {
                    source: market2.source,
                    id: market2.id,
                    yes_price: market2.yes_price,
                    no_price: market2.no_price
                },
                strategy: bestStrategy,
                profit: bestStrategy.profit.toFixed(2),
                timestamp: Date.now()
            };
        }

        return null;
    }

    /**
     * Detect single-market arbitrage (mispricing within one platform)
     */
    detectSingleMarketArbitrage(markets) {
        const opportunities = [];

        for (const market of markets) {
            const yesPrice = market.yes_bid || market.yes_price;
            const noPrice = market.no_bid || market.no_price;

            if (yesPrice && noPrice) {
                const totalPrice = yesPrice + noPrice;

                // In efficient markets, YES + NO should equal 100
                // If it's significantly different, there may be an opportunity
                if (totalPrice < 98) {
                    const profit = ((100 - totalPrice) / totalPrice) * 100;

                    opportunities.push({
                        type: 'prediction_market_single',
                        source: market.source,
                        question: market.question,
                        yes_price: yesPrice,
                        no_price: noPrice,
                        total_price: totalPrice,
                        profit: profit.toFixed(2),
                        strategy: 'Buy both YES and NO',
                        timestamp: Date.now()
                    });
                }
            }
        }

        return opportunities;
    }

    /**
     * Find all prediction market arbitrage opportunities
     */
    async findAllOpportunities() {
        try {
            // Fetch markets from both platforms
            const [kalshiData, polymarketData] = await Promise.all([
                kalshiFetcher.getData(),
                polymarketFetcher.getData()
            ]);

            const kalshiMarkets = kalshiData.markets || [];
            const polymarketMarkets = polymarketData.markets || [];

            // Detect cross-platform arbitrage
            const crossPlatform = await this.detectCrossPlatformArbitrage(kalshiMarkets, polymarketMarkets);

            // Detect single-market arbitrage
            const kalshiSingle = this.detectSingleMarketArbitrage(kalshiMarkets);
            const polySingle = this.detectSingleMarketArbitrage(polymarketMarkets);

            const allOpportunities = [
                ...crossPlatform,
                ...kalshiSingle,
                ...polySingle
            ];

            return {
                opportunities: allOpportunities.sort((a, b) => parseFloat(b.profit) - parseFloat(a.profit)),
                totalOpportunities: allOpportunities.length,
                sources: {
                    kalshi: kalshiMarkets.length,
                    polymarket: polymarketMarkets.length
                }
            };

        } catch (error) {
            console.error('❌ Error finding prediction market opportunities:', error.message);
            return {
                opportunities: [],
                totalOpportunities: 0,
                sources: {}
            };
        }
    }
}

module.exports = new PredictionMarketArbitrage();
