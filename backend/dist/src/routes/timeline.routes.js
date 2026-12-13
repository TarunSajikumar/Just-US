"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const timeline_controller_1 = require("../controllers/timeline.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = express_1.default.Router();
router.use(auth_middleware_1.authMiddleware);
router.get("/:coupleId", timeline_controller_1.getTimelineEvents);
router.post("/", timeline_controller_1.createTimelineEvent);
router.delete("/:eventId", timeline_controller_1.deleteTimelineEvent);
exports.default = router;
