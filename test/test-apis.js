const cryptoFetcher = require('../src/crypto/fetcher');
const sportsFetcher = require('../src/sports/fetcher');
const config = require('../src/config/settings');

console.log('🧪 Testing API Connections...\n');

async function testAPIs() {
    let allPassed = true;

    // Test 1: CoinGecko API (Crypto)
    console.log('1️⃣ Testing CoinGecko API (Crypto Prices)...');
    try {
        const cryptoData = await cryptoFetcher.getData();

        if (cryptoData && cryptoData.coins && Object.keys(cryptoData.coins).length > 0) {
            console.log('   ✅ CoinGecko API working');
            console.log(`   📊 Fetched data for ${Object.keys(cryptoData.coins).length} cryptocurrencies`);

            // Show sample data
            const sampleCoin = Object.keys(cryptoData.coins)[0];
            const sampleData = cryptoData.coins[sampleCoin];
            console.log(`   📈 Sample: ${sampleCoin} = $${sampleData.usd}`);
        } else {
            console.log('   ⚠️  CoinGecko API returned empty data');
            allPassed = false;
        }
    } catch (error) {
        console.log('   ❌ CoinGecko API failed:', error.message);
        allPassed = false;
    }

    console.log('');

    // Test 2: The Odds API (Sports)
    console.log('2️⃣ Testing The Odds API (Sports Betting)...');

    if (!config.oddsApiKey) {
        console.log('   ⚠️  No Odds API key configured');
        console.log('   💡 Add ODDS_API_KEY to .env file to enable sports betting features');
        console.log('   🔗 Get free API key at: https://the-odds-api.com/');
    } else {
        try {
            const sportsData = await sportsFetcher.getData();

            if (sportsData && sportsData.odds) {
                console.log('   ✅ The Odds API working');

                let totalEvents = 0;
                for (const [sport, events] of Object.entries(sportsData.odds)) {
                    if (events && events.length > 0) {
                        totalEvents += events.length;
                        console.log(`   📊 ${sport}: ${events.length} events`);
                    }
                }

                if (totalEvents === 0) {
                    console.log('   ⚠️  No events found (possibly no games scheduled)');
                }

                if (sportsData.creditsUsed !== undefined) {
                    console.log(`   💳 API Credits Used: ${sportsData.creditsUsed}`);
                }
            } else {
                console.log('   ⚠️  The Odds API returned empty data');
                allPassed = false;
            }
        } catch (error) {
            console.log('   ❌ The Odds API failed:', error.message);
            allPassed = false;
        }
    }

    console.log('\n' + '='.repeat(60));

    if (allPassed) {
        console.log('✅ All API tests passed!');
    } else {
        console.log('⚠️  Some API tests failed. Check the errors above.');
    }

    console.log('='.repeat(60) + '\n');
}

testAPIs().catch(error => {
    console.error('Fatal error during testing:', error);
    process.exit(1);
});
