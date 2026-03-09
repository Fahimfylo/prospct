const crypto = require("crypto");
const axios = require("axios");

const FASTSPRING_API_KEY = process.env.FASTSPRING_API_KEY;
const FASTSPRING_USERNAME = process.env.FASTSPRING_USERNAME;
const FASTSPRING_API_URL = "https://api.fastspring.com";
const FASTSPRING_STORE_ID = process.env.FASTSPRING_STORE_ID;
const FASTSPRING_WEBHOOK_SECRET = process.env.FASTSPRING_WEBHOOK_SECRET;

const fastSpringService = {
  /**
   * Create a Fast Spring checkout session
   */
  createCheckoutSession: async (orderId, items, userEmail, returnUrl) => {
    try {
      // Prepare order data for Fast Spring
      const orderData = {
        id: orderId,
        language: "en",
        email: userEmail,
        items: items.map((item) => ({
          product: item.productId || `${FASTSPRING_STORE_ID}_${item.name}`,
          quantity: item.quantity || 1,
          sku: item.sku || item.name,
        })),
        customerId: orderId,
        return: returnUrl || `${process.env.FRONTEND_URL}/billing/success`,
      };

      // Create authorization header
      const auth = Buffer.from(
        `${FASTSPRING_USERNAME}:${FASTSPRING_API_KEY}`
      ).toString("base64");

      // Send request to Fast Spring API
      const response = await axios.post(
        `${FASTSPRING_API_URL}/order`,
        orderData,
        {
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.data && response.data.id) {
        // Return Fast Spring checkout URL
        const checkoutUrl = `https://fastspring.com/?product=${FASTSPRING_STORE_ID}&order=${response.data.id}`;
        return {
          orderId: response.data.id,
          checkoutUrl,
        };
      }

      throw new Error("Failed to create Fast Spring order");
    } catch (error) {
      console.error("Fast Spring Create Session Error:", error.message);
      throw new Error(
        `Fast Spring checkout failed: ${error.response?.data?.message || error.message}`
      );
    }
  },

  /**
   * Validate Fast Spring webhook signature
   */
  validateWebhookSignature: (signature, body, secret = FASTSPRING_WEBHOOK_SECRET) => {
    try {
      // Compute HMAC SHA256
      const computedSignature = crypto
        .createHmac("sha256", secret)
        .update(body)
        .digest("hex");

      return signature === computedSignature;
    } catch (error) {
      console.error("Signature validation error:", error);
      return false;
    }
  },

  /**
   * Process Fast Spring webhook events
   */
  processWebhookEvent: async (event) => {
    try {
      const eventType = event.type;
      const eventData = event.data;

      console.log(`Processing Fast Spring event: ${eventType}`);

      switch (eventType) {
        case "order.completed":
          return {
            status: "COMPLETED",
            transactionId: eventData.id,
            orderId: eventData.id,
            amount: eventData.total,
            email: eventData.email,
            currency: eventData.currency || "USD",
            metadata: eventData,
          };

        case "order.payment.succeeded":
          return {
            status: "COMPLETED",
            transactionId: eventData.orderId,
            orderId: eventData.orderId,
            amount: eventData.amount,
            email: eventData.email,
            currency: eventData.currency || "USD",
            metadata: eventData,
          };

        case "order.payment.failed":
          return {
            status: "FAILED",
            transactionId: eventData.orderId,
            orderId: eventData.orderId,
            amount: eventData.amount,
            email: eventData.email,
            currency: eventData.currency || "USD",
            metadata: eventData,
          };

        case "subscription.activated":
          return {
            status: "COMPLETED",
            transactionId: eventData.id,
            orderId: eventData.id,
            subscriptionId: eventData.id,
            type: "SUBSCRIPTION",
            email: eventData.email,
            metadata: eventData,
          };

        case "subscription.deactivated":
          return {
            status: "CANCELLED",
            transactionId: eventData.id,
            subscriptionId: eventData.id,
            type: "SUBSCRIPTION",
            metadata: eventData,
          };

        default:
          console.log(`Unhandled event type: ${eventType}`);
          return null;
      }
    } catch (error) {
      console.error("Error processing webhook event:", error);
      throw error;
    }
  },

  /**
   * Get order details from Fast Spring
   */
  getOrderDetails: async (orderId) => {
    try {
      const auth = Buffer.from(
        `${FASTSPRING_USERNAME}:${FASTSPRING_API_KEY}`
      ).toString("base64");

      const response = await axios.get(`${FASTSPRING_API_URL}/order/${orderId}`, {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      });

      return response.data;
    } catch (error) {
      console.error("Failed to get order details:", error.message);
      throw error;
    }
  },

  /**
   * Refund an order
   */
  refundOrder: async (orderId, reason = "Customer Request") => {
    try {
      const auth = Buffer.from(
        `${FASTSPRING_USERNAME}:${FASTSPRING_API_KEY}`
      ).toString("base64");

      const response = await axios.post(
        `${FASTSPRING_API_URL}/order/${orderId}/refund`,
        { reason },
        {
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/json",
          },
        }
      );

      return response.data;
    } catch (error) {
      console.error("Fast Spring refund error:", error.message);
      throw error;
    }
  },
};

module.exports = fastSpringService;
