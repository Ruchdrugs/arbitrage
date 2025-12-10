
/**
 * Betting Interface Handler
 * Handles the "Bet" button clicks, displays the arbitrage calculator/modal,
 * and provides direct links to bookmakers/exchanges.
 */

// Mapping of Exchange Names (from CCXT/CoinGecko) to Trade URLs
const exchangeUrls = {
    binance: (coin) => `https://www.binance.com/en/trade/${coin.toUpperCase()}_USDT`,
    kucoin: (coin) => `https://www.kucoin.com/trade/${coin.toUpperCase()}-USDT`,
    kraken: (coin) => `https://pro.kraken.com/app/trade/${coin.toLowerCase()}-usd`,
    coinbase: (coin) => `https://www.coinbase.com/price/${coin.toLowerCase()}`, // Coinbase Advanced Trade is harder to deep link
    bitfinex: (coin) => `https://trading.bitfinex.com/t/${coin.toUpperCase()}:USD`,
    huobi: (coin) => `https://www.htx.com/trade/${coin.toLowerCase()}_usdt`,
    okex: (coin) => `https://www.okx.com/trade/${coin.toLowerCase()}-usdt`,
    bybit: (coin) => `https://www.bybit.com/trade/spot/${coin.toUpperCase()}/USDT`,
    gate: (coin) => `https://www.gate.io/trade/${coin.toUpperCase()}_USDT`,
    mexc: (coin) => `https://www.mexc.com/exchange/${coin.toUpperCase()}_USDT`
};

// Mapping of Bookmaker Names (The Odds API) to Websites
const bookmakerUrls = {
    'FanDuel': 'https://sportsbook.fanduel.com/',
    'DraftKings': 'https://sportsbook.draftkings.com/',
    'BetMGM': 'https://sports.betmgm.com/',
    'Caesars': 'https://www.caesars.com/sportsbook-and-casino',
    'William Hill (US)': 'https://www.williamhill.com/us',
    'William Hill': 'https://sports.williamhill.com/',
    'PointsBet (US)': 'https://pointsbet.com/',
    'BetRivers': 'https://betrivers.com/',
    'SugarHouse': 'https://playsugarhouse.com/',
    'Unibet': 'https://www.unibet.com/betting',
    'BetUS': 'https://www.betus.com.pa/sportsbook/',
    'Bovada': 'https://www.bovada.lv/sports',
    'MyBookie.ag': 'https://mybookie.ag/sportsbook/',
    'BetOnline.ag': 'https://www.betonline.ag/sportsbook',
    'LowVig.ag': 'https://www.lowvig.ag/sportsbook',
    'Pinnacle': 'https://www.pinnacle.com/',
    'Matchbook': 'https://www.matchbook.com/',
    'Betfair': 'https://www.betfair.com/exchange',
    'NordicBet': 'https://www.nordicbet.com/',
    '10Bet': 'https://www.10bet.com/',
    '888sport': 'https://www.888sport.com/',
    'Marathon Bet': 'https://www.marathonbet.com/',
    'BetVictor': 'https://www.betvictor.com/',
    'Coral': 'https://sports.coral.co.uk/',
    'Ladbrokes': 'https://sports.ladbrokes.com/',
    'BoyleSports': 'https://www.boylesports.com/',
    'Betway': 'https://betway.com/',
    'Casumo': 'https://www.casumo.com/en/sports',
    'LeoVegas': 'https://www.leovegas.com/en-gb/betting',
    'Virgin Bet': 'https://www.virginbet.com/',
    'LiveScore Bet': 'https://www.livescorebet.com/'
};

// State
let currentBetData = null;
let currentTotalStake = 1000;

document.addEventListener('DOMContentLoaded', () => {
    injectModalHtml();

    // Delegate click for dynamic bet buttons
    document.body.addEventListener('click', (e) => {
        if (e.target.classList.contains('bet-button')) {
            const dataString = e.target.getAttribute('data-opp');
            if (dataString) {
                try {
                    currentBetData = JSON.parse(dataString);
                    openBetModal(currentBetData);
                } catch (err) {
                    console.error('Error parsing bet data:', err);
                }
            }
        } else if (e.target.closest('.modal-close') || e.target === document.querySelector('.modal-overlay')) {
            closeBetModal();
        }
    });

    // Calculator input handler
    const stakeInput = document.getElementById('total-stake-input');
    if (stakeInput) {
        stakeInput.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            if (!isNaN(val) && val > 0) {
                currentTotalStake = val;
                if (currentBetData) updateModalContent(currentBetData);
            }
        });
    }
});

function injectModalHtml() {
    const modalHtml = `
    <div class="modal-overlay" id="bet-modal">
        <div class="modal-content">
            <div class="modal-header">
                <div class="modal-title">Arbitrage Bet Slip</div>
                <button class="modal-close">&times;</button>
            </div>
            
            <div class="bet-calculator">
                <label for="total-stake-input">Total Investment ($):</label>
                <input type="number" id="total-stake-input" value="1000" min="10" step="10">
            </div>

            <div id="bet-legs-container">
                <!-- Dynamic content -->
            </div>

            <div class="summary-card">
                <div class="summary-title">Guaranteed Profit</div>
                <div class="summary-value" id="bet-profit-display">$0.00</div>
            </div>
        </div>
    </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function openBetModal(data) {
    const modal = document.getElementById('bet-modal');
    updateModalContent(data);
    modal.classList.add('active');
}

function closeBetModal() {
    document.getElementById('bet-modal').classList.remove('active');
}

function updateModalContent(data) {
    const container = document.getElementById('bet-legs-container');
    const profitDisplay = document.getElementById('bet-profit-display');
    const profitPercent = parseFloat(data.profit);
    const profitAmount = (currentTotalStake * profitPercent / 100).toFixed(2);

    profitDisplay.textContent = `$${profitAmount} (${profitPercent}%)`;
    container.innerHTML = '';

    if (data.type === 'crypto') {
        renderCryptoLegs(data, container);
    } else {
        renderSportsLegs(data, container);
    }
}

function renderCryptoLegs(data, container) {
    // Determine Buy/Sell logic
    // Usually Crypto arb: Buy at A (lower), Sell at B (higher)
    // Stake split usually 50/50 roughly or balanced by volume, but simple arb is usually purchasing amount at A and selling same amount at B
    // Wait, crypto arb is usually moving funds. Simple version:
    // Buy X amount at Exchange A.
    // Sell X amount at Exchange B.
    // Total Cost = X * BuyPrice. Total Revenue = X * SellPrice.
    // If Total Investment is currentTotalStake.
    // We buy at the first exchange.

    // For simplicity, we assume we use the full stake to buy, then transfer and sell.
    // (Realistically, you split capital to avoid transfer times, but for basic calc):
    const amountToBuy = currentTotalStake / data.buyPrice;

    // Leg 1: BUY
    container.innerHTML += createLegHtml({
        action: 'BUY',
        exchange: data.buyExchange,
        price: data.buyPrice,
        amount: amountToBuy.toFixed(6) + ' ' + data.coin.toUpperCase(),
        total: (amountToBuy * data.buyPrice).toFixed(2),
        url: getLink('crypto', data.buyExchange, data.coin)
    });

    // Leg 2: SELL
    container.innerHTML += createLegHtml({
        action: 'SELL',
        exchange: data.sellExchange,
        price: data.sellPrice,
        amount: amountToBuy.toFixed(6) + ' ' + data.coin.toUpperCase(),
        total: (amountToBuy * data.sellPrice).toFixed(2),
        url: getLink('crypto', data.sellExchange, data.coin)
    });
}

function renderSportsLegs(data, container) {
    // Data has 'outcomes' array and 'stakes' object (percentages)
    // We need to calculate absolute $ amounts based on currentTotalStake

    data.outcomes.forEach(outcome => {
        const stakePct = parseFloat(data.stakes[outcome]);
        const stakeAmount = (currentTotalStake * stakePct / 100).toFixed(2);
        const bookmaker = data.bookmakers[outcome];
        const odds = data.bestOdds[outcome];
        const returnAmount = (stakeAmount * odds).toFixed(2);

        container.innerHTML += createLegHtml({
            action: `BET ON "${outcome}"`,
            exchange: bookmaker,
            price: odds + ' (Odds)',
            amount: '$' + stakeAmount,
            total: 'Returns $' + returnAmount,
            url: getLink('sports', bookmaker, data.event, data.sport)
        });
    });
}

function createLegHtml(params) {
    const isBuy = params.action.includes('BUY') || params.action.includes('BET');
    const colorClass = isBuy ? 'win' : ''; // Just reusing win for visual distinctness if needed

    return `
    <div class="bet-leg ${colorClass}">
        <div class="bet-leg-header">
            <span>${params.action}</span>
            <span>${params.exchange}</span>
        </div>
        <div class="bet-leg-details">
            <span>Price: ${params.price}</span>
            <span>Est. Return: ${params.total}</span>
        </div>
        <div style="margin-top:0.5rem; font-size:1.1rem; font-weight:bold;">
            Stake: ${params.amount}
        </div>
        <div class="bet-action">
            <a href="${params.url}" target="_blank" class="bet-link-btn">
                 Go to ${params.exchange} ↗
            </a>
        </div>
    </div>`;
}

function getLink(type, platform, query, sport) {
    if (type === 'crypto') {
        const generator = exchangeUrls[platform.toLowerCase()];
        return generator ? generator(query) : `https://www.google.com/search?q=${platform}+${query}+trading`;
    } else {
        // Sports
        const url = bookmakerUrls[platform] || bookmakerUrls[platform.trim()];
        if (url) return url;

        // Fallback to Google Search
        const searchQuery = `${platform} sportsbook ${query} ${sport || ''} odds`;
        return `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
    }
}
