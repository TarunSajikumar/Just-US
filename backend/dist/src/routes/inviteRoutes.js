"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const inviteController_1 = require("../controllers/inviteController");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.post('/create', auth_middleware_1.authMiddleware, inviteController_1.createInvite);
router.post('/join', auth_middleware_1.authMiddleware, inviteController_1.joinInvite);
exports.default = router;
