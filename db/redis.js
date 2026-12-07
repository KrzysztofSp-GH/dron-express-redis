require('dotenv').config({ quiet: true });
const Redis = require('ioredis');

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

redis.on('error', (err) => {
    console.error('Błąd połączenia z Redis:', err.message);
});

module.exports = redis;
