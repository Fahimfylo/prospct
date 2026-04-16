const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const workspaceContextMiddleware = require("../middleware/workspaceContextMiddleware");
const savedController = require("../controllers/savedController");

const router = express.Router();

router.get("/list", authMiddleware, workspaceContextMiddleware, savedController.getList);
router.post("/add", authMiddleware, workspaceContextMiddleware, savedController.addSavedItems);
router.delete("/", authMiddleware, workspaceContextMiddleware, savedController.deleteSavedItems);

module.exports = router;
