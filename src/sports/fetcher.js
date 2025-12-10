const fetch = require('node-fetch');
const config = require('../config/settings');
const apiSportsFetcher = require('./api-sports-fetcher');
const theSportsDBFetcher = require('./thesportsdb-fetcher');
const theRundownFetcher = require('./therundown-fetcher');
const pandaScoreFetcher = require('./pandascore-fetcher');

class SportsFetcher {
    constructor() {
        this.cache = new Map();
        this.lastFetch = new Map();
        this.creditsUsed = 0;
        this.lastError = null;
    }

    /**
     * Fetch odds for a specific sport from The Odds API
     */
    async fetchSportOdds(sport) {
        const now = Date.now();
        const cacheKey = `sport_${sport}`;

        // Check cache
        if (this.lastFetch.has(cacheKey) &&
            (now - this.lastFetch.get(cacheKey)) < config.sportsCacheDuration) {
            console.log(`📦 Using cached odds for ${sport}`);
            return this.cache.get(cacheKey);
        }

        // Check if we have API key
        if (!config.oddsApiKey) {
            console.warn('⚠️ No Odds API key configured. Set ODDS_API_KEY in .env file');
            return [];
        }

        try {
            console.log(`🔄 Fetching odds for ${sport}...`);

            const url = `https://api.the-odds-api.com/v4/sports/${sport}/odds/?` +
                `apiKey=${config.oddsApiKey}&` +
                `regions=${config.regions}&` +
                `markets=${config.markets}&` +
                `oddsFormat=decimal`;

            const response = await fetch(url);

            // Track API usage from response headers
            const remaining = response.headers.get('x-requests-remaining');
            const used = response.headers.get('x-requests-used');

            if (remaining) {
                console.log(`📊 Odds API Credits - Used: ${used}, Remaining: ${remaining}`);
                this.creditsUsed = parseInt(used) || 0;
            }

            if (!response.ok) {
                throw new Error(`Odds API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();

            // Cache the results
            this.cache.set(cacheKey, data);
            this.lastFetch.set(cacheKey, now);

            console.log(`✅ Fetched odds for ${data.length} ${sport} events`);
            this.lastError = null;
            return data;

        } catch (error) {
            console.error(`❌ Error fetching ${sport} odds:`, error.message);
            this.lastError = error.message;

            // Return cached data if available
            if (this.cache.has(cacheKey)) {
                console.log('📦 Returning stale cached data');
                return this.cache.get(cacheKey);
            }

            return [];
        }
    }

    /**
     * Fetch odds for all configured sports from multiple sources
     */
    async fetchAllOdds() {
        const allOdds = {};

        // Fetch from The Odds API
        for (const sport of config.sports) {
            const odds = await this.fetchSportOdds(sport);
            allOdds[sport] = odds;

            // Add small delay to avoid rate limiting
            await this.delay(500);
        }

        // Fetch from API-Sports (Football) if key is configured
        if (config.apiSportsKey) {
            try {
                const footballOdds = await apiSportsFetcher.fetchFootballOdds();
                if (footballOdds && footballOdds.length > 0) {
                    allOdds['soccer_api_sports'] = footballOdds;
                    console.log(`✅ Added ${footballOdds.length} football matches from API-Sports`);
                }
            } catch (error) {
                console.error('⚠️ API-Sports fetch failed:', error.message);
            }
        }

        // Fetch from TheRundown if key is configured
        if (config.theRundownApiKey) {
            try {
                const rundownData = await theRundownFetcher.getData();
                if (rundownData.events && rundownData.events.length > 0) {
                    allOdds['therundown_all'] = rundownData.events;
                    console.log(`✅ Added ${rundownData.events.length} events from TheRundown`);
                }
            } catch (error) {
                console.error('⚠️ TheRundown fetch failed:', error.message);
            }
        }

        // Fetch from PandaScore (Esports) if key is configured
        if (config.pandaScoreApiKey) {
            try {
                const esportsData = await pandaScoreFetcher.getData();
                if (esportsData.matches && esportsData.matches.length > 0) {
                    allOdds['esports_all'] = esportsData.matches;
                    console.log(`✅ Added ${esportsData.matches.length} esports matches from PandaScore`);
                }
            } catch (error) {
                console.error('⚠️ PandaScore fetch failed:', error.message);
            }
        }

        return allOdds;
    }

    /**
     * Get formatted sports odds data for frontend
     */
    async getData() {
        const odds = await this.fetchAllOdds();

        return {
            timestamp: Date.now(),
            creditsUsed: this.creditsUsed,
            odds: odds
        };
    }

    /**
     * Utility delay function
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Get list of available sports
     */
    async getAvailableSports() {
        if (!config.oddsApiKey) {
            return config.sports.map(key => ({ key, title: this.formatSportName(key) }));
        }

        try {
            const url = `https://api.the-odds-api.com/v4/sports/?apiKey=${config.oddsApiKey}`;
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const sports = await response.json();
            return sports.filter(s => s.active);

        } catch (error) {
            console.error('Error fetching available sports:', error.message);
            return config.sports.map(key => ({ key, title: this.formatSportName(key) }));
        }
    }

    /**
     * Format sport key to readable name
     */
    formatSportName(sportKey) {
        return sportKey
            .replace(/_/g, ' ')
            .replace(/\b\w/g, l => l.toUpperCase());
    }
}

module.exports = new SportsFetcher();
