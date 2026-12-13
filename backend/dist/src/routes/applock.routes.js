"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const applock_controller_1 = require("../controllers/applock.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = express_1.default.Router();
// All routes require authentication
router.use(auth_middleware_1.authMiddleware);
router.post("/setup", applock_controller_1.setupAppLock);
router.post("/verify", applock_controller_1.verifyAppLock);
router.get("/settings", applock_controller_1.getAppLockSettings);
router.put("/change-pin", applock_controller_1.changePin);
router.put("/toggle", applock_controller_1.toggleAppLock);
router.delete("/remove", applock_controller_1.removeAppLock);
exports.default = router;
