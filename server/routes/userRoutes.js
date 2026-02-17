const express = require("express");
const userController = require("../controllers/userController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authMiddleware, userController.getAllUsers);
router.get("/countTotalUsers", authMiddleware, userController.countTotalUsers);
router.get("/search", authMiddleware, userController.getUserBySearch);
router.post("/addUser", authMiddleware, userController.addUser);
router.post("/delete", authMiddleware, userController.deleteAllUsers);
router.delete("/delete/:userId", authMiddleware, userController.deleteUser);
router.put("/update/:userId", authMiddleware, userController.updateUser);
router.put("/update", authMiddleware, userController.updateUserWithField);
router.patch("/:userId/isBlocked", authMiddleware, userController.toggleIsBlocked);




module.exports = router;
