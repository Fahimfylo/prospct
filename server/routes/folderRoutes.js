const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const folderController = require("../controllers/folderController");

const router = express.Router();

router.post("/", authMiddleware, folderController.createFolder);
router.get("/", authMiddleware, folderController.getFolders);
router.delete("/:id", authMiddleware, folderController.deleteFolder);

module.exports = router;
