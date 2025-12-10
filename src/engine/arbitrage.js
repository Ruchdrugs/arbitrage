const config = require('../config/settings');

class ArbitrageEngine {

    /**
     * Detect crypto arbitrage opportunities
     */
    detectCryptoArbitrage(cryptoData, minProfit = -100) {
        const opportunities = [];

        if (!cryptoData || !cryptoData.exchanges) {
            return opportunities;
        }

        // Check each cryptocurrency
        for (const [coin, exchanges] of Object.entries(cryptoData.exchanges)) {
            const exchangeNames = Object.keys(exchanges);

            // Need at least 2 exchanges to compare
            if (exchangeNames.length < 2) continue;

            // Compare all exchange pairs
            for (let i = 0; i < exchangeNames.length; i++) {
                for (let j = i + 1; j < exchangeNames.length; j++) {
                    const exchange1 = exchangeNames[i];
                    const exchange2 = exchangeNames[j];

                    const prices1 = exchanges[exchange1];
                    const prices2 = exchanges[exchange2];

                    if (!prices1 || !prices2 || prices1.length === 0 || prices2.length === 0) continue;

                    // Get the most liquid pair (highest volume)
                    const price1Data = prices1.reduce((max, p) => p.volume > max.volume ? p : max, prices1[0]);
                    const price2Data = prices2.reduce((max, p) => p.volume > max.volume ? p : max, prices2[0]);

                    const price1 = price1Data.price;
                    const price2 = price2Data.price;

                    if (!price1 || !price2) continue;

                    // Calculate profit percentage
                    const buyExchange = price1 < price2 ? exchange1 : exchange2;
                    const sellExchange = price1 < price2 ? exchange2 : exchange1;
                    const buyPrice = Math.min(price1, price2);
                    const sellPrice = Math.max(price1, price2);

                    // Assume 0.1% trading fee on each side (typical for crypto exchanges)
                    const buyFee = 0.001;
                    const sellFee = 0.001;

                    const profitPercentage = ((sellPrice * (1 - sellFee) - buyPrice * (1 + buyFee)) / (buyPrice * (1 + buyFee))) * 100;

                    // Only include if profit exceeds threshold
                    if (profitPercentage >= minProfit) {
                        opportunities.push({
                            type: 'crypto',
                            coin: coin,
                            buyExchange: buyExchange,
                            sellExchange: sellExchange,
                            buyPrice: buyPrice,
                            sellPrice: sellPrice,
                            profit: profitPercentage.toFixed(2),
                            volume: Math.min(price1Data.volume, price2Data.volume),
                            timestamp: Date.now()
                        });
                    }
                }
            }
        }

        // Sort by profit percentage (highest first)
        return opportunities.sort((a, b) => parseFloat(b.profit) - parseFloat(a.profit));
    }

    /**
     * Detect sports betting arbitrage opportunities (2-way and 3-way)
     */
    detectSportsArbitrage(sportsData, minProfit = -100) {
        const opportunities = [];

        if (!sportsData || !sportsData.odds) {
            return opportunities;
        }

        // Process each sport
        for (const [sport, events] of Object.entries(sportsData.odds)) {
            if (!events || events.length === 0) continue;

            // Process each event (game/match)
            for (const event of events) {
                if (!event.bookmakers || event.bookmakers.length < 2) continue;

                // Check each market type (h2h, spreads, totals)
                for (const market of event.bookmakers[0].markets || []) {
                    const marketKey = market.key;

                    // Collect all odds for this market from all bookmakers
                    const allOdds = this.collectMarketOdds(event.bookmakers, marketKey);

                    if (Object.keys(allOdds).length === 0) continue;

                    // Detect arbitrage based on market type
                    if (marketKey === 'h2h') {
                        // Head-to-head (2-way or 3-way)
                        const arb = this.detectH2HArbitrage(event, allOdds, sport, minProfit);
                        if (arb) opportunities.push(arb);
                    }
                }
            }
        }

        // Sort by profit percentage (highest first)
        return opportunities.sort((a, b) => parseFloat(b.profit) - parseFloat(a.profit));
    }

    /**
     * Collect odds for a specific market from all bookmakers
     */
    collectMarketOdds(bookmakers, marketKey) {
        const odds = {};

        for (const bookmaker of bookmakers) {
            const market = bookmaker.markets?.find(m => m.key === marketKey);
            if (!market) continue;

            for (const outcome of market.outcomes) {
                const outcomeName = outcome.name;

                if (!odds[outcomeName]) {
                    odds[outcomeName] = [];
                }

                odds[outcomeName].push({
                    bookmaker: bookmaker.title,
                    odds: outcome.price,
                    point: outcome.point
                });
            }
        }

        return odds;
    }

    /**
     * Detect arbitrage in head-to-head betting markets
     */
    detectH2HArbitrage(event, allOdds, sport, minProfit = -100) {
        const outcomes = Object.keys(allOdds);

        if (outcomes.length < 2) return null;

        // Find the best odds for each outcome
        const bestOdds = {};
        const bestBookmakers = {};

        for (const outcome of outcomes) {
            const oddsData = allOdds[outcome];
            const best = oddsData.reduce((max, o) => o.odds > max.odds ? o : max, oddsData[0]);
            bestOdds[outcome] = best.odds;
            bestBookmakers[outcome] = best.bookmaker;
        }

        // Calculate implied probabilities
        let totalImpliedProb = 0;
        for (const outcome of outcomes) {
            totalImpliedProb += (1 / bestOdds[outcome]);
        }

        // Calculate profit percentage (can be negative)
        const profitPercentage = ((1 / totalImpliedProb - 1) * 100);

        // Only include if profit exceeds threshold
        if (profitPercentage >= minProfit) {
            // Calculate stake distribution for $100 total bet
            const stakes = {};
            for (const outcome of outcomes) {
                stakes[outcome] = ((1 / bestOdds[outcome]) / totalImpliedProb * 100).toFixed(2);
            }

            return {
                type: 'sports',
                sport: sport,
                event: `${event.home_team} vs ${event.away_team}`,
                commence_time: event.commence_time,
                outcomes: outcomes,
                bestOdds: bestOdds,
                bookmakers: bestBookmakers,
                stakes: stakes,
                profit: profitPercentage.toFixed(2),
                timestamp: Date.now()
            };
        }

        return null;
    }

    /**
     * Find all arbitrage opportunities
     */
    async findAllOpportunities(cryptoData, sportsData, minCryptoProfit = -100, minSportsProfit = -100) {
        const cryptoOpportunities = this.detectCryptoArbitrage(cryptoData, minCryptoProfit);
        const sportsOpportunities = this.detectSportsArbitrage(sportsData, minSportsProfit);

        return {
            crypto: cryptoOpportunities,
            sports: sportsOpportunities,
            timestamp: Date.now(),
            totalOpportunities: cryptoOpportunities.length + sportsOpportunities.length
        };
    }
}

module.exports = new ArbitrageEngine();
