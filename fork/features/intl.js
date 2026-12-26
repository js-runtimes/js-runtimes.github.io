const price = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(1234.5);
const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 11, 26)));
console.log('result ' + (/^1\.234,50\s€$/.test(price) && day === 'December 26, 2026'));
