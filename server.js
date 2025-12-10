const express = require('express');
const WebSocket = require('ws');
const path = require('path');
const cors = require('cors');
const config = require('./src/config/settings');
const cryptoFetcher = require('./src/crypto/fetcher');
const sportsFetcher = require('./src/sports/fetcher');
const arbitrageEngine = require('./src/engine/arbitrage');
const predictionMarketArbitrage = require('./src/prediction-markets/arbitrage');
const dexScreenerFetcher = require('./src/crypto/dexscreener-fetcher');

const app = express();
const PORT = config.port;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// WebSocket server
const wss = new WebSocket.Server({ noServer: true });

// Store for latest arbitrage data
let latestArbitrageData = {
    crypto: [],
    sports: [],
    prediction: [],
    timestamp: Date.now(),
    totalOpportunities: 0
};

// API Routes
app.get('/api/arbitrage', async (req, res) => {
    try {
        res.json(latestArbitrageData);
    } catch (error) {
        console.error('Error in /api/arbitrage:', error);
        res.status(500).json({ error: 'Failed to fetch arbitrage data' });
    }
});

app.get('/api/crypto', async (req, res) => {
    try {
        const data = await cryptoFetcher.getData();
        res.json(data);
    } catch (error) {
        console.error('Error in /api/crypto:', error);
        res.status(500).json({ error: 'Failed to fetch crypto data' });
    }
});

app.get('/api/sports', async (req, res) => {
    try {
        const data = await sportsFetcher.getData();
        res.json(data);
    } catch (error) {
        console.error('Error in /api/sports:', error);
        res.status(500).json({ error: 'Failed to fetch sports data' });
    }
});

app.get('/api/status', (req, res) => {
    res.json({
        status: 'online',
        timestamp: Date.now(),
        config: {
            // Keys
            oddsApiKey: config.oddsApiKey ? 'Configured' : 'Missing',
            apiSportsKey: config.apiSportsKey ? 'Configured' : 'Missing',
            pandaScoreApiKey: config.pandaScoreApiKey ? 'Configured' : 'Missing',
            kalshiEmail: config.kalshiEmail ? 'Configured' : 'Missing',

            // Settings
            minProfitPercentage: config.minProfitPercentage,
            minCryptoProfitPercentage: config.minCryptoProfitPercentage,
            minSportsProfitPercentage: config.minSportsProfitPercentage,
            cryptoCacheDuration: config.cryptoCacheDuration / 1000,
            sportsCacheDuration: config.sportsCacheDuration / 1000,

            // Lists & Filters
            regions: config.regions,
            markets: config.markets,
            cryptoCurrencies: config.cryptoCurrencies,
            sports: config.sports
        },
        errors: {
            crypto: cryptoFetcher.lastError,
            sports: sportsFetcher.lastError
        }
    });
});

app.post('/api/config', (req, res) => {
    let { key, value } = req.body;

    if (!key || value === undefined) {
        return res.status(400).json({ error: 'Missing key or value' });
    }

    // Security check: only allow updating specific keys
    const allowedKeys = [
        'oddsApiKey', 'apiSportsKey', 'pandaScoreApiKey', 'kalshiEmail', 'kalshiPassword',
        'minProfitPercentage', 'minCryptoProfitPercentage', 'minSportsProfitPercentage',
        'cryptoCacheDuration', 'sportsCacheDuration',
        'regions', 'markets',
        'cryptoCurrencies', 'sports'
    ];

    if (!allowedKeys.includes(key)) {
        return res.status(403).json({ error: 'Updating this configuration key is not allowed' });
    }

    // Data conversion
    if (['minProfitPercentage', 'minCryptoProfitPercentage', 'minSportsProfitPercentage'].includes(key)) {
        value = parseFloat(value);
    } else if (['cryptoCacheDuration', 'sportsCacheDuration'].includes(key)) {
        value = parseInt(value) * 1000; // Convert seconds to ms
    } else if (['cryptoCurrencies', 'sports'].includes(key)) {
        if (typeof value === 'string') {
            value = value.split(',').map(item => item.trim()).filter(item => item.length > 0);
        }
    }

    if (config.setConfig(key, value)) {
        console.log(`⚙️ Configuration updated: ${key}`);

        // Trigger immediate refresh if API keys or lists are updated
        if (key.includes('Key') || key.includes('Email') || key.includes('Password') || key === 'cryptoCurrencies' || key === 'sports') {
            updateArbitrageData();
        }

        res.json({ success: true, message: `Updated ${key}` });
    } else {
        res.status(500).json({ error: 'Failed to update configuration' });
    }
});

// WebSocket connection handling
wss.on('connection', (ws) => {
    console.log('🔌 New WebSocket client connected');

    // Send current data immediately
    ws.send(JSON.stringify({
        type: 'arbitrage',
        data: latestArbitrageData
    }));

    ws.on('close', () => {
        console.log('🔌 WebSocket client disconnected');
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

// Background task to fetch and analyze arbitrage opportunities
async function updateArbitrageData() {
    try {
        console.log('\n🔍 Scanning for arbitrage opportunities...');

        // Fetch data from all sources
        const [cryptoData, sportsData, predictionData, dexOpportunities] = await Promise.all([
            cryptoFetcher.getData(),
            sportsFetcher.getData(),
            predictionMarketArbitrage.findAllOpportunities(),
            dexScreenerFetcher.scanArbitrage()
        ]);

        // Detect arbitrage opportunities
        const opportunities = await arbitrageEngine.findAllOpportunities(
            cryptoData,
            sportsData,
            config.minCryptoProfitPercentage,
            config.minSportsProfitPercentage
        );

        // Add prediction market opportunities
        const predictionOpps = predictionData.opportunities || [];

        latestArbitrageData = {
            crypto: [...opportunities.crypto, ...dexOpportunities],
            sports: opportunities.sports,
            prediction: predictionOpps,
            timestamp: Date.now(),
            totalOpportunities: opportunities.crypto.length + dexOpportunities.length + opportunities.sports.length + predictionOpps.length
        };

        console.log(`✨ Found ${opportunities.crypto.length} crypto opportunities`);
        console.log(`✨ Found ${opportunities.sports.length} sports opportunities`);
        console.log(`✨ Found ${predictionOpps.length} prediction market opportunities`);

        // Broadcast to all connected WebSocket clients
        const message = JSON.stringify({
            type: 'arbitrage',
            data: latestArbitrageData
        });

        wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(message);
            }
        });

    } catch (error) {
        console.error('❌ Error updating arbitrage data:', error);
    }
}

// HTTP server
const server = app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   🎯 ARBITRAGE BETTING SYSTEM                              ║
║                                                            ║
║   Server running at: http://localhost:${PORT}              ║
║                                                            ║
║   📊 Dashboard: http://localhost:${PORT}                   ║
║   🔌 WebSocket: ws://localhost:${PORT}                     ║
║                                                            ║
║   📈 Monitoring:                                           ║
║      - ${config.cryptoCurrencies.length} cryptocurrencies across ${config.cryptoExchanges.length} exchanges     ║
║      - ${config.sports.length} sports markets                         ║
║      - Kalshi & Polymarket prediction markets             ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
  `);

    // Initial data fetch
    updateArbitrageData();

    // Set up periodic updates
    setInterval(updateArbitrageData, 60000); // Every 60 seconds
});

// WebSocket upgrade handling
server.on('upgrade', (request, socket, head) => {
    wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
    });
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

module.exports = app;
