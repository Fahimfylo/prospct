const express = require("express");
const transactionController = require("../controllers/transactionController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();


router.get("/", authMiddleware, transactionController.getAllTransactions);
router.get("/:transactionId", authMiddleware, transactionController.getTransactionById);
router.get("/find/search", authMiddleware, transactionController.searchTransactions);
router.get("/countTotalTransactions", authMiddleware, transactionController.countTotalTransactions);
router.post("/add", authMiddleware, transactionController.addTransaction);
router.put("/update/:transactionId", authMiddleware, transactionController.updateTransaction);
router.delete("/delete/:transactionId", authMiddleware, transactionController.deleteTransaction);
router.post("/delete", authMiddleware, transactionController.deleteAllTransactions);


module.exports = router;
