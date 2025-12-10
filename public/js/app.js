// WebSocket connection and UI handling for Arbitrage Dashboard
let ws = null;
let reconnectTimeout = null;
let currentTab = 'crypto';
let arbitrageData = { crypto: [], sports: [], timestamp: 0 };

// DOM Elements
const cryptoPanel = document.getElementById('crypto-panel');
const sportsPanel = document.getElementById('sports-panel');
const allPanel = document.getElementById('all-panel');
const statusPanel = document.getElementById('status-panel');
const cryptoOpportunities = document.getElementById('cryptoOpportunities');
const sportsOpportunities = document.getElementById('sportsOpportunities');
const allOpportunities = document.getElementById('allOpportunities');
const cryptoEmpty = document.getElementById('cryptoEmpty');
const sportsEmpty = document.getElementById('sportsEmpty');
const allEmpty = document.getElementById('allEmpty');
const totalOpportunitiesEl = document.getElementById('totalOpportunities');
const cryptoCountEl = document.getElementById('cryptoCount');
const sportsCountEl = document.getElementById('sportsCount');
const allCountEl = document.getElementById('allCount');
const wsStatusEl = document.getElementById('wsStatus');
const lastUpdateEl = document.getElementById('lastUpdate');
const refreshBtn = document.getElementById('refreshBtn');
const minProfitInput = document.getElementById('minProfit');
const sortBySelect = document.getElementById('sortBy');
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');

// Theme Management
const THEME_KEY = 'arbitrage-theme';
let currentTheme = localStorage.getItem(THEME_KEY) || 'dark';

function setTheme(theme) {
  currentTheme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  themeIcon.textContent = theme === 'dark' ? '🌙' : '☀️';
}

function toggleTheme() {
  setTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
  setTheme(currentTheme);
  initializeWebSocket();
  setupTabs();
  setupFilters();
  fetchInitialData();
  themeToggle.addEventListener('click', toggleTheme);
});

// WebSocket handling
function initializeWebSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}`;
  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    console.log('✅ WebSocket connected');
    updateConnectionStatus(true);
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
  };

  ws.onmessage = event => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.type === 'arbitrage') {
        arbitrageData = msg.data;
        renderOpportunities();
        updateStats();
      }
    } catch (e) {
      console.error('WebSocket message error:', e);
    }
  };

  ws.onerror = error => {
    console.error('WebSocket error:', error);
    updateConnectionStatus(false);
  };

  ws.onclose = () => {
    console.log('🔌 WebSocket disconnected');
    updateConnectionStatus(false);
    reconnectTimeout = setTimeout(() => {
      console.log('🔄 Reconnecting WebSocket');
      initializeWebSocket();
    }, 5000);
  };
}

function updateConnectionStatus(connected) {
  if (connected) {
    wsStatusEl.classList.add('connected');
    wsStatusEl.classList.remove('disconnected');
    wsStatusEl.querySelector('.status-text').textContent = 'Live';
  } else {
    wsStatusEl.classList.remove('connected');
    wsStatusEl.classList.add('disconnected');
    wsStatusEl.querySelector('.status-text').textContent = 'Disconnected';
  }
}

// Fetch API status for error display
async function fetchStatus() {
  try {
    const resp = await fetch('/api/status');
    const data = await resp.json();
    const errors = data.errors || {};
    const config = data.config || {};

    const list = document.getElementById('api-errors-list');
    list.innerHTML = '';
    if (errors.crypto) {
      const div = document.createElement('div');
      div.className = 'status-item';
      div.innerHTML = `<span class="status-name">Crypto Fetcher</span>: <span class="status-message">${errors.crypto}</span>`;
      list.appendChild(div);
    }
    if (errors.sports) {
      const div = document.createElement('div');
      div.className = 'status-item';
      div.innerHTML = `<span class="status-name">Sports Fetcher</span>: <span class="status-message">${errors.sports}</span>`;
      list.appendChild(div);
    }

    // Populate Config Values
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };

    if (config.minProfitPercentage !== undefined) setVal('minProfitPercentage', config.minProfitPercentage);
    if (config.minCryptoProfitPercentage !== undefined) setVal('minCryptoProfitPercentage', config.minCryptoProfitPercentage);
    if (config.minSportsProfitPercentage !== undefined) setVal('minSportsProfitPercentage', config.minSportsProfitPercentage);

    if (config.cryptoCacheDuration) setVal('cryptoCacheDuration', config.cryptoCacheDuration);
    if (config.sportsCacheDuration) setVal('sportsCacheDuration', config.sportsCacheDuration);

    if (config.regions) setVal('regions', Array.isArray(config.regions) ? config.regions.join(',') : config.regions);
    if (config.markets) setVal('markets', Array.isArray(config.markets) ? config.markets.join(',') : config.markets);

    if (config.cryptoCurrencies) setVal('cryptoCurrencies', Array.isArray(config.cryptoCurrencies) ? config.cryptoCurrencies.join(', ') : config.cryptoCurrencies);
    if (config.sports) setVal('sports', Array.isArray(config.sports) ? config.sports.join(', ') : config.sports);

    // Update Key Status Indicators (visual only)
    const setKeyStatus = (id, status) => {
      const input = document.getElementById(id);
      if (input && input.nextElementSibling) {
        const btn = input.nextElementSibling;
        if (status === 'Configured') {
          input.placeholder = '******** (Configured)';
          btn.textContent = 'Update';
        } else {
          input.placeholder = 'Enter API Key';
          btn.textContent = 'Save';
        }
      }
    };

    setKeyStatus('oddsApiKey', config.oddsApiKey);
    setKeyStatus('apiSportsKey', config.apiSportsKey);
    setKeyStatus('pandaScoreApiKey', config.pandaScoreApiKey);
    setKeyStatus('kalshiEmail', config.kalshiEmail);

  } catch (e) {
    console.error('Failed to fetch API status:', e);
  }
}

// Initial data fetch (REST)
async function fetchInitialData() {
  try {
    const resp = await fetch('/api/arbitrage');
    const data = await resp.json();
    arbitrageData = data;
    renderOpportunities();
    updateStats();
  } catch (e) {
    console.error('Error fetching initial data:', e);
  }
}

// Tab handling
function setupTabs() {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });
}

function switchTab(tabName) {
  currentTab = tabName;
  // Update button active state
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tabName);
  });
  // Hide all panels
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  // Show selected panel
  if (tabName === 'crypto') cryptoPanel.classList.add('active');
  else if (tabName === 'sports') sportsPanel.classList.add('active');
  else if (tabName === 'all') allPanel.classList.add('active');
  else if (tabName === 'status') statusPanel.classList.add('active');
  // Load status if needed
  if (tabName === 'status') fetchStatus();
  // Re-render opportunities for non-status tabs
  if (tabName !== 'status') renderOpportunities();
}

// Filters
function setupFilters() {
  refreshBtn.addEventListener('click', () => {
    fetchInitialData();
    animateRefreshButton();
  });
  minProfitInput.addEventListener('change', renderOpportunities);
  sortBySelect.addEventListener('change', renderOpportunities);
}

function animateRefreshButton() {
  const icon = refreshBtn.querySelector('.refresh-icon');
  icon.style.transform = 'rotate(360deg)';
  setTimeout(() => (icon.style.transform = 'rotate(0deg)'), 600);
}

// Rendering
function renderOpportunities() {
  const minProfit = currentTab === 'all' ? -100 : (parseFloat(minProfitInput.value) || 0);
  const sortBy = sortBySelect.value;

  let cryptoOps = arbitrageData.crypto.filter(o => parseFloat(o.profit) >= minProfit);
  cryptoOps = sortOpportunities(cryptoOps, sortBy);
  let sportsOps = arbitrageData.sports.filter(o => parseFloat(o.profit) >= minProfit);
  sportsOps = sortOpportunities(sportsOps, sortBy);
  const allOps = sortOpportunities([...cryptoOps, ...sportsOps], sortBy);

  // Crypto
  if (cryptoOps.length) {
    cryptoOpportunities.innerHTML = cryptoOps.map(renderCryptoCard).join('');
    cryptoOpportunities.style.display = 'grid';
    cryptoEmpty.classList.remove('visible');
  } else {
    cryptoOpportunities.style.display = 'none';
    cryptoEmpty.classList.add('visible');
  }
  // Sports
  if (sportsOps.length) {
    sportsOpportunities.innerHTML = sportsOps.map(renderSportsCard).join('');
    sportsOpportunities.style.display = 'grid';
    sportsEmpty.classList.remove('visible');
  } else {
    sportsOpportunities.style.display = 'none';
    sportsEmpty.classList.add('visible');
  }
  // All
  if (allOps.length) {
    allOpportunities.innerHTML = allOps.map(o => (o.type === 'crypto' ? renderCryptoCard(o) : renderSportsCard(o))).join('');
    allOpportunities.style.display = 'grid';
    allEmpty.classList.remove('visible');
  } else {
    allOpportunities.style.display = 'none';
    allEmpty.classList.add('visible');
  }

  // Update counters
  cryptoCountEl.textContent = cryptoOps.length;
  sportsCountEl.textContent = sportsOps.length;
  if (allCountEl) allCountEl.textContent = allOps.length;
}

function sortOpportunities(arr, mode) {
  if (mode === 'profit') return arr.sort((a, b) => parseFloat(b.profit) - parseFloat(a.profit));
  if (mode === 'time') return arr.sort((a, b) => b.timestamp - a.timestamp);
  return arr;
}

function renderCryptoCard(opp) {
  const betData = {
    type: 'crypto',
    buyExchange: opp.buyExchange,
    sellExchange: opp.sellExchange,
    buyPrice: opp.buyPrice,
    sellPrice: opp.sellPrice,
    profit: opp.profit
  };
  const coinName = opp.coin.charAt(0).toUpperCase() + opp.coin.slice(1);
  return `
    <div class="opportunity-card">
      <div class="opportunity-header">
        <div class="opportunity-title">${coinName}</div>
        <div class="profit-badge">+${opp.profit}%</div>
      </div>
      <div class="opportunity-details">
        <div class="detail-row"><span class="detail-label">Buy on</span> <span class="exchange-badge">${formatExchangeName(opp.buyExchange)}</span></div>
        <div class="detail-row"><span class="detail-label">Buy Price</span> <span class="price-display">$${formatPrice(opp.buyPrice)}</span></div>
        <div class="detail-row"><span class="detail-label">Sell on</span> <span class="exchange-badge">${formatExchangeName(opp.sellExchange)}</span></div>
        <div class="detail-row"><span class="detail-label">Sell Price</span> <span class="price-display">$${formatPrice(opp.sellPrice)}</span></div>
        ${opp.volume ? `<div class="detail-row"><span class="detail-label">24h Volume</span> <span class="detail-value">$${formatVolume(opp.volume)}</span></div>` : ''}
        <div class="detail-row"><button class="bet-button" data-opp='${JSON.stringify(betData)}'>Bet</button></div>
      </div>
    </div>`;
}

function renderSportsCard(opp) {
  const betData = {
    type: 'sports',
    event: opp.event,
    sport: opp.sport,
    outcomes: opp.outcomes,
    bookmakers: opp.bookmakers,
    stakes: opp.stakes,
    profit: opp.profit
  };
  const outcomesHtml = (opp.outcomes || []).map(outcome => {
    const bookmaker = opp.bookmakers ? opp.bookmakers[outcome] : '';
    const odds = opp.bestOdds ? opp.bestOdds[outcome] : '';
    const stake = opp.stakes ? opp.stakes[outcome] : '';
    return `<div class="detail-row"><span class="detail-label">${outcome}</span><div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.25rem;"><span class="bookmaker-badge">${bookmaker}</span><span class="detail-value">Odds: ${odds} | Stake: $${stake}</span></div></div>`;
  }).join('');
  return `
    <div class="opportunity-card">
      <div class="opportunity-header">
        <div class="opportunity-title">${opp.event}</div>
        <div class="profit-badge">+${opp.profit}%</div>
      </div>
      <div class="opportunity-details">
        <div class="detail-row"><span class="detail-label">Sport</span> <span class="detail-value">${formatSportName(opp.sport)}</span></div>
        ${outcomesHtml}
        ${opp.commence_time ? `<div class="detail-row"><span class="detail-label">Starts</span> <span class="detail-value">${formatTime(opp.commence_time)}</span></div>` : ''}
        <div class="detail-row"><button class="bet-button" data-opp='${JSON.stringify(betData)}'>Bet</button></div>
      </div>
    </div>`;
}

function updateStats() {
  const total = arbitrageData.totalOpportunities || (arbitrageData.crypto?.length + arbitrageData.sports?.length) || 0;
  totalOpportunitiesEl.textContent = total;
  if (arbitrageData.timestamp) {
    lastUpdateEl.textContent = new Date(arbitrageData.timestamp).toLocaleTimeString();
  }
}

// Utility formatters (already defined elsewhere in original file, re‑declared for safety)
function formatExchangeName(e) { return e.charAt(0).toUpperCase() + e.slice(1); }
function formatSportName(s) { return s.replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); }
function formatPrice(p) { return p >= 1 ? p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : p.toFixed(6); }
function formatVolume(v) { if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M'; if (v >= 1e3) return (v / 1e3).toFixed(2) + 'K'; return v.toFixed(2); }
function formatTime(ts) { const d = new Date(ts); const now = new Date(); const diff = d - now; if (diff < 0) return 'Started'; const h = Math.floor(diff / 3600000); const m = Math.floor((diff % 3600000) / 60000); if (h > 24) { const days = Math.floor(h / 24); return `In ${days}d ${h % 24}h`; } return h > 0 ? `In ${h}h ${m}m` : `In ${m}m`; }
