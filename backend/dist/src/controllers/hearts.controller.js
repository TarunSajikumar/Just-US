"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getHeartCount = exports.getMessageHearts = exports.removeHeart = exports.addHeart = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const MessageHeart_1 = __importDefault(require("../models/MessageHeart"));
const Message_1 = __importDefault(require("../models/Message"));
const User_1 = __importDefault(require("../models/User"));
const sockets_1 = require("../sockets");
/**
 * POST /api/hearts/add
 * Add or toggle a heart reaction to a message
 */
const addHeart = async (req, res) => {
    const userId = req.userId;
    const { messageId, heartType } = req.body;
    if (!messageId || !mongoose_1.default.Types.ObjectId.isValid(messageId)) {
        return res.status(400).json({ message: "Valid messageId is required" });
    }
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.couple_id) {
            return res.status(400).json({ message: "User not in a couple" });
        }
        const message = await Message_1.default.findById(messageId);
        if (!message) {
            return res.status(404).json({ message: "Message not found" });
        }
        const type = heartType || "heart";
        // Check if heart already exists
        const existingHeart = await MessageHeart_1.default.findOne({
            messageId,
            userId,
        });
        if (existingHeart) {
            if (existingHeart.heartType === type) {
                // Remove heart if same type (toggle)
                await MessageHeart_1.default.deleteOne({ _id: existingHeart._id });
                // Notify partner
                const io = (0, sockets_1.getIO)();
                if (io) {
                    const room = [message.sender_id.toString(), message.receiver_id?.toString()].sort().join("-");
                    io.to(room).emit("message_heart_removed", {
                        messageId,
                        userId,
                        heartType: type,
                    });
                }
                return res.json({ success: true, added: false });
            }
            else {
                // Update heart type
                existingHeart.heartType = type;
                await existingHeart.save();
                // Notify partner
                const io = (0, sockets_1.getIO)();
                if (io) {
                    const room = [message.sender_id.toString(), message.receiver_id?.toString()].sort().join("-");
                    io.to(room).emit("message_heart_changed", {
                        messageId,
                        userId,
                        heartType: type,
                    });
                }
                return res.json({ success: true, added: true, heartType: type });
            }
        }
        // Create new heart
        const heart = await MessageHeart_1.default.create({
            messageId,
            userId,
            coupleId: user.couple_id,
            heartType: type,
        });
        // Notify partner via socket
        const io = (0, sockets_1.getIO)();
        if (io) {
            const room = [message.sender_id.toString(), message.receiver_id?.toString()].sort().join("-");
            io.to(room).emit("message_heart_added", {
                messageId,
                userId,
                heartType: type,
                addedAt: heart.createdAt,
            });
        }
        return res.status(201).json({
            success: true,
            added: true,
            heart,
        });
    }
    catch (error) {
        console.error("addHeart error:", error);
        return res.status(500).json({ message: "Failed to add heart" });
    }
};
exports.addHeart = addHeart;
/**
 * DELETE /api/hearts/:messageId
 * Remove heart reaction from a message
 */
const removeHeart = async (req, res) => {
    const userId = req.userId;
    const rawMessageId = req.params.messageId;
    const messageId = typeof rawMessageId === "string" ? rawMessageId : (rawMessageId?.[0] || "");
    if (!messageId || !mongoose_1.default.Types.ObjectId.isValid(messageId)) {
        return res.status(400).json({ message: "Valid messageId is required" });
    }
    try {
        const message = await Message_1.default.findById(messageId);
        if (!message) {
            return res.status(404).json({ message: "Message not found" });
        }
        const result = await MessageHeart_1.default.findOneAndDelete({
            messageId,
            userId,
        });
        if (!result) {
            return res.status(404).json({ message: "Heart not found" });
        }
        // Notify partner
        const io = (0, sockets_1.getIO)();
        if (io) {
            const room = [message.sender_id.toString(), message.receiver_id?.toString()].sort().join("-");
            io.to(room).emit("message_heart_removed", {
                messageId,
                userId,
            });
        }
        return res.json({ success: true });
    }
    catch (error) {
        console.error("removeHeart error:", error);
        return res.status(500).json({ message: "Failed to remove heart" });
    }
};
exports.removeHeart = removeHeart;
/**
 * GET /api/hearts/:messageId
 * Get all heart reactions for a message
 */
const getMessageHearts = async (req, res) => {
    const userId = req.userId;
    const rawMessageId = req.params.messageId;
    const messageId = typeof rawMessageId === "string" ? rawMessageId : (rawMessageId?.[0] || "");
    if (!messageId || !mongoose_1.default.Types.ObjectId.isValid(messageId)) {
        return res.status(400).json({ message: "Valid messageId is required" });
    }
    try {
        const hearts = await MessageHeart_1.default.find({ messageId })
            .populate("userId", "name")
            .sort({ createdAt: -1 });
        const userHeart = hearts.find((h) => h.userId.toString() === userId);
        // Group hearts by type
        const grouped = hearts.reduce((acc, heart) => {
            const type = heart.heartType;
            if (!acc[type]) {
                acc[type] = [];
            }
            acc[type].push({
                userId: heart.userId._id,
                userName: heart.userId.name,
                addedAt: heart.createdAt,
            });
            return acc;
        }, {});
        return res.json({
            hearts: grouped,
            myHeart: userHeart ? userHeart.heartType : null,
            totalHearts: hearts.length,
        });
    }
    catch (error) {
        console.error("getMessageHearts error:", error);
        return res.status(500).json({ message: "Failed to fetch hearts" });
    }
};
exports.getMessageHearts = getMessageHearts;
/**
 * GET /api/hearts/count/:messageId
 * Get heart count for a message
 */
const getHeartCount = async (req, res) => {
    const rawMessageId = req.params.messageId;
    const messageId = typeof rawMessageId === "string" ? rawMessageId : (rawMessageId?.[0] || "");
    if (!messageId || !mongoose_1.default.Types.ObjectId.isValid(messageId)) {
        return res.status(400).json({ message: "Valid messageId is required" });
    }
    try {
        const counts = await MessageHeart_1.default.aggregate([
            { $match: { messageId: new mongoose_1.default.Types.ObjectId(messageId) } },
            { $group: { _id: "$heartType", count: { $sum: 1 } } },
        ]);
        const result = counts.reduce((acc, item) => {
            acc[item._id] = item.count;
            return acc;
        }, {});
        return res.json({
            messageId,
            counts: result,
        });
    }
    catch (error) {
        console.error("getHeartCount error:", error);
        return res.status(500).json({ message: "Failed to get heart count" });
    }
};
exports.getHeartCount = getHeartCount;
