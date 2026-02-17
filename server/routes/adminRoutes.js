const express = require("express");
const adminController = require("../controllers/adminController");
const planController = require("../controllers/planController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();


router.get("/", authMiddleware, adminController.getAllAdmins);
router.get("/search", authMiddleware, adminController.getAdminBySearch);
router.post("/addAdmin", authMiddleware, adminController.addAdmin);
router.post("/delete", authMiddleware, adminController.deleteAllAdmins);
router.delete("/delete/:adminId", authMiddleware, adminController.deleteAdmin);
router.put("/update/:adminId", authMiddleware, adminController.updateAdmin);



module.exports = router;
