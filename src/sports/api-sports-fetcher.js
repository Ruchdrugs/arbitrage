const fetch = require('node-fetch');
const config = require('../config/settings');

/**
 * API-Sports Fetcher
 * Free tier: 100 requests/day per sport
 * Supports multiple sports with dedicated endpoints
 */
class APISportsFetcher {
    constructor() {
        this.cache = new Map();
        this.lastFetch = new Map();
        this.baseUrl = 'https://v3.football.api-sports.io';
        this.requestCount = 0;
    }

    /**
     * Fetch football/soccer odds from API-Football
     */
    async fetchFootballOdds() {
        const now = Date.now();
        const cacheKey = 'football_odds';

        // Check cache (60 second TTL)
        if (this.lastFetch.has(cacheKey) &&
            (now - this.lastFetch.get(cacheKey)) < 60000) {
            console.log('📦 Using cached API-Sports football odds');
            return this.cache.get(cacheKey) || [];
        }

        // Check if we have API key
        if (!config.apiSportsKey) {
            console.log('⚠️ No API-Sports key configured');
            return [];
        }

        try {
            console.log('🔄 Fetching odds from API-Sports (Football)...');

            // Get today's fixtures with odds
            const today = new Date().toISOString().split('T')[0];
            const url = `${this.baseUrl}/odds?date=${today}`;

            const response = await fetch(url, {
                headers: {
                    'x-rapidapi-key': config.apiSportsKey,
                    'x-rapidapi-host': 'v3.football.api-sports.io'
                }
            });

            if (!response.ok) {
                throw new Error(`API-Sports error: ${response.status}`);
            }

            const data = await response.json();
            this.requestCount++;

            console.log(`✅ Fetched ${data.results || 0} football matches with odds`);
            console.log(`📊 API-Sports requests today: ${this.requestCount}/100`);

            // Transform to our standard format
            const odds = this.transformFootballOdds(data.response || []);

            // Cache the results
            this.cache.set(cacheKey, odds);
            this.lastFetch.set(cacheKey, now);

            return odds;

        } catch (error) {
            console.error('❌ Error fetching API-Sports football odds:', error.message);
            return this.cache.get(cacheKey) || [];
        }
    }

    /**
     * Transform API-Sports data to our standard format
     */
    transformFootballOdds(rawData) {
        const transformed = [];

        for (const match of rawData) {
            if (!match.bookmakers || match.bookmakers.length === 0) continue;

            const event = {
                id: match.fixture?.id,
                sport_key: 'soccer_api_sports',
                sport_title: 'Soccer',
                commence_time: match.fixture?.timestamp ?
                    new Date(match.fixture.timestamp * 1000).toISOString() : null,
                home_team: match.teams?.home?.name,
                away_team: match.teams?.away?.name,
                bookmakers: []
            };

            // Process each bookmaker
            for (const bookmaker of match.bookmakers) {
                const bmData = {
                    key: bookmaker.id?.toString(),
                    title: bookmaker.name,
                    markets: []
                };

                // Process bets (markets)
                for (const bet of bookmaker.bets || []) {
                    // Match Winner (h2h)
                    if (bet.id === 1) {
                        bmData.markets.push({
                            key: 'h2h',
                            outcomes: bet.values.map(value => ({
                                name: value.value,
                                price: parseFloat(value.odd) || 1.0
                            }))
                        });
                    }

                    // Over/Under (totals)
                    if (bet.id === 5) {
                        bmData.markets.push({
                            key: 'totals',
                            outcomes: bet.values.map(value => ({
                                name: value.value,
                                price: parseFloat(value.odd) || 1.0
                            }))
                        });
                    }
                }

                if (bmData.markets.length > 0) {
                    event.bookmakers.push(bmData);
                }
            }

            if (event.bookmakers.length > 0) {
                transformed.push(event);
            }
        }

        return transformed;
    }

    /**
     * Get available football leagues
     */
    async getLeagues() {
        if (!config.apiSportsKey) return [];

        try {
            const url = `${this.baseUrl}/leagues`;
            const response = await fetch(url, {
                headers: {
                    'x-rapidapi-key': config.apiSportsKey,
                    'x-rapidapi-host': 'v3.football.api-sports.io'
                }
            });

            if (!response.ok) throw new Error(`API error: ${response.status}`);

            const data = await response.json();
            return data.response || [];
        } catch (error) {
            console.error('Error fetching leagues:', error.message);
            return [];
        }
    }
}

module.exports = new APISportsFetcher();
