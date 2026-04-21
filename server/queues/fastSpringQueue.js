const Queue = require('bull');
const fastSpringService = require('../services/fastSpringService');
const transactionService = require('../services/transactionService');
const FastSpringEvent = require('../models/FastSpringEvent');

const redisConfig = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD
};

let fastSpringQueue;

// Temporarily disabled to prevent Redis connection loop
// TODO: Re-enable when Redis issue is resolved
console.log('[FastSpring Queue] Queue disabled temporarily due to Redis connection issues');
fastSpringQueue = null;

/* Original queue initialization - disabled
try {
  fastSpringQueue = new Queue('fastspring-webhook-queue', {
    redis: redisConfig,
    defaultJobOptions: {
      removeOnComplete: 10,
      removeOnFail: 5
    }
  });

  fastSpringQueue.on('error', (err) => {
    console.error('[FastSpring Queue] Queue error:', err.message);
  });
} catch (err) {
  console.error('[FastSpring Queue] Failed to initialize queue:', err.message);
  console.log('[FastSpring Queue] Queue will not be available, but server will continue running');
  fastSpringQueue = null;
}

if (fastSpringQueue) {
  fastSpringQueue.process(async (job) => {
    const { event } = job.data;

    try {
      const processedEvent = await fastSpringService.processWebhookEvent(event);

      if (!processedEvent) {
          console.log(`[FastSpring Queue] Unhandled event type for ${event.id}`);
          return { success: false, reason: 'unhandled_event' };
      }

      // Update transaction status
      if (processedEvent.transactionId) {
        const transaction = await transactionService.updateTransactionStatus(
          processedEvent.transactionId,
          processedEvent.status,
          event.data
        );

        // Apply benefits if transaction is completed
        if (processedEvent.status === "COMPLETED" && transaction) {
          await transactionService.applyTransactionBenefits(
            transaction.userId,
            transaction
          );
        }

        // Sync subscription/user state for subscription events
        if (processedEvent.type === "SUBSCRIPTION" && transaction) {
          await transactionService.syncSubscriptionState(
            transaction.userId,
            processedEvent
          );
        }
      }

      return { success: true };
    } catch (error) {
      console.error(`[FastSpring Queue] Error processing event ${event.id || 'unknown'}:`, error);
      throw error; // Will trigger Bull's retry mechanism
    }
  });

  // For observability
  fastSpringQueue.on('failed', (job, err) => {
    console.error(`[FastSpring Queue] Job ${job.id} failed:`, err.message);
  });

  fastSpringQueue.on('completed', (job, result) => {
    console.log(`[FastSpring Queue] Job ${job.id} completed successfully`);
  });
} else {
  console.log('[FastSpring Queue] Queue not initialized - skipping job processor setup');
}
*/

module.exports = fastSpringQueue;
