"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const period_controller_1 = require("../controllers/period.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = express_1.default.Router();
// All routes require authentication
router.use(auth_middleware_1.authMiddleware);
router.post("/track", period_controller_1.trackPeriod);
router.get("/tracker", period_controller_1.getPeriodTracker);
router.get("/partner", period_controller_1.getPartnerPeriodInfo);
router.post("/history", period_controller_1.addPeriodHistory);
router.put("/reminders", period_controller_1.updatePeriodReminders);
router.put("/privacy", period_controller_1.updatePeriodPrivacy);
exports.default = router;
