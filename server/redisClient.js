const { createClient } = require('redis');

let client = null;
let hasGivenUp = false;

const createRedisClient = () => {
    const newClient = createClient({
        password: process.env.REDIS_PASSWORD,
        socket: {
            host: process.env.REDIS_HOST,
            port: parseInt(process.env.REDIS_PORT),
            reconnectStrategy: (retries) => {
                if (retries > 5) {
                    console.error(`Redis: Too many reconnection attempts (${retries}), extending delay`);
                    hasGivenUp = true;
                    // Reset hasGivenUp after a long cooldown so it can try again later
                    setTimeout(() => { hasGivenUp = false; }, 60000);
                    return Math.min(retries * 200, 10000);
                }
                const delay = Math.min(retries * 100, 2000);
                console.log(`Redis: Reconnecting in ${delay}ms... (attempt ${retries})`);
                return delay;
            }
        }
    });

    newClient.on('error', err => {
        if (!err.message.includes('max number of clients')) {
            console.error('Redis Connection Error:', err.message);
        }
    });

    newClient.on('connect', () => {
        console.log('Redis Cloud Connected! 🚀');
        hasGivenUp = false;
    });

    newClient.on('reconnecting', () => {
        console.log('Redis: Reconnecting...');
    });

    newClient.on('disconnect', () => {
        console.log('Redis: Disconnected');
    });

    return newClient;
};

client = createRedisClient();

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

// Export a safe client that handles failures
const safeClient = {
    get: async (...args) => {
        if (!client.isOpen || hasGivenUp) return null;
        try {
            return await client.get(...args);
        } catch (err) {
            console.error('Redis get error:', err.message);
            return null;
        }
    },
    set: async (...args) => {
        if (!client.isOpen || hasGivenUp) return;
        try {
            return await client.set(...args);
        } catch (err) {
            console.error('Redis set error:', err.message);
        }
    },
    keys: async (...args) => {
        if (!client.isOpen || hasGivenUp) return [];
        try {
            return await client.keys(...args);
        } catch (err) {
            console.error('Redis keys error:', err.message);
            return [];
        }
    },
    del: async (...args) => {
        if (!client.isOpen || hasGivenUp) return;
        try {
            return await client.del(...args);
        } catch (err) {
            console.error('Redis del error:', err.message);
        }
    },
    isOpen: () => client.isOpen && !hasGivenUp,
    connect: () => client.connect(),
    on: (...args) => client.on(...args),
    disconnect: () => client.disconnect()
};

module.exports = safeClient;
