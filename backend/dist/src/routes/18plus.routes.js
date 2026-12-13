"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const _18plus_controller_1 = require("../controllers/18plus.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = express_1.default.Router();
// All routes require authentication
router.use(auth_middleware_1.authMiddleware);
router.post("/request", _18plus_controller_1.requestEighteenPlusMode);
router.post("/accept", _18plus_controller_1.acceptEighteenPlusMode);
router.post("/reject", _18plus_controller_1.rejectEighteenPlusMode);
router.post("/revoke", _18plus_controller_1.revokeEighteenPlusMode);
router.get("/status", _18plus_controller_1.getEighteenPlusStatus);
exports.default = router;
