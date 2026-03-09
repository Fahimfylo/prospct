const mongoose = require("mongoose");
const Transaction = require("../models/Transaction");
const User = require("../models/User");
require("dotenv").config({ path: '../.env' }); // Ensure dotenv points to the correct place

const createTestTransaction = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI|| 'mongodb://RafshanAdmin:1234@75.119.131.143:27017/prospct?authSource=admin');
        
        // Find a valid user to attach this test to
        const user = await User.findOne({});
        if (!user) {
            console.error("No users found to attach transaction to.");
            process.exit(1);
        }

        const newTx = new Transaction({
            userId: user._id,
            type: "CREDIT_PURCHASE",
            status: "PENDING",
            totalAmount: 15,
            items: [{
                credit: {
                    name: "Test Credits",
                    quantity: 50,
                    packagePrice: 15
                }
            }],
            paymentGateway: {
                name: "HELEKET"
            }
        });

        await newTx.save();

        console.log("\n==============================================");
        console.log("✅ Successfully created a FRESH Pending Transaction!");
        console.log("==============================================");
        console.log("Use this ID to test your Heleket Webhook:");
        console.log(`\nnode scripts/simulateHeleketIPN.js ${newTx._id} 15.00`);
        console.log("\n==============================================\n");

        await mongoose.connection.close();
    } catch (err) {
        console.error("Error creating test transaction:", err);
    }
};

createTestTransaction();
