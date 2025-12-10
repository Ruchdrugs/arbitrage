require('dotenv').config();

module.exports = {
  // API Configuration
  oddsApiKey: process.env.ODDS_API_KEY || '',
  apiSportsKey: process.env.API_SPORTS_KEY || '',
  pandaScoreApiKey: process.env.PANDASCORE_API_KEY || '',
  coinGeckoApiKey: process.env.COINGECKO_API_KEY || '',

  // Prediction Markets
  kalshiEmail: process.env.KALSHI_EMAIL || '',
  kalshiPassword: process.env.KALSHI_PASSWORD || '',
  polymarketEnabled: true, // No auth required for Polymarket

  // Server Configuration
  port: process.env.PORT || 3000,

  // Cache Settings (in milliseconds)
  cryptoCacheDuration: (parseInt(process.env.CRYPTO_CACHE_DURATION) || 30) * 1000,
  sportsCacheDuration: (parseInt(process.env.SPORTS_CACHE_DURATION) || 60) * 1000,

  // Arbitrage Detection Thresholds
  minProfitPercentage: 0.0, // Show only positive profit
  minCryptoProfitPercentage: 0.0,
  minSportsProfitPercentage: 0.0,

  // Crypto Exchanges to Monitor
  cryptoExchanges: [
    'binance',
    'coinbase',
    'kraken',
    'kucoin',
    'bitfinex',
    'huobi',
    'okex',
    'bybit'
  ],

  // Top Cryptocurrencies to Monitor
  cryptoCurrencies: [
    'bitcoin',
    'ethereum',
    'tether',
    'binancecoin',
    'cardano',
    'dogecoin',
    'solana',
    'polkadot',
    'litecoin',
    'chainlink'
  ],

  // Sports to Monitor
  sports: [
    'soccer_epl',           // English Premier League
    'soccer_spain_la_liga', // La Liga
    'basketball_nba',       // NBA
    'americanfootball_nfl', // NFL
    'tennis_atp',           // Tennis ATP
    'mma_mixed_martial_arts' // MMA/UFC
  ],

  // Regions for sports betting
  regions: 'us,uk,eu,au',

  // Markets for sports betting
  markets: 'h2h,spreads,totals',

  // Runtime configuration update
  setConfig: function (key, value) {
    if (this.hasOwnProperty(key)) {
      this[key] = value;
      return true;
    }
    return false;
  }
};
