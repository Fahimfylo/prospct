const { createClient } = require('redis');

const client = createClient({
    password: process.env.REDIS_PASSWORD,
    socket: {
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT),
        reconnectStrategy: (retries) => {
            if (retries > 10) {
                console.error('Redis: Too many reconnection attempts, giving up');
                return new Error('Too many reconnection attempts');
            }
            const delay = Math.min(retries * 100, 3000);
            console.log(`Redis: Reconnecting in ${delay}ms...`);
            return delay;
        }
    }
});

client.on('error', err => {
    console.error('Redis Connection Error:', err.message);
});

client.on('connect', () => {
    console.log('Redis Cloud Connected! 🚀');
});

client.on('reconnecting', () => {
    console.log('Redis: Reconnecting...');
});

client.on('disconnect', () => {
    console.log('Redis: Disconnected');
});

// Connect with retry logic
let isConnecting = false;

const connectWithRetry = async () => {
    if (isConnecting || client.isOpen) {
        return;
    }

    isConnecting = true;
    try {
        await client.connect();
        console.log('Redis: Connection successful');
    } catch (err) {
        console.error('Redis: Initial connection failed:', err.message);
        console.log('Redis: Server will continue running, but caching and queues will not work');
        // Don't throw - let server continue
    } finally {
        isConnecting = false;
    }
};

// Connect asynchronously - don't block server startup
connectWithRetry();

module.exports = client;
