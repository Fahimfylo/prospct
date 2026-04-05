const express = require("express");
const userController = require("../controllers/userController");
const authMiddleware = require("../middleware/authMiddleware");
const { imageUpload } = require("../config/multerConfig");

const router = express.Router();

router.get("/me", authMiddleware, userController.getCurrentUser);
router.get("/", authMiddleware, userController.getAllUsers);
router.get("/countTotalUsers", authMiddleware, userController.countTotalUsers);
router.get("/search", authMiddleware, userController.getUserBySearch);
router.get("/:userId", authMiddleware, userController.getUserById);
router.post("/addUser", authMiddleware, userController.addUser);
router.post("/delete", authMiddleware, userController.deleteAllUsers);
router.delete("/delete/:userId", authMiddleware, userController.deleteUser);
router.put("/update/:userId", authMiddleware, userController.updateUser);
router.put("/update", authMiddleware, userController.updateUserWithField);
router.post(
  "/upload-profile-picture",
  authMiddleware,
  imageUpload.single("photo"),
  userController.uploadProfilePicture,
);
router.patch("/:userId/isBlocked", authMiddleware, userController.toggleIsBlocked);




module.exports = router;
