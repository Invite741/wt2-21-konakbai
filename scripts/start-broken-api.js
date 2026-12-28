// Starts a second copy of the server with a wrong external API address, to show 502 in Postman.
process.env.PORT = process.env.BROKEN_API_PORT || '3001';
process.env.NAGER_BASE_URL = 'http://127.0.0.1:9';

await import('../server.js');
