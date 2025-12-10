const WebSocket = require('ws');
const fetch = require('node-fetch');
const config = require('../config/settings');

/**
 * Multi-Exchange Real-time Fetcher
 * Combines data from Binance WebSocket, Coinbase Pro WebSocket, and CoinCap
 * All free, no API keys required
 */
class RealtimeCryptoFetcher {
    constructor() {
        this.prices = new Map();
        this.connections = new Map();
        this.isRunning = false;
    }

    /**
     * Start real-time price feeds from Binance and Coinbase Pro
     */
    startRealtimeFeeds() {
        if (this.isRunning) return;
        this.isRunning = true;

        // Start Binance WebSocket
        this.connectBinance();

        // Start Coinbase Pro WebSocket
        this.connectCoinbase();

        // Start CoinCap WebSocket (simpler alternative)
        this.connectCoinCap();

        console.log('✅ Started real-time crypto feeds (Binance, Coinbase, CoinCap)');
    }

    /**
     * Connect to Binance WebSocket for real-time prices
     * Free, no API key required
     */
    connectBinance() {
        const streams = [
            'btcusdt@ticker',
            'ethusdt@ticker',
            'bnbusdt@ticker',
            'adausdt@ticker',
            'dogeusdt@ticker',
            'solusdt@ticker',
            'dotusdt@ticker',
            'ltcusdt@ticker',
            'linkusdt@ticker'
        ].join('/');

        const wsUrl = `wss://stream.binance.com:9443/stream?streams=${streams}`;
        const ws = new WebSocket(wsUrl);

        ws.on('open', () => {
            console.log('🔌 Connected to Binance WebSocket');
        });

        ws.on('message', (data) => {
            try {
                const msg = JSON.parse(data);
                if (msg.data && msg.data.c) {
                    const symbol = msg.data.s.toLowerCase().replace('usdt', '');
                    const price = parseFloat(msg.data.c);

                    if (!this.prices.has(symbol)) {
                        this.prices.set(symbol, {});
                    }

                    this.prices.get(symbol).binance = {
                        price: price,
                        volume: parseFloat(msg.data.v),
                        timestamp: msg.data.E
                    };
                }
            } catch (error) {
                console.error('Error parsing Binance message:', error.message);
            }
        });

        ws.on('error', (error) => {
            console.error('Binance WebSocket error:', error.message);
        });

        ws.on('close', () => {
            console.log('🔌 Binance WebSocket closed, reconnecting...');
            setTimeout(() => this.connectBinance(), 5000);
        });

        this.connections.set('binance', ws);
    }

    /**
     * Connect to Coinbase Pro WebSocket for real-time prices
     * Free, no API key required
     */
    connectCoinbase() {
        const ws = new WebSocket('wss://ws-feed.exchange.coinbase.com');

        ws.on('open', () => {
            // Subscribe to ticker for multiple products
            ws.send(JSON.stringify({
                type: 'subscribe',
                channels: [{
                    name: 'ticker', product_ids: [
                        'BTC-USD', 'ETH-USD', 'BNB-USD', 'ADA-USD',
                        'DOGE-USD', 'SOL-USD', 'DOT-USD', 'LTC-USD', 'LINK-USD'
                    ]
                }]
            }));
            console.log('🔌 Connected to Coinbase Pro WebSocket');
        });

        ws.on('message', (data) => {
            try {
                const msg = JSON.parse(data);
                if (msg.type === 'ticker' && msg.price) {
                    const symbol = msg.product_id.split('-')[0].toLowerCase();
                    const price = parseFloat(msg.price);

                    if (!this.prices.has(symbol)) {
                        this.prices.set(symbol, {});
                    }

                    this.prices.get(symbol).coinbase = {
                        price: price,
                        volume: parseFloat(msg.volume_24h) || 0,
                        timestamp: new Date(msg.time).getTime()
                    };
                }
            } catch (error) {
                console.error('Error parsing Coinbase message:', error.message);
            }
        });

        ws.on('error', (error) => {
            console.error('Coinbase WebSocket error:', error.message);
        });

        ws.on('close', () => {
            console.log('🔌 Coinbase WebSocket closed, reconnecting...');
            setTimeout(() => this.connectCoinbase(), 5000);
        });

        this.connections.set('coinbase', ws);
    }

    /**
     * Connect to CoinCap WebSocket (100% free)
     */
    connectCoinCap() {
        const ws = new WebSocket('wss://ws.coincap.io/prices?assets=bitcoin,ethereum,binance-coin,cardano,dogecoin,solana,polkadot,litecoin,chainlink');

        ws.on('open', () => {
            console.log('🔌 Connected to CoinCap WebSocket');
        });

        ws.on('message', (data) => {
            try {
                const prices = JSON.parse(data);
                for (const [coinId, priceStr] of Object.entries(prices)) {
                    const symbol = this.normalizeSymbol(coinId);
                    const price = parseFloat(priceStr);

                    if (!this.prices.has(symbol)) {
                        this.prices.set(symbol, {});
                    }

                    this.prices.get(symbol).coincap = {
                        price: price,
                        timestamp: Date.now()
                    };
                }
            } catch (error) {
                console.error('Error parsing CoinCap message:', error.message);
            }
        });

        ws.on('error', (error) => {
            console.error('CoinCap WebSocket error:', error.message);
        });

        ws.on('close', () => {
            console.log('🔌 CoinCap WebSocket closed, reconnecting...');
            setTimeout(() => this.connectCoinCap(), 5000);
        });

        this.connections.set('coincap', ws);
    }

    /**
     * Normalize coin identifiers to consistent format
     */
    normalizeSymbol(symbol) {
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
        return mapping[symbol] || symbol;
    }

    /**
     * Get current prices from all real-time sources
     */
    getRealtimePrices() {
        const result = {};

        for (const [symbol, exchanges] of this.prices.entries()) {
            result[symbol] = exchanges;
        }

        return result;
    }

    /**
     * Stop all WebSocket connections
     */
    stop() {
        for (const [name, ws] of this.connections.entries()) {
            ws.close();
            console.log(`🔌 Closed ${name} WebSocket`);
        }
        this.connections.clear();
        this.isRunning = false;
    }
}

module.exports = new RealtimeCryptoFetcher();
