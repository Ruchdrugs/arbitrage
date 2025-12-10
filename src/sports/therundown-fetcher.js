const fetch = require('node-fetch');
const config = require('../config/settings');

/**
 * TheRundown API Fetcher
 * Real-time odds, scores, and stats
 * Free tier with limited usage
 */
class TheRundownFetcher {
    constructor() {
        this.cache = new Map();
        this.lastFetch = new Map();
        this.baseUrl = 'https://therundown-therundown-v1.p.rapidapi.com';
    }

    /**
     * Fetch odds for a specific sport
     */
    async fetchSportOdds(sport) {
        const cacheKey = `rundown_${sport}`;
        const now = Date.now();

        // Check cache (60 second TTL)
        if (this.lastFetch.has(cacheKey) &&
            (now - this.lastFetch.get(cacheKey)) < 60000) {
            return this.cache.get(cacheKey) || [];
        }

        if (!config.theRundownApiKey) {
            console.log('⚠️ TheRundown API key not configured');
            return [];
        }

        try {
            console.log(`🔄 Fetching odds from TheRundown (${sport})...`);

            // TheRundown uses RapidAPI
            const url = `${this.baseUrl}/sports/${this.mapSportId(sport)}/events`;

            const response = await fetch(url, {
                headers: {
                    'X-RapidAPI-Key': config.theRundownApiKey,
                    'X-RapidAPI-Host': 'therundown-therundown-v1.p.rapidapi.com'
                }
            });

            if (!response.ok) {
                throw new Error(`TheRundown API error: ${response.status}`);
            }

            const data = await response.json();

            // Transform to our standard format
            const events = this.transformEvents(data.events || []);

            this.cache.set(cacheKey, events);
            this.lastFetch.set(cacheKey, now);

            console.log(`✅ Fetched ${events.length} events from TheRundown (${sport})`);
            return events;

        } catch (error) {
            console.error(`❌ TheRundown fetch error (${sport}):`, error.message);
            return this.cache.get(cacheKey) || [];
        }
    }

    /**
     * Map our sport names to TheRundown sport IDs
     */
    mapSportId(sport) {
        const mapping = {
            'soccer': '1',
            'basketball': '2',
            'football': '3',
            'hockey': '4',
            'baseball': '5',
            'mma': '9'
        };
        return mapping[sport] || '2'; // Default to basketball
    }

    /**
     * Transform TheRundown data to our standard format
     */
    transformEvents(rawEvents) {
        return rawEvents.map(event => {
            const bookmakers = [];

            // Process lines (odds from different bookmakers)
            if (event.lines && Array.isArray(event.lines)) {
                for (const bookmaker of event.lines) {
                    const bmData = {
                        key: bookmaker.affiliate_id?.toString() || bookmaker.book_id?.toString(),
                        title: bookmaker.book_name || 'Unknown',
                        markets: []
                    };

                    // Moneyline (h2h)
                    if (bookmaker.moneyline) {
                        bmData.markets.push({
                            key: 'h2h',
                            outcomes: [
                                {
                                    name: event.teams_normalized?.[0]?.name || event.teams?.[0],
                                    price: this.convertAmericanToDecimal(bookmaker.moneyline.home)
                                },
                                {
                                    name: event.teams_normalized?.[1]?.name || event.teams?.[1],
                                    price: this.convertAmericanToDecimal(bookmaker.moneyline.away)
                                }
                            ]
                        });
                    }

                    // Spreads
                    if (bookmaker.spread) {
                        bmData.markets.push({
                            key: 'spreads',
                            outcomes: [
                                {
                                    name: event.teams_normalized?.[0]?.name || event.teams?.[0],
                                    price: this.convertAmericanToDecimal(bookmaker.spread.home),
                                    point: bookmaker.spread.point_home
                                },
                                {
                                    name: event.teams_normalized?.[1]?.name || event.teams?.[1],
                                    price: this.convertAmericanToDecimal(bookmaker.spread.away),
                                    point: bookmaker.spread.point_away
                                }
                            ]
                        });
                    }

                    // Totals
                    if (bookmaker.total) {
                        bmData.markets.push({
                            key: 'totals',
                            outcomes: [
                                {
                                    name: 'Over',
                                    price: this.convertAmericanToDecimal(bookmaker.total.over),
                                    point: bookmaker.total.total
                                },
                                {
                                    name: 'Under',
                                    price: this.convertAmericanToDecimal(bookmaker.total.under),
                                    point: bookmaker.total.total
                                }
                            ]
                        });
                    }

                    if (bmData.markets.length > 0) {
                        bookmakers.push(bmData);
                    }
                }
            }

            return {
                id: event.event_id,
                sport_key: event.sport_id,
                sport_title: event.sport,
                commence_time: event.event_date,
                home_team: event.teams_normalized?.[0]?.name || event.teams?.[0],
                away_team: event.teams_normalized?.[1]?.name || event.teams?.[1],
                bookmakers: bookmakers
            };
        }).filter(e => e.bookmakers.length > 0);
    }

    /**
     * Convert American odds to Decimal odds
     */
    convertAmericanToDecimal(americanOdds) {
        if (!americanOdds) return 1.0;

        const odds = parseFloat(americanOdds);
        if (odds > 0) {
            return (odds / 100) + 1;
        } else {
            return (100 / Math.abs(odds)) + 1;
        }
    }

    /**
     * Get all sports data
     */
    async getData() {
        const sports = ['basketball', 'football', 'soccer', 'mma'];
        const allEvents = [];

        for (const sport of sports) {
            const events = await this.fetchSportOdds(sport);
            allEvents.push(...events);
            await this.delay(500); // Rate limiting
        }

        return {
            timestamp: Date.now(),
            events: allEvents,
            source: 'therundown'
        };
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

module.exports = new TheRundownFetcher();
