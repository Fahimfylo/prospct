const axios = require("axios");
const crypto = require("crypto");
require("dotenv").config();

const HELEKET_API_KEY = process.env.HELEKET_API_KEY;
const BACKEND_URL = process.env.BACKEND_URL;

const simulateIPN = async (orderId, amount) => {
  const payload = {
    order_id: orderId,
    status: "paid",
    payment_amount: amount,
    uuid: "test-uuid-12345",
    txid: "test-txid-67890",
    currency: "USD"
  };

  // 1. Generate Signature
  const jsonString = JSON.stringify(payload);
  const base64Data = Buffer.from(jsonString).toString("base64");
  const sign = crypto
    .createHash("md5")
    .update(base64Data + HELEKET_API_KEY)
    .digest("hex");

  console.log("--- Simulating Heleket IPN ---");
  console.log("Target URL:", `${BACKEND_URL}/api/payment/heleket/ipn`);
  console.log("Payload:", payload);
  console.log("Generated Signature:", sign);

  try {
    const response = await axios.post(
      `${BACKEND_URL}/api/payment/heleket/ipn`,
      payload,
      {
        headers: {
          "Content-Type": "application/json",
          "x-heleket-signature": sign
        }
      }
    );

    console.log("Server Response:", response.status, response.data);
  } catch (err) {
    console.error("IPN Simulation Failed:", err.response?.status, err.response?.data || err.message);
  }
};

// Replace with a valid Transaction _id from your database for a real test
const testOrderId = process.argv[2] || "67c9636688b7762699e4f217"; 
const testAmount = process.argv[3] || "15.00";

simulateIPN(testOrderId, testAmount);
