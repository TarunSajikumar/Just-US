"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const User_1 = __importDefault(require("../models/User"));
const Message_1 = __importDefault(require("../models/Message"));
const router = (0, express_1.Router)();
/**
 * GET /api/dashboard
 * Returns the logged-in user's profile, their partner (if linked),
 * the last 10 messages, and unread count.
 */
router.get("/", auth_middleware_1.authMiddleware, async (req, res) => {
    const userId = req.userId;
    try {
        // 1. Fetch current user
        const user = await User_1.default.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        // 2. Fetch partner (if linked)
        let partner = null;
        if (user.partner_id) {
            partner = await User_1.default.findById(user.partner_id).select("id name email phone");
        }
        // 3. Fetch last 10 messages (both directions)
        let recentMessages = [];
        let unreadCount = 0;
        if (user.partner_id) {
            const messages = await Message_1.default.find({
                $or: [
                    { sender_id: userId, receiver_id: user.partner_id },
                    { sender_id: user.partner_id, receiver_id: userId },
                ],
            })
                .sort({ createdAt: -1 })
                .limit(10);
            recentMessages = messages.reverse(); // oldest first for display
            // 4. Unread count — messages FROM partner that I haven't read
            unreadCount = await Message_1.default.countDocuments({
                sender_id: user.partner_id,
                receiver_id: userId,
                read: false,
            });
        }
        return res.json({
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                createdAt: user.createdAt,
            },
            partner,
            recentMessages,
            unreadCount,
        });
    }
    catch (error) {
        console.error("Dashboard error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
});
exports.default = router;
