"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const memories_controller_1 = require("../controllers/memories.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.get('/:coupleId', auth_middleware_1.authMiddleware, memories_controller_1.getMemories);
router.post('/', auth_middleware_1.authMiddleware, memories_controller_1.createMemory);
exports.default = router;
