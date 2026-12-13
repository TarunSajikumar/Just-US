"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const Message_1 = __importDefault(require("../models/Message"));
const router = (0, express_1.Router)();
/**
 * GET /api/chat/messages/:partnerId
 * Returns full message history between the logged-in user and their partner,
 * ordered oldest → newest.
 */
router.get("/messages/:partnerId", auth_middleware_1.authMiddleware, async (req, res) => {
    const userId = req.userId;
    const { partnerId } = req.params;
    try {
        const messages = await Message_1.default.find({
            $or: [
                { sender_id: userId, receiver_id: partnerId },
                { sender_id: partnerId, receiver_id: userId },
            ],
        }).sort({ createdAt: 1 });
        return res.json(messages);
    }
    catch (error) {
        console.error("Failed to fetch messages:", error);
        return res.status(500).json({ message: "Failed to load messages" });
    }
});
/**
 * PATCH /api/chat/messages/:partnerId/read
 * Marks all unread messages FROM the partner TO the current user as read.
 */
router.patch("/messages/:partnerId/read", auth_middleware_1.authMiddleware, async (req, res) => {
    const userId = req.userId;
    const { partnerId } = req.params;
    try {
        await Message_1.default.updateMany({
            sender_id: partnerId,
            receiver_id: userId,
            read: false,
        }, { read: true });
        return res.json({ message: "Messages marked as read" });
    }
    catch (error) {
        console.error("Failed to mark messages as read:", error);
        return res.status(500).json({ message: "Failed to mark messages as read" });
    }
});
/**
 * POST /api/chat/mute/:partnerId
 * Mutes or unmutes the chat notifications from this partner.
 */
router.post("/mute/:partnerId", auth_middleware_1.authMiddleware, async (req, res) => {
    const { partnerId } = req.params;
    const { muted } = req.body;
    return res.json({ success: true, muted });
});
exports.default = router;
