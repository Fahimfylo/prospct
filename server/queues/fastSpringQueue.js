const Queue = require('bull');
const fastSpringService = require('../services/fastSpringService');
const transactionService = require('../services/transactionService');
const FastSpringEvent = require('../models/FastSpringEvent');

const redisConfig = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD
};

const fastSpringQueue = new Queue('fastspring-webhook-queue', {
  redis: redisConfig
});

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

    // Mark event as processed (idempotency record)
    if (event.id) {
      await FastSpringEvent.create({
        eventId: event.id,
        eventType: event.type,
      });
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

module.exports = fastSpringQueue;
