"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveInChat = exports.markViewOnceViewed = exports.getUnreadCount = exports.forwardMessage = exports.deleteMessageForMe = exports.editMessage = exports.getSavedMessages = exports.unsaveMessage = exports.saveMessage = exports.getPinnedMessages = exports.unpinMessage = exports.pinMessage = exports.uploadMediaMessage = exports.addReaction = exports.searchMessages = exports.deleteMessage = exports.markMessagesRead = exports.createMessage = exports.getMessages = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Message_1 = __importDefault(require("../models/Message"));
const sockets_1 = require("../sockets");
/**
 * GET /api/messages/:partnerId
 * Returns paginated chat history between the current user and their partner.
 */
const getMessages = async (req, res) => {
    const userId = req.userId;
    const partnerId = req.params.partnerId;
    const limit = parseInt(req.query.limit) || 50;
    const before = req.query.before;
    if (!partnerId || !mongoose_1.default.Types.ObjectId.isValid(partnerId)) {
        return res.status(400).json({ message: "Valid partnerId is required" });
    }
    try {
        const userObjectId = new mongoose_1.default.Types.ObjectId(userId);
        const partnerObjectId = new mongoose_1.default.Types.ObjectId(partnerId);
        let query = {
            $or: [
                { sender_id: userObjectId, receiver_id: partnerObjectId },
                { sender_id: partnerObjectId, receiver_id: userObjectId },
            ],
            deleted_by: { $ne: userObjectId }
        };
        if (before) {
            query.createdAt = { $lt: new Date(before) };
        }
        const messages = await Message_1.default.find(query)
            .sort({ createdAt: -1 })
            .limit(limit);
        // Mark messages from partner as read
        const result = await Message_1.default.updateMany({ sender_id: partnerObjectId, receiver_id: userObjectId, read: false }, { $set: { read: true, status: 'read' } });
        if (result.modifiedCount > 0) {
            const io = (0, sockets_1.getIO)();
            if (io) {
                const room = [userId, partnerId].sort().join("-");
                io.to(room).emit("messages_read", { readerId: userId });
            }
        }
        return res.json({
            messages: messages.reverse().map((m) => ({
                id: m._id,
                sender_id: m.sender_id,
                receiver_id: m.receiver_id,
                message: m.message,
                read: m.read,
                status: m.status || 'sent',
                media_url: m.media_url || null,
                media_type: m.media_type || null,
                reaction: m.reaction || null,
                reply_to: m.reply_to || null,
                is_voice: m.is_voice || false,
                voice_duration: m.voice_duration || 0,
                is_pinned: m.is_pinned || false,
                is_view_once: m.is_view_once || false,
                is_viewed: m.is_viewed || false,
                saved_in_chat: m.saved_in_chat || false,
                is_saved: m.is_saved_by?.some((id) => id.toString() === userId.toString()) || false,
                is_edited: m.is_edited || false,
                created_at: m.createdAt,
            })),
        });
    }
    catch (error) {
        console.error("getMessages error:", error);
        return res.status(500).json({ message: "Failed to fetch messages" });
    }
};
exports.getMessages = getMessages;
/**
 * POST /api/messages
 * Persists a new text message to the database.
 * Body: { partnerId, message, reply_to? }
 */
const createMessage = async (req, res) => {
    const userId = req.userId;
    const { partnerId, message, reply_to } = req.body;
    if (!partnerId || !mongoose_1.default.Types.ObjectId.isValid(partnerId) || !message?.trim()) {
        return res.status(400).json({ message: "Valid partnerId and message are required" });
    }
    try {
        const io = (0, sockets_1.getIO)();
        let status = 'sent';
        if (io) {
            const partnerRoom = io.sockets.adapter.rooms.get(partnerId);
            if (partnerRoom && partnerRoom.size > 0) {
                status = 'delivered';
            }
        }
        const userObjectId = new mongoose_1.default.Types.ObjectId(userId);
        const partnerObjectId = new mongoose_1.default.Types.ObjectId(partnerId);
        const newMessage = await Message_1.default.create({
            sender_id: userObjectId,
            receiver_id: partnerObjectId,
            message: message.trim(),
            reply_to: reply_to || null,
            status: status,
        });
        return res.status(201).json({
            message: {
                id: newMessage._id,
                sender_id: newMessage.sender_id,
                receiver_id: newMessage.receiver_id,
                message: newMessage.message,
                read: newMessage.read,
                status: status,
                reply_to: newMessage.reply_to || null,
                is_voice: newMessage.is_voice || false,
                voice_duration: newMessage.voice_duration || 0,
                is_pinned: newMessage.is_pinned || false,
                is_saved: false,
                is_edited: false,
                created_at: newMessage.createdAt,
            },
        });
    }
    catch (error) {
        console.error("createMessage error:", error);
        return res.status(500).json({ message: "Failed to save message" });
    }
};
exports.createMessage = createMessage;
/**
 * PATCH /api/messages/:partnerId/read
 * Marks all messages from the partner as read.
 */
const markMessagesRead = async (req, res) => {
    const userId = req.userId;
    const partnerId = req.params.partnerId;
    if (!partnerId || !mongoose_1.default.Types.ObjectId.isValid(partnerId)) {
        return res.status(400).json({ message: "Valid partnerId is required" });
    }
    try {
        const userObjectId = new mongoose_1.default.Types.ObjectId(userId);
        const partnerObjectId = new mongoose_1.default.Types.ObjectId(partnerId);
        const result = await Message_1.default.updateMany({ sender_id: partnerObjectId, receiver_id: userObjectId, read: false }, { $set: { read: true, status: 'read' } });
        if (result.modifiedCount > 0) {
            const io = (0, sockets_1.getIO)();
            if (io) {
                const room = [userId, partnerId].sort().join("-");
                io.to(room).emit("messages_read", { readerId: userId });
            }
        }
        return res.json({ success: true });
    }
    catch (error) {
        console.error("markMessagesRead error:", error);
        return res.status(500).json({ message: "Failed to mark messages as read" });
    }
};
exports.markMessagesRead = markMessagesRead;
/**
 * DELETE /api/messages/:messageId
 * Delete a message (only by sender).
 */
const deleteMessage = async (req, res) => {
    const userId = req.userId;
    const { messageId } = req.params;
    try {
        const message = await Message_1.default.findOne({ _id: messageId, sender_id: userId });
        if (!message) {
            return res.status(404).json({ message: "Message not found or not authorized" });
        }
        await Message_1.default.deleteOne({ _id: messageId });
        // Emit socket event to partner
        const io = (0, sockets_1.getIO)();
        if (io && message.receiver_id) {
            const room = [userId, message.receiver_id.toString()].sort().join("-");
            io.to(room).emit("message_deleted", { messageId });
        }
        return res.json({ success: true });
    }
    catch (error) {
        console.error("deleteMessage error:", error);
        return res.status(500).json({ message: "Failed to delete message" });
    }
};
exports.deleteMessage = deleteMessage;
/**
 * GET /api/messages/search
 * Search messages by query text.
 * Query params: partnerId, q
 */
const searchMessages = async (req, res) => {
    const userId = req.userId;
    const { partnerId, q } = req.query;
    if (!partnerId || !mongoose_1.default.Types.ObjectId.isValid(partnerId) || !q?.trim()) {
        return res.status(400).json({ message: "Valid partnerId and q are required" });
    }
    try {
        const userObjectId = new mongoose_1.default.Types.ObjectId(userId);
        const partnerObjectId = new mongoose_1.default.Types.ObjectId(partnerId);
        const messages = await Message_1.default.find({
            $or: [
                { sender_id: userObjectId, receiver_id: partnerObjectId },
                { sender_id: partnerObjectId, receiver_id: userObjectId },
            ],
            message: { $regex: q.trim(), $options: 'i' },
        })
            .sort({ createdAt: -1 })
            .limit(30);
        return res.json({
            messages: messages.map((m) => ({
                id: m._id,
                sender_id: m.sender_id,
                message: m.message,
                read: m.read,
                created_at: m.createdAt,
            })),
        });
    }
    catch (error) {
        console.error("searchMessages error:", error);
        return res.status(500).json({ message: "Failed to search messages" });
    }
};
exports.searchMessages = searchMessages;
/**
 * POST /api/messages/:messageId/reaction
 * Add or toggle an emoji reaction on a message.
 * Body: { reaction }
 */
const addReaction = async (req, res) => {
    const userId = req.userId;
    const { messageId } = req.params;
    const { reaction } = req.body;
    if (!reaction) {
        return res.status(400).json({ message: "reaction is required" });
    }
    try {
        const message = await Message_1.default.findById(messageId);
        if (!message) {
            return res.status(404).json({ message: "Message not found" });
        }
        // Toggle: if same reaction, remove; otherwise set new
        const newReaction = message.reaction === reaction ? null : reaction;
        message.reaction = newReaction;
        await message.save();
        // Emit socket event to partner
        const io = (0, sockets_1.getIO)();
        const receiverId = message.sender_id.toString() === userId
            ? message.receiver_id?.toString()
            : message.sender_id.toString();
        if (io && receiverId) {
            const room = [userId, receiverId].sort().join("-");
            io.to(room).emit("message_reaction", { messageId, reaction: newReaction });
        }
        return res.json({ success: true, reaction: newReaction });
    }
    catch (error) {
        console.error("addReaction error:", error);
        return res.status(500).json({ message: "Failed to add reaction" });
    }
};
exports.addReaction = addReaction;
/**
 * POST /api/messages/media
 * Uploads media (photo/video) to Cloudinary and saves message.
 */
const uploadMediaMessage = async (req, res) => {
    const userId = req.userId;
    const { partnerId, mediaType, voiceDuration, isViewOnce } = req.body;
    if (!partnerId || !mongoose_1.default.Types.ObjectId.isValid(partnerId) || !mediaType) {
        return res.status(400).json({ message: "Valid partnerId and mediaType are required" });
    }
    if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
    }
    try {
        const io = (0, sockets_1.getIO)();
        let status = 'sent';
        if (io) {
            const partnerRoom = io.sockets.adapter.rooms.get(partnerId);
            if (partnerRoom && partnerRoom.size > 0) {
                status = 'delivered';
            }
        }
        const durationNum = voiceDuration ? parseInt(voiceDuration, 10) : 0;
        const userObjectId = new mongoose_1.default.Types.ObjectId(userId);
        const partnerObjectId = new mongoose_1.default.Types.ObjectId(partnerId);
        const newMessage = await Message_1.default.create({
            sender_id: userObjectId,
            receiver_id: partnerObjectId,
            message: mediaType === 'photo' ? "📷 Sent a photo" : mediaType === 'video' ? "🎥 Sent a video" : mediaType === 'audio' ? "🎤 Voice message" : "📄 Sent a document",
            media_url: req.file.path,
            media_type: mediaType,
            is_voice: mediaType === 'audio',
            voice_duration: durationNum,
            is_view_once: isViewOnce === 'true' || isViewOnce === true,
            status: status,
        });
        return res.status(201).json({
            message: {
                id: newMessage._id,
                sender_id: newMessage.sender_id,
                receiver_id: newMessage.receiver_id,
                message: newMessage.message,
                read: newMessage.read,
                status: status,
                media_url: newMessage.media_url,
                media_type: newMessage.media_type,
                is_voice: newMessage.is_voice || false,
                voice_duration: newMessage.voice_duration || 0,
                is_pinned: newMessage.is_pinned || false,
                is_view_once: newMessage.is_view_once || false,
                is_viewed: false,
                saved_in_chat: false,
                is_saved: false,
                is_edited: false,
                created_at: newMessage.createdAt,
            },
        });
    }
    catch (error) {
        console.error("uploadMediaMessage error:", error);
        return res.status(500).json({ message: "Failed to save media message" });
    }
};
exports.uploadMediaMessage = uploadMediaMessage;
/**
 * POST /api/messages/pin/:messageId
 * Pins a message.
 */
const pinMessage = async (req, res) => {
    const { messageId } = req.params;
    try {
        const msg = await Message_1.default.findByIdAndUpdate(messageId, { is_pinned: true }, { new: true });
        if (!msg)
            return res.status(404).json({ message: "Message not found" });
        return res.json(msg);
    }
    catch (error) {
        console.error("pinMessage error:", error);
        return res.status(500).json({ message: "Failed to pin message" });
    }
};
exports.pinMessage = pinMessage;
/**
 * DELETE /api/messages/pin/:messageId
 * Unpins a message.
 */
const unpinMessage = async (req, res) => {
    const { messageId } = req.params;
    try {
        const msg = await Message_1.default.findByIdAndUpdate(messageId, { is_pinned: false }, { new: true });
        if (!msg)
            return res.status(404).json({ message: "Message not found" });
        return res.json(msg);
    }
    catch (error) {
        console.error("unpinMessage error:", error);
        return res.status(500).json({ message: "Failed to unpin message" });
    }
};
exports.unpinMessage = unpinMessage;
/**
 * GET /api/messages/pinned/:partnerId
 * Gets pinned messages between current user and partner.
 */
const getPinnedMessages = async (req, res) => {
    const userId = req.userId;
    const partnerId = req.params.partnerId;
    if (!partnerId || !mongoose_1.default.Types.ObjectId.isValid(partnerId)) {
        return res.status(400).json({ message: "Valid partnerId is required" });
    }
    try {
        const userObjectId = new mongoose_1.default.Types.ObjectId(userId);
        const partnerObjectId = new mongoose_1.default.Types.ObjectId(partnerId);
        const messages = await Message_1.default.find({
            $or: [
                { sender_id: userObjectId, receiver_id: partnerObjectId },
                { sender_id: partnerObjectId, receiver_id: userObjectId },
            ],
            is_pinned: true,
            deleted_by: { $ne: userObjectId }
        }).sort({ createdAt: -1 });
        return res.json(messages.map((m) => ({
            id: m._id,
            sender_id: m.sender_id,
            receiver_id: m.receiver_id,
            message: m.message,
            read: m.read,
            status: m.status || 'sent',
            media_url: m.media_url || null,
            media_type: m.media_type || null,
            reaction: m.reaction || null,
            reply_to: m.reply_to || null,
            is_voice: m.is_voice || false,
            voice_duration: m.voice_duration || 0,
            is_pinned: m.is_pinned || false,
            is_saved: m.is_saved_by?.some((id) => id.toString() === userId.toString()) || false,
            is_edited: m.is_edited || false,
            created_at: m.createdAt,
        })));
    }
    catch (error) {
        console.error("getPinnedMessages error:", error);
        return res.status(500).json({ message: "Failed to fetch pinned messages" });
    }
};
exports.getPinnedMessages = getPinnedMessages;
/**
 * POST /api/messages/save/:messageId
 * Saves a message for the user.
 */
const saveMessage = async (req, res) => {
    const userId = req.userId;
    const { messageId } = req.params;
    try {
        const msg = await Message_1.default.findByIdAndUpdate(messageId, { $addToSet: { is_saved_by: userId } }, { new: true });
        if (!msg)
            return res.status(404).json({ message: "Message not found" });
        return res.json(msg);
    }
    catch (error) {
        console.error("saveMessage error:", error);
        return res.status(500).json({ message: "Failed to save message" });
    }
};
exports.saveMessage = saveMessage;
/**
 * DELETE /api/messages/save/:messageId
 * Unsaves a message for the user.
 */
const unsaveMessage = async (req, res) => {
    const userId = req.userId;
    const { messageId } = req.params;
    try {
        const msg = await Message_1.default.findByIdAndUpdate(messageId, { $pull: { is_saved_by: userId } }, { new: true });
        if (!msg)
            return res.status(404).json({ message: "Message not found" });
        return res.json(msg);
    }
    catch (error) {
        console.error("unsaveMessage error:", error);
        return res.status(500).json({ message: "Failed to unsave message" });
    }
};
exports.unsaveMessage = unsaveMessage;
/**
 * GET /api/messages/saved/:partnerId
 * Gets saved messages between current user and partner.
 */
const getSavedMessages = async (req, res) => {
    const userId = req.userId;
    const partnerId = req.params.partnerId;
    if (!partnerId || !mongoose_1.default.Types.ObjectId.isValid(partnerId)) {
        return res.status(400).json({ message: "Valid partnerId is required" });
    }
    try {
        const userObjectId = new mongoose_1.default.Types.ObjectId(userId);
        const partnerObjectId = new mongoose_1.default.Types.ObjectId(partnerId);
        const messages = await Message_1.default.find({
            $or: [
                { sender_id: userObjectId, receiver_id: partnerObjectId },
                { sender_id: partnerObjectId, receiver_id: userObjectId },
            ],
            is_saved_by: userObjectId,
            deleted_by: { $ne: userObjectId }
        }).sort({ createdAt: -1 });
        return res.json(messages.map((m) => ({
            id: m._id,
            sender_id: m.sender_id,
            receiver_id: m.receiver_id,
            message: m.message,
            read: m.read,
            status: m.status || 'sent',
            media_url: m.media_url || null,
            media_type: m.media_type || null,
            reaction: m.reaction || null,
            reply_to: m.reply_to || null,
            is_voice: m.is_voice || false,
            voice_duration: m.voice_duration || 0,
            is_pinned: m.is_pinned || false,
            is_saved: true,
            is_edited: m.is_edited || false,
            created_at: m.createdAt,
        })));
    }
    catch (error) {
        console.error("getSavedMessages error:", error);
        return res.status(500).json({ message: "Failed to fetch saved messages" });
    }
};
exports.getSavedMessages = getSavedMessages;
/**
 * PUT /api/messages/:messageId
 * Edits a message text.
 */
const editMessage = async (req, res) => {
    const userId = req.userId;
    const { messageId } = req.params;
    const { message } = req.body;
    if (!message?.trim())
        return res.status(400).json({ message: "message text is required" });
    try {
        const msg = await Message_1.default.findOneAndUpdate({ _id: messageId, sender_id: userId }, { message: message.trim(), is_edited: true }, { new: true });
        if (!msg)
            return res.status(404).json({ message: "Message not found or not authorized to edit" });
        // Emit socket event to partner
        const io = (0, sockets_1.getIO)();
        if (io && msg.receiver_id) {
            const room = [userId, msg.receiver_id.toString()].sort().join("-");
            io.to(room).emit("message_edited", { messageId, message: msg.message });
        }
        return res.json(msg);
    }
    catch (error) {
        console.error("editMessage error:", error);
        return res.status(500).json({ message: "Failed to edit message" });
    }
};
exports.editMessage = editMessage;
/**
 * POST /api/messages/:messageId/delete-for-me
 * Deletes a message for the current user only.
 */
const deleteMessageForMe = async (req, res) => {
    const userId = req.userId;
    const { messageId } = req.params;
    try {
        await Message_1.default.findByIdAndUpdate(messageId, {
            $addToSet: { deleted_by: userId }
        });
        return res.json({ success: true });
    }
    catch (error) {
        console.error("deleteMessageForMe error:", error);
        return res.status(500).json({ message: "Failed to delete message for me" });
    }
};
exports.deleteMessageForMe = deleteMessageForMe;
/**
 * POST /api/messages/:messageId/forward
 * Forwards a message to another user.
 */
const forwardMessage = async (req, res) => {
    const userId = req.userId;
    const { messageId } = req.params;
    const { targetUserId } = req.body;
    if (!targetUserId) {
        return res.status(400).json({ message: "targetUserId is required" });
    }
    try {
        const original = await Message_1.default.findById(messageId);
        if (!original) {
            return res.status(404).json({ message: "Original message not found" });
        }
        const io = (0, sockets_1.getIO)();
        let status = 'sent';
        if (io) {
            const partnerRoom = io.sockets.adapter.rooms.get(targetUserId);
            if (partnerRoom && partnerRoom.size > 0) {
                status = 'delivered';
            }
        }
        const forwarded = await Message_1.default.create({
            sender_id: userId,
            receiver_id: targetUserId,
            message: original.message,
            media_url: original.media_url,
            media_type: original.media_type,
            is_voice: original.is_voice,
            voice_duration: original.voice_duration,
            status: status,
        });
        const room = [userId, targetUserId].sort().join("-");
        if (io) {
            io.to(room).emit("message", {
                id: forwarded._id,
                senderId: userId,
                receiverId: targetUserId,
                message: forwarded.message,
                media_url: forwarded.media_url,
                media_type: forwarded.media_type,
                is_voice: forwarded.is_voice,
                voice_duration: forwarded.voice_duration,
                status: status,
                createdAt: forwarded.createdAt,
            });
        }
        return res.json({ success: true, message: forwarded });
    }
    catch (error) {
        console.error("forwardMessage error:", error);
        return res.status(500).json({ message: "Failed to forward message" });
    }
};
exports.forwardMessage = forwardMessage;
/**
 * GET /api/messages/unread/:partnerId
 * Gets the number of unread messages from a partner.
 */
const getUnreadCount = async (req, res) => {
    const userId = req.userId;
    const partnerId = req.params.partnerId;
    if (!partnerId || !mongoose_1.default.Types.ObjectId.isValid(partnerId)) {
        return res.status(400).json({ message: "Valid partnerId is required" });
    }
    try {
        const userObjectId = new mongoose_1.default.Types.ObjectId(userId);
        const partnerObjectId = new mongoose_1.default.Types.ObjectId(partnerId);
        const count = await Message_1.default.countDocuments({
            sender_id: partnerObjectId,
            receiver_id: userObjectId,
            read: false,
            deleted_by: { $ne: userObjectId }
        });
        return res.json({ count });
    }
    catch (error) {
        console.error("getUnreadCount error:", error);
        return res.status(500).json({ message: "Failed to get unread count" });
    }
};
exports.getUnreadCount = getUnreadCount;
/**
 * POST /api/messages/:messageId/view-once
 * Marks a view-once message as viewed.
 */
const markViewOnceViewed = async (req, res) => {
    const { messageId } = req.params;
    try {
        const msg = await Message_1.default.findByIdAndUpdate(messageId, { is_viewed: true }, { new: true });
        if (!msg)
            return res.status(404).json({ message: "Message not found" });
        const io = (0, sockets_1.getIO)();
        if (io && msg.sender_id && msg.receiver_id) {
            const room = [msg.sender_id.toString(), msg.receiver_id.toString()].sort().join("-");
            io.to(room).emit("message_viewed", { messageId });
        }
        return res.json({ success: true, message: msg });
    }
    catch (error) {
        console.error("markViewOnceViewed error:", error);
        return res.status(500).json({ message: "Failed to mark view once viewed" });
    }
};
exports.markViewOnceViewed = markViewOnceViewed;
/**
 * POST /api/messages/:messageId/save-in-chat
 * Saves/keeps a view-once photo permanently in chat (Snapchat style save feature).
 */
const saveInChat = async (req, res) => {
    const { messageId } = req.params;
    try {
        const msg = await Message_1.default.findByIdAndUpdate(messageId, { saved_in_chat: true }, { new: true });
        if (!msg)
            return res.status(404).json({ message: "Message not found" });
        const io = (0, sockets_1.getIO)();
        if (io && msg.sender_id && msg.receiver_id) {
            const room = [msg.sender_id.toString(), msg.receiver_id.toString()].sort().join("-");
            io.to(room).emit("message_saved_in_chat", { messageId });
        }
        return res.json({ success: true, message: msg });
    }
    catch (error) {
        console.error("saveInChat error:", error);
        return res.status(500).json({ message: "Failed to save message in chat" });
    }
};
exports.saveInChat = saveInChat;
