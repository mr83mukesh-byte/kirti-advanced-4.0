// Start the Discord bot and the Express dashboard API in one hosting container.
process.env.KIRTI_WITH_DASHBOARD = 'true';
await import('./index.js');
