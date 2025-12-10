const fetch = require('node-fetch');

async function debugPolymarket() {
    try {
        console.log('Fetching from Polymarket Gamma API...');
        const url = 'https://gamma-api.polymarket.com/markets?closed=false&limit=5';
        const response = await fetch(url);

        if (!response.ok) {
            console.error('Response not OK:', response.status);
            return;
        }

        const data = await response.json();
        console.log('Response type:', Array.isArray(data) ? 'Array' : typeof data);

        if (Array.isArray(data) && data.length > 0) {
            console.log('First market sample:');
            console.log(JSON.stringify(data[0], null, 2));

            const market = data[0];
            const yesPrice = market.outcomePrices ? parseFloat(market.outcomePrices[0]) : null;
            console.log('Parsed Yes Price:', yesPrice);
            console.log('Active:', market.active);
        } else {
            console.log('Empty response or not an array');
        }

    } catch (error) {
        console.error('Error:', error);
    }
}

debugPolymarket();
