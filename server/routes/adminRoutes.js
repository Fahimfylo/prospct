const express = require("express");
const adminController = require("../controllers/adminController");
const planController = require("../controllers/planController");
const adminMiddleware = require("../middleware/adminMiddleware");

const router = express.Router();


router.get("/", adminMiddleware, adminController.getAllAdmins);
router.get("/search", adminMiddleware, adminController.getAdminBySearch);
router.get("/:adminId", adminMiddleware, adminController.getAdminById);
router.post("/addAdmin", adminMiddleware, adminController.addAdmin);
router.post("/delete", adminMiddleware, adminController.deleteAllAdmins);
router.delete("/delete/:adminId", adminMiddleware, adminController.deleteAdmin);
router.put("/update/:adminId", adminMiddleware, adminController.updateAdmin);



module.exports = router;
