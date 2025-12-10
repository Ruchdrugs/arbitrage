# 🎯 Arbitrage Betting System

A free, real-time arbitrage detection system that monitors cryptocurrency exchanges and sports bookmakers to find profitable arbitrage opportunities. Built with Node.js and a premium web interface.

## ✨ Features

- **Crypto Arbitrage Detection**: Monitors 8+ major exchanges (Binance, Coinbase, Kraken, etc.) for price differences
- **Sports Arbitrage Detection**: Tracks 150+ bookmakers across multiple sports using The Odds API
- **Real-time Updates**: WebSocket connection provides instant notifications
- **Premium Dashboard**: Modern, responsive UI with glassmorphism design
- **Smart Caching**: Optimized API usage to stay within free tier limits
- **Profit Calculations**: Automatic stake distribution and profit percentage calculation
- **Multi-Sport Support**: Soccer, Basketball, NFL, Tennis, MMA, and more

## 🚀 Quick Start

### Prerequisites

- Node.js 14+ installed
- Internet connection for API access

### Installation

1. **Clone or download this project**

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure API key** (Optional but recommended)
   
   Copy `.env.example` to `.env`:
   ```bash
   copy .env.example .env
   ```
   
   Get a free API key from [The Odds API](https://the-odds-api.com/) (500 credits/month free):
   - Sign up at https://the-odds-api.com/
   - Copy your API key
   - Paste it in `.env` file:
   ```
   ODDS_API_KEY=your_api_key_here
   ```
   
   > **Note**: Crypto data works without an API key using CoinGecko's free tier

4. **Start the server**
   ```bash
   npm start
   ```

5. **Open your browser**
   
   Navigate to: http://localhost:3000

## 📊 Data Sources

## 📊 Data Sources

### Cryptocurrency (Multiple Free Sources - Real-time & REST)

**Real-time WebSocket Feeds (No API Key Required)**:
- **Binance WebSocket**: Ultra-low latency, 100% free, real-time tickers
- **Coinbase Pro WebSocket**: Institutional-grade real-time data, 100% free
- **CoinCap WebSocket**: Simple aggregated prices, 100% free

**REST APIs**:
- **CoinGecko API** (Primary): 18,000+ coins, generous free tier, no key required
- **CoinCap REST**: 100% free aggregated prices, no limits
- **CoinMarketCap** (Optional): Requires free API key, reliable market cap data

**Exchanges Monitored**: Binance, Coinbase, Kraken, KuCoin, Bitfinex, Huobi, OKEx, Bybit

### Sports Bookmakers (Multiple Free Sources)

**Primary: The Odds API** (Requires Free API Key)
- **Coverage**: 150+ bookmakers worldwide
- **Limit**: 500 credits/month (~10,000 requests)
- **Sports**: Soccer, Basketball, NFL, Tennis, MMA, and more
- **Get key**: https://the-odds-api.com/

**Secondary: API-Sports** (Optional - Requires Free API Key)
- **Coverage**: Football/Soccer with detailed odds
- **Limit**: 100 requests/day per sport
- **Get key**: https://rapidapi.com/api-sports/api/api-football

**Additional: TheSportsDB** (No Key Required)
- **Coverage**: 100% free team stats and schedules
- **Purpose**: Enriches event data with team information
- **No limits**: Crowd-sourced, public endpoints

## 🎯 How Arbitrage Works

### Crypto Arbitrage
Find price differences between exchanges:
1. **Buy** Bitcoin at $45,000 on Exchange A
2. **Sell** Bitcoin at $45,500 on Exchange B
3. **Profit**: $500 (1.1% profit after fees)

### Sports Arbitrage
Bet on all outcomes with different bookmakers:
1. **Team A to win**: Bet $52.63 at 1.90 odds (Bookmaker 1)
2. **Team B to win**: Bet $47.37 at 2.11 odds (Bookmaker 2)
3. **Total stake**: $100
4. **Guaranteed return**: $100 + profit regardless of outcome

## ⚙️ Configuration

Edit `src/config/settings.js` or use environment variables to customize:

- **Cache Duration**: How often to refresh data
- **Minimum Profit**: Filter out low-profit opportunities
- **Exchanges/Sports**: Add or remove monitored sources

## 📁 Project Structure

```
arbitrage-betting-system/
├── server.js              # Express server & WebSocket
├── package.json           # Dependencies
├── .env.example           # Environment variables template
├── src/
│   ├── config/
│   │   └── settings.js    # Configuration
│   ├── crypto/
│   │   └── fetcher.js     # Crypto price fetcher
│   ├── sports/
│   │   └── fetcher.js     # Sports odds fetcher
│   └── engine/
│       └── arbitrage.js   # Arbitrage detection logic
└── public/
    ├── index.html         # HTML structure
    ├── css/
    │   └── styles.css     # Premium styling
    └── js/
        └── app.js         # Frontend logic
```

## 🔧 API Endpoints

- `GET /api/arbitrage` - Get all arbitrage opportunities
- `GET /api/crypto` - Get crypto market data
- `GET /api/sports` - Get sports odds data
- `GET /api/status` - Server status and configuration
- `WS /` - WebSocket for real-time updates

## 🎨 Dashboard Features

- **Tabbed Interface**: Switch between Crypto and Sports opportunities
- **Real-time Status**: Live connection indicator
- **Filtering**: Filter by minimum profit percentage
- **Sorting**: Sort by profit or time
- **Detailed Cards**: Complete information for each opportunity
- **Responsive Design**: Works on desktop, tablet, and mobile

## ⚠️ Important Disclaimers

1. **Educational Purpose Only**: This tool is for educational and research purposes. Always do your own research before making any financial decisions.

2. **Betting Regulations**: Check your local laws regarding sports betting and cryptocurrency trading. Some jurisdictions have restrictions.

3. **Bookmaker Terms**: Many bookmakers prohibit arbitrage betting in their terms of service. Accounts may be limited or closed.

4. **Market Risk**: 
   - Crypto arbitrage requires transferring funds between exchanges (withdrawal fees, transfer times)
   - Sports odds can change rapidly before you place all bets
   - Price slippage may occur on low-liquidity markets

5. **API Limitations**: 
   - Free tier APIs have rate limits
   - Data may not be 100% real-time
   - Some opportunities may disappear before you can act

## 🔒 Privacy & Security

- No user data is collected or stored
- All data fetching happens server-side
- API keys are stored locally in `.env` file (never committed to git)
- No external analytics or tracking

## 🛠️ Troubleshooting

### No sports data showing?
- Make sure you've added your `ODDS_API_KEY` in the `.env` file
- Check that your API key is valid at https://the-odds-api.com/account/

### WebSocket not connecting?
- Check browser console for errors
- Ensure port 3000 is not blocked by firewall
- Try refreshing the page

### High API usage?
- Increase cache duration in settings
- Reduce the number of monitored sports/exchanges
- The free service is designed to be conservative with API calls

## 📈 Future Enhancements

Potential additions (not yet implemented):
- Email/SMS notifications for high-profit opportunities
- Historical data tracking and analytics
- More exchange integration (DEX support)
- Betting calculators and stake recommendations
- User accounts and favorites

## 📝 License

MIT License - Free to use and modify

## 🙏 Credits

- **CoinGecko API**: Cryptocurrency market data
- **The Odds API**: Sports betting odds
- **Inter Font**: Google Fonts

---

**Made with ❤️ for finding arbitrage opportunities**

*Remember: If it looks too good to be true, verify it yourself!*
