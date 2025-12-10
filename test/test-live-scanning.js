const cryptoFetcher = require('../src/crypto/fetcher');
const sportsFetcher = require('../src/sports/fetcher');
const arbitrageEngine = require('../src/engine/arbitrage');
const predictionMarketArbitrage = require('../src/prediction-markets/arbitrage');
const kalshiFetcher = require('../src/prediction-markets/kalshi-fetcher');
const polymarketFetcher = require('../src/prediction-markets/polymarket-fetcher');

console.log('🧪 COMPREHENSIVE ARBITRAGE SCANNER TEST\n');
console.log('='.repeat(70));

async function testCryptoScanner() {
    console.log('\n1️⃣ TESTING CRYPTO DATA SOURCES\n');

    try {
        const cryptoData = await cryptoFetcher.getData();

        console.log('✅ CoinGecko API:');
        console.log(`   • Fetched ${Object.keys(cryptoData.coins || {}).length} cryptocurrencies`);

        if (cryptoData.coins && cryptoData.coins.bitcoin) {
            console.log(`   • Bitcoin price: $${cryptoData.coins.bitcoin.usd}`);
        }

        console.log('\n✅ Real-time WebSocket Feeds:');
        if (cryptoData.sources) {
            console.log(`   • Binance WebSocket: ${cryptoData.sources.binance_ws ? '🟢 Connected' : '🔴 Not connected'}`);
            console.log(`   • Coinbase WebSocket: ${cryptoData.sources.coinbase_ws ? '🟢 Connected' : '🔴 Not connected'}`);
            console.log(`   • CoinCap WebSocket: ${cryptoData.sources.coincap_ws ? '🟢 Connected' : '🔴 Not connected'}`);
        }

        console.log('\n✅ Exchange-Specific Prices:');
        let exchangeCount = 0;
        for (const [coin, exchanges] of Object.entries(cryptoData.exchanges || {})) {
            exchangeCount += Object.keys(exchanges).length;
        }
        console.log(`   • Tracking ${exchangeCount} exchange price feeds`);

        // Show sample real-time prices
        if (cryptoData.exchanges && cryptoData.exchanges.btc) {
            console.log('\n   📊 Bitcoin prices across exchanges:');
            for (const [exchange, data] of Object.entries(cryptoData.exchanges.btc)) {
                if (data[0]) {
                    const isRealtime = data[0].realtime ? '⚡ LIVE' : '';
                    console.log(`      ${exchange}: $${data[0].price.toFixed(2)} ${isRealtime}`);
                }
            }
        }

        return cryptoData;

    } catch (error) {
        console.log('❌ Crypto scanner failed:', error.message);
        return null;
    }
}

async function testSportsScanner() {
    console.log('\n\n2️⃣ TESTING SPORTS DATA SOURCES\n');

    try {
        const sportsData = await sportsFetcher.getData();

        console.log('✅ Sports Odds Sources:');
        if (sportsData.odds) {
            let totalEvents = 0;
            for (const [sport, events] of Object.entries(sportsData.odds)) {
                if (events && events.length > 0) {
                    totalEvents += events.length;
                    console.log(`   • ${sport}: ${events.length} events`);
                }
            }
            console.log(`\n   📊 Total: ${totalEvents} events across all sports`);
        }

        if (sportsData.creditsUsed !== undefined) {
            console.log(`\n   💳 The Odds API credits used: ${sportsData.creditsUsed}`);
        }

        return sportsData;

    } catch (error) {
        console.log('❌ Sports scanner failed:', error.message);
        return null;
    }
}

async function testPredictionMarkets() {
    console.log('\n\n3️⃣ TESTING PREDICTION MARKET SOURCES\n');

    try {
        // Test Polymarket (no auth required)
        console.log('📈 Polymarket (Decentralized):');
        const polyData = await polymarketFetcher.getData();
        console.log(`   ✅ Fetched ${polyData.markets?.length || 0} markets`);

        if (polyData.markets && polyData.markets.length > 0) {
            const sample = polyData.markets[0];
            console.log(`\n   Sample market:`);
            console.log(`      Question: ${sample.question}`);
            console.log(`      Yes: ${sample.yes_price}% | No: ${sample.no_price}%`);
            console.log(`      Volume: $${sample.volume.toFixed(0)}`);
        }

        // Test Kalshi (requires auth)
        console.log('\n📊 Kalshi (CFTC-Regulated):');
        const kalshiData = await kalshiFetcher.getData();
        console.log(`   ${kalshiData.markets?.length > 0 ? '✅' : '⚠️'} Fetched ${kalshiData.markets?.length || 0} markets`);

        if (kalshiData.markets && kalshiData.markets.length === 0) {
            console.log('   💡 Tip: Add KALSHI_EMAIL and KALSHI_PASSWORD to .env for Kalshi data');
        } else if (kalshiData.markets && kalshiData.markets.length > 0) {
            const sample = kalshiData.markets[0];
            console.log(`\n   Sample market:`);
            console.log(`      Event: ${sample.event}`);
            console.log(`      Yes: ${sample.yes_price}¢ | No: ${sample.no_price}¢`);
        }

        return { polymarket: polyData, kalshi: kalshiData };

    } catch (error) {
        console.log('❌ Prediction market scanner failed:', error.message);
        return null;
    }
}

async function testArbitrageDetection(cryptoData, sportsData) {
    console.log('\n\n4️⃣ TESTING ARBITRAGE DETECTION\n');

    try {
        // Test crypto arbitrage
        console.log('🔍 Scanning for CRYPTO arbitrage...');
        const cryptoOpportunities = await arbitrageEngine.findAllOpportunities(cryptoData, sportsData);

        console.log(`   ${cryptoOpportunities.crypto.length > 0 ? '🎯' : '⚪'} Found ${cryptoOpportunities.crypto.length} crypto opportunities`);

        if (cryptoOpportunities.crypto.length > 0) {
            const top = cryptoOpportunities.crypto[0];
            console.log(`\n   Top opportunity:`);
            console.log(`      ${top.coin.toUpperCase()}: Buy on ${top.buyExchange} @ $${top.buyPrice}`);
            console.log(`                Sell on ${top.sellExchange} @ $${top.sellPrice}`);
            console.log(`      💰 Profit: ${top.profit}%`);
        }

        // Test sports arbitrage
        console.log(`\n🔍 Scanning for SPORTS arbitrage...`);
        console.log(`   ${cryptoOpportunities.sports.length > 0 ? '🎯' : '⚪'} Found ${cryptoOpportunities.sports.length} sports opportunities`);

        if (cryptoOpportunities.sports.length > 0) {
            const top = cryptoOpportunities.sports[0];
            console.log(`\n   Top opportunity:`);
            console.log(`      ${top.event}`);
            console.log(`      💰 Profit: ${top.profit}%`);
        }

        // Test prediction market arbitrage
        console.log(`\n🔍 Scanning for PREDICTION MARKET arbitrage...`);
        const predictionOpps = await predictionMarketArbitrage.findAllOpportunities();

        console.log(`   ${predictionOpps.opportunities.length > 0 ? '🎯' : '⚪'} Found ${predictionOpps.opportunities.length} prediction market opportunities`);

        if (predictionOpps.opportunities.length > 0) {
            const top = predictionOpps.opportunities[0];
            console.log(`\n   Top opportunity:`);
            console.log(`      Question: ${top.question}`);
            console.log(`      Strategy: Buy ${top.strategy.buyYesOn} YES, ${top.strategy.buyNoOn} NO`);
            console.log(`      💰 Profit: ${top.profit}%`);
        }

        return {
            crypto: cryptoOpportunities.crypto,
            sports: cryptoOpportunities.sports,
            prediction: predictionOpps.opportunities
        };

    } catch (error) {
        console.log('❌ Arbitrage detection failed:', error.message);
        console.error(error);
        return null;
    }
}

async function runTests() {
    try {
        // Test all data sources
        const cryptoData = await testCryptoScanner();
        const sportsData = await testSportsScanner();
        const predictionData = await testPredictionMarkets();

        // Test arbitrage detection
        const opportunities = await testArbitrageDetection(cryptoData, sportsData);

        // Summary
        console.log('\n\n' + '='.repeat(70));
        console.log('📊 SUMMARY\n');

        console.log('Data Sources:');
        console.log(`   ✅ Crypto: ${cryptoData ? 'Working' : 'Failed'}`);
        console.log(`   ${sportsData ? '✅' : '⚠️'} Sports: ${sportsData ? 'Working' : 'No API key configured'}`);
        console.log(`   ✅ Prediction Markets: ${predictionData ? 'Working' : 'Failed'}`);

        if (opportunities) {
            console.log('\nArbitrage Opportunities Found:');
            console.log(`   🪙 Crypto: ${opportunities.crypto.length}`);
            console.log(`   ⚽ Sports: ${opportunities.sports.length}`);
            console.log(`   🎲 Prediction Markets: ${opportunities.prediction.length}`);
            console.log(`   📊 TOTAL: ${opportunities.crypto.length + opportunities.sports.length + opportunities.prediction.length}`);
        }

        console.log('\n' + '='.repeat(70));
        console.log('\n✅ All tests completed!\n');

        if (opportunities && (opportunities.crypto.length + opportunities.sports.length + opportunities.prediction.length) === 0) {
            console.log('💡 No arbitrage opportunities found at this moment.');
            console.log('   This is normal - arbitrage opportunities are rare and fleeting.');
            console.log('   The system will continue scanning every 60 seconds when running.\n');
        }

    } catch (error) {
        console.error('\n❌ Test suite failed:', error);
        process.exit(1);
    }
}

// Run tests
runTests().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
