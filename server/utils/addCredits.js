const { client } = require("../config/db");

const db = client.db();
const usersCollection = db.collection("users");

/**
 * Reset credits to daily defaults.
 */
async function resetFreeCredits() {
  try {
    const result = await usersCollection.updateMany(
      {},
      {
        $set: {
          "credits.emailCredits.current": 100,
          "credits.phoneCredits.current": 30,
          "credits.verificationCredits.current": 50,
          "credits.exportCredits.current": 50,
        },
      }
    );
    console.log(`${result.modifiedCount} users had their credits reset.`);
  } catch (error) {
    console.error("Error resetting credits:", error);
  } finally {
    await client.close();
  }
}

resetFreeCredits();
