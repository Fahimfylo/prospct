const { createClient } = require('redis');

const client = createClient({
    password: process.env.REDIS_PASSWORD,
    socket: {
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT)
    }
});

client.on('error', err => console.error('Redis Connection Error:', err));
client.on('connect', () => console.log('Redis Cloud Connected! 🚀'));

// Connect immediately
(async () => {
    await client.connect();
})();

module.exports = client;
