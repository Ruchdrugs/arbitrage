const fetch = require('node-fetch');
const config = require('../config/settings');

/**
 * PandaScore API Fetcher
 * Esports odds and statistics (LoL, CS2, Dota 2, etc.)
 * Free trial / limited free usage
 */
class PandaScoreFetcher {
    constructor() {
        this.cache = new Map();
        this.lastFetch = new Map();
        this.baseUrl = 'https://api.pandascore.co';
    }

    /**
     * Fetch esports matches with odds
     */
    async fetchMatches(game = 'lol') {
        const cacheKey = `pandascore_${game}`;
        const now = Date.now();

        // Check cache (60 second TTL)
        if (this.lastFetch.has(cacheKey) &&
            (now - this.lastFetch.get(cacheKey)) < 60000) {
            return this.cache.get(cacheKey) || [];
        }

        if (!config.pandaScoreApiKey) {
            console.log('⚠️ PandaScore API key not configured');
            return [];
        }

        try {
            console.log(`🔄 Fetching esports matches from PandaScore (${game})...`);

            // Fetch upcoming matches
            const url = `${this.baseUrl}/${game}/matches/upcoming?token=${config.pandaScoreApiKey}`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`PandaScore API error: ${response.status}`);
            }

            const matches = await response.json();

            // Transform to our standard format
            const events = this.transformMatches(matches, game);

            this.cache.set(cacheKey, events);
            this.lastFetch.set(cacheKey, now);

            console.log(`✅ Fetched ${events.length} ${game.toUpperCase()} matches from PandaScore`);
            return events;

        } catch (error) {
            console.error(`❌ PandaScore fetch error (${game}):`, error.message);
            return this.cache.get(cacheKey) || [];
        }
    }

    /**
     * Transform PandaScore data to our standard format
     */
    transformMatches(matches, game) {
        return matches.map(match => {
            const bookmakers = [];

            // PandaScore provides match winner odds
            if (match.betting && match.betting.length > 0) {
                for (const bet of match.betting) {
                    const bmData = {
                        key: bet.bookmaker || 'pandascore',
                        title: bet.bookmaker || 'PandaScore',
                        markets: []
                    };

                    // Match winner market
                    if (bet.type === 'winner' && bet.odds) {
                        const outcomes = [];

                        match.opponents.forEach((opponent, idx) => {
                            if (bet.odds[idx]) {
                                outcomes.push({
                                    name: opponent.opponent.name,
                                    price: bet.odds[idx]
                                });
                            }
                        });

                        if (outcomes.length > 0) {
                            bmData.markets.push({
                                key: 'h2h',
                                outcomes: outcomes
                            });
                        }
                    }

                    if (bmData.markets.length > 0) {
                        bookmakers.push(bmData);
                    }
                }
            }

            return {
                id: match.id,
                sport_key: `esports_${game}`,
                sport_title: `Esports ${game.toUpperCase()}`,
                commence_time: match.scheduled_at || match.begin_at,
                home_team: match.opponents?.[0]?.opponent?.name || 'Team 1',
                away_team: match.opponents?.[1]?.opponent?.name || 'Team 2',
                league: match.league?.name,
                tournament: match.tournament?.name,
                bookmakers: bookmakers,
                esports: true
            };
        });
    }

    /**
     * Get all esports data
     */
    async getData() {
        const games = ['lol', 'csgo', 'dota2', 'valorant'];
        const allMatches = [];

        for (const game of games) {
            const matches = await this.fetchMatches(game);
            allMatches.push(...matches);
            await this.delay(500); // Rate limiting
        }

        return {
            timestamp: Date.now(),
            matches: allMatches,
            source: 'pandascore'
        };
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

module.exports = new PandaScoreFetcher();
