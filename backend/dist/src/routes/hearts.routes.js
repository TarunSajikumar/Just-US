"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const hearts_controller_1 = require("../controllers/hearts.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = express_1.default.Router();
// All routes require authentication
router.use(auth_middleware_1.authMiddleware);
router.post("/add", hearts_controller_1.addHeart);
router.delete("/:messageId", hearts_controller_1.removeHeart);
router.get("/:messageId", hearts_controller_1.getMessageHearts);
router.get("/count/:messageId", hearts_controller_1.getHeartCount);
exports.default = router;
