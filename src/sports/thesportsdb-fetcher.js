const fetch = require('node-fetch');

/**
 * TheSportsDB Fetcher
 * 100% Free, no API key required
 * Good for team/player stats, schedules, but NO betting odds
 * Useful for enriching event data with team info and stats
 */
class TheSportsDBFetcher {
    constructor() {
        this.cache = new Map();
        this.lastFetch = new Map();
        this.baseUrl = 'https://www.thesportsdb.com/api/v1/json/3';
    }

    /**
     * Fetch upcoming events for a league
     */
    async fetchUpcomingEvents(leagueId) {
        const now = Date.now();
        const cacheKey = `events_${leagueId}`;

        // Check cache
        if (this.lastFetch.has(cacheKey) &&
            (now - this.lastFetch.get(cacheKey)) < 300000) { // 5 min cache
            return this.cache.get(cacheKey) || [];
        }

        try {
            const url = `${this.baseUrl}/eventsnextleague.php?id=${leagueId}`;
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`TheSportsDB error: ${response.status}`);
            }

            const data = await response.json();
            const events = data.events || [];

            // Cache the results
            this.cache.set(cacheKey, events);
            this.lastFetch.set(cacheKey, now);

            return events;

        } catch (error) {
            console.error('❌ Error fetching TheSportsDB events:', error.message);
            return this.cache.get(cacheKey) || [];
        }
    }

    /**
     * Fetch team details
     */
    async fetchTeamDetails(teamId) {
        const cacheKey = `team_${teamId}`;

        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        try {
            const url = `${this.baseUrl}/lookupteam.php?id=${teamId}`;
            const response = await fetch(url);

            if (!response.ok) throw new Error(`API error: ${response.status}`);

            const data = await response.json();
            const team = data.teams?.[0];

            if (team) {
                this.cache.set(cacheKey, team);
            }

            return team;

        } catch (error) {
            console.error('Error fetching team details:', error.message);
            return null;
        }
    }

    /**
     * Get popular league IDs
     */
    getPopularLeagues() {
        return {
            epl: '4328',           // English Premier League
            laliga: '4335',        // Spanish La Liga
            bundesliga: '4331',    // German Bundesliga
            serieA: '4332',        // Italian Serie A
            ligue1: '4334',        // French Ligue 1
            ucl: '4480',           // UEFA Champions League
            nba: '4387',           // NBA
            nfl: '4391',           // NFL
            nhl: '4380',           // NHL
        };
    }

    /**
     * Enrich event data with team statistics
     */
    async enrichEventData(events) {
        const enriched = [];

        for (const event of events) {
            const enrichedEvent = { ...event };

            // Fetch team details if available
            if (event.idHomeTeam) {
                const homeTeam = await this.fetchTeamDetails(event.idHomeTeam);
                if (homeTeam) {
                    enrichedEvent.homeTeamDetails = {
                        name: homeTeam.strTeam,
                        badge: homeTeam.strTeamBadge,
                        stadium: homeTeam.strStadium,
                        formed: homeTeam.intFormedYear
                    };
                }
            }

            if (event.idAwayTeam) {
                const awayTeam = await this.fetchTeamDetails(event.idAwayTeam);
                if (awayTeam) {
                    enrichedEvent.awayTeamDetails = {
                        name: awayTeam.strTeam,
                        badge: awayTeam.strTeamBadge,
                        stadium: awayTeam.strStadium,
                        formed: awayTeam.intFormedYear
                    };
                }
            }

            enriched.push(enrichedEvent);
        }

        return enriched;
    }
}

module.exports = new TheSportsDBFetcher();
