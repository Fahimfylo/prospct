const { client } = require("../config/db");

const db = client.db();
const usersCollection = db.collection("users");

/**
 * Reset ONLY freeBalance credits to daily defaults.
 * purchasedBalance remains untouched to preserve paid credits.
 */
async function resetFreeCredits() {
  try {
    // Use $set to reset freeBalance only, preserving purchasedBalance
    const result = await usersCollection.updateMany(
      {},
      {
        $set: {
          "credits.emailCredits.freeBalance": 100,
          "credits.phoneCredits.freeBalance": 30,
          "credits.verificationCredits.freeBalance": 50,
          "credits.exportCredits.freeBalance": 0,
        },
      }
    );
    console.log(`${result.modifiedCount} users had their free credits reset.`);
    console.log(`purchasedBalance values were preserved for all users.`);
  } catch (error) {
    console.error("Error resetting free credits:", error);
  } finally {
    await client.close();
  }
}

resetFreeCredits();
