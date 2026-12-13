"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupSockets = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const Message_1 = __importDefault(require("../models/Message"));
const User_1 = __importDefault(require("../models/User"));
/** Deterministic room ID — always the same for two users regardless of who connects first */
const roomId = (a, b) => [a, b].sort().join("-");
const setupSockets = (io) => {
    io.on("connection", (socket) => {
        // ── Auth ──────────────────────────────────────────────
        let userId = null;
        try {
            const token = socket.handshake.auth.token;
            if (!token) {
                console.warn("Socket connection rejected: missing token");
                socket.disconnect(true);
                return;
            }
            const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
            userId = decoded.userId;
        }
        catch (err) {
            console.warn("Socket connection rejected: invalid token");
            socket.disconnect(true);
            return;
        }
        console.log("Socket connected — userId:", userId);
        if (userId) {
            socket.join(userId);
            socket.userId = userId;
            User_1.default.findByIdAndUpdate(userId, { isOnline: true }).then(async (userObj) => {
                if (userObj && userObj.partner_id) {
                    const partnerId = userObj.partner_id.toString();
                    // Emit online status change to partner room
                    io.to(partnerId).emit("user_status_change", { userId, status: "online" });
                    // Check if partner is currently online
                    const partnerSockets = Array.from(io.of("/").sockets.values());
                    const isPartnerOnline = partnerSockets.some((s) => s.userId === partnerId);
                    const partnerUser = await User_1.default.findById(partnerId);
                    // Send partner's current status to this connecting user socket
                    socket.emit("user_status_change", {
                        userId: partnerId,
                        status: isPartnerOnline ? "online" : "offline",
                        lastSeen: partnerUser?.lastSeen || null,
                    });
                }
            }).catch((err) => console.error("Error setting isOnline on connect:", err));
        }
        socket.on("user-online", async (id) => {
            if (userId && id === userId) {
                await User_1.default.findByIdAndUpdate(id, { isOnline: true }).catch(console.error);
                socket.join(id);
                const userObj = await User_1.default.findById(id);
                if (userObj && userObj.partner_id) {
                    io.to(userObj.partner_id.toString()).emit("user_status_change", { userId: id, status: "online" });
                }
            }
        });
        // ── Join room ─────────────────────────────────────────
        socket.on("join_room", (partnerId) => {
            if (!userId)
                return;
            const room = roomId(userId, partnerId);
            socket.join(room);
            console.log(`User ${userId} joined room: ${room}`);
        });
        // ── Send text message ─────────────────────────────────
        socket.on("send_message", (data) => {
            if (!userId) {
                socket.emit("error", { message: "Not authenticated" });
                return;
            }
            const { receiverId, message } = data;
            if (!receiverId || !message) {
                socket.emit("error", { message: "receiverId and message are required" });
                return;
            }
            const room = roomId(userId, receiverId);
            const sanitizedMessage = {
                ...message,
                sender_id: userId, // enforce authenticated user ID for safety
            };
            socket.to(room).emit("message", sanitizedMessage);
            console.log(`Socket message from ${userId} to ${receiverId} broadcasted in room ${room}`);
        });
        // ── Send media (already persisted by REST) ────────────
        socket.on("send_media", (data) => {
            if (!userId)
                return;
            const { receiverId, mediaMessage } = data;
            const room = roomId(userId, receiverId);
            const sanitizedMediaMessage = {
                ...mediaMessage,
                sender_id: userId, // enforce authenticated user ID for safety
            };
            socket.to(room).emit("message", sanitizedMediaMessage);
        });
        // ── Delete message ────────────────────────────────────
        socket.on("delete_message", async (data) => {
            if (!userId)
                return;
            const { messageId } = data;
            try {
                const message = await Message_1.default.findOneAndDelete({
                    _id: messageId,
                    sender_id: userId,
                });
                if (message) {
                    // Notify partner
                    const receiverId = message.receiver_id?.toString();
                    if (receiverId) {
                        const room = roomId(userId, receiverId);
                        io.to(room).emit("message_deleted", { messageId });
                    }
                }
            }
            catch (error) {
                console.error("Failed to delete message via socket:", error);
            }
        });
        // ── Message reaction ──────────────────────────────────
        socket.on("message_reaction", async (data) => {
            if (!userId)
                return;
            const { messageId, reaction } = data;
            try {
                const message = await Message_1.default.findById(messageId);
                if (!message)
                    return;
                const newReaction = message.reaction === reaction ? null : reaction;
                message.reaction = newReaction;
                await message.save();
                const receiverId = message.sender_id.toString() === userId
                    ? message.receiver_id?.toString()
                    : message.sender_id.toString();
                if (receiverId) {
                    const room = roomId(userId, receiverId);
                    io.to(room).emit("message_reaction", { messageId, reaction: newReaction });
                }
            }
            catch (error) {
                console.error("Failed to process reaction:", error);
            }
        });
        // ── Profile update sync (for display name / gender changes) ─────────────────
        socket.on('profile_updated', async (data) => {
            // broadcast to partner room if exists
            try {
                if (!userId)
                    return;
                const userObj = await User_1.default.findById(userId);
                if (userObj && userObj.partner_id) {
                    const room = roomId(userId, userObj.partner_id.toString());
                    io.to(room).emit('profile_updated', data);
                }
            }
            catch (err) {
                console.error('profile_updated handler error:', err);
            }
        });
        // ── Client heartbeat to keep presence accurate ───────────────────────────
        socket.on('client_heartbeat', async (data) => {
            try {
                if (!userId)
                    return;
                await User_1.default.findByIdAndUpdate(userId, { lastHeartbeat: new Date(), isOnline: true });
            }
            catch (err) {
                console.error('heartbeat handler error:', err);
            }
        });
        // ── Typing indicator ──────────────────────────────────
        // Supports both old format { partnerId } and new { partnerId, isTyping }
        socket.on("typing", (data) => {
            if (!userId)
                return;
            const room = roomId(userId, data.partnerId);
            socket.to(room).emit("user_typing", {
                userId,
                isTyping: data.isTyping !== false, // default true for backward compat
            });
        });
        // ── Quick love sent ───────────────────────────────────
        socket.on("quick_love_sent", async (data) => {
            if (!userId)
                return;
            try {
                const currentUser = await User_1.default.findById(userId);
                if (currentUser && currentUser.partner_id) {
                    const room = roomId(userId, currentUser.partner_id.toString());
                    socket.to(room).emit("quick_love_received", {
                        message: data.message,
                    });
                }
            }
            catch (error) {
                console.error("Error handling quick_love_sent socket event:", error);
            }
        });
        // ── Live mark read event (WhatsApp double blue ticks sync) ────────────────
        socket.on("mark_read", async (data) => {
            if (!userId || !data.partnerId)
                return;
            try {
                const result = await Message_1.default.updateMany({ sender_id: data.partnerId, receiver_id: userId, read: false }, { $set: { read: true, status: 'read' } });
                if (result.modifiedCount > 0) {
                    const room = roomId(userId, data.partnerId);
                    io.to(room).emit("messages_read", { readerId: userId });
                }
            }
            catch (err) {
                console.error("Error handling mark_read event:", err);
            }
        });
        // ── View once opened (Snapchat view once sync) ─────────────────────
        socket.on("view_once_opened", async (data) => {
            if (!userId || !data.messageId)
                return;
            try {
                await Message_1.default.findByIdAndUpdate(data.messageId, { is_viewed: true });
                if (data.partnerId) {
                    const room = roomId(userId, data.partnerId);
                    io.to(room).emit("message_viewed", { messageId: data.messageId });
                }
            }
            catch (err) {
                console.error("Error handling view_once_opened event:", err);
            }
        });
        // ── Save in chat (Snapchat save to chat feature) ─────────────────────
        socket.on("save_in_chat", async (data) => {
            if (!userId || !data.messageId)
                return;
            try {
                await Message_1.default.findByIdAndUpdate(data.messageId, { saved_in_chat: true });
                if (data.partnerId) {
                    const room = roomId(userId, data.partnerId);
                    io.to(room).emit("message_saved_in_chat", { messageId: data.messageId });
                }
            }
            catch (err) {
                console.error("Error handling save_in_chat event:", err);
            }
        });
        // ── Couple Mini-Games Live Sync ─────────────────────────────────────────
        socket.on("game_move", (data) => {
            if (!userId || !data.partnerId)
                return;
            const room = roomId(userId, data.partnerId);
            socket.to(room).emit("game_move", { senderId: userId, ...data });
        });
        // ── Thumb Kiss Socket Events ──────────────────────────────────────────
        socket.on("thumb_kiss_touch", (data) => {
            if (!userId || !data.partnerId)
                return;
            const room = roomId(userId, data.partnerId);
            socket.to(room).emit("thumb_kiss_partner_touch", { senderId: userId, x: data.x, y: data.y });
        });
        socket.on("thumb_kiss_release", (data) => {
            if (!userId || !data.partnerId)
                return;
            const room = roomId(userId, data.partnerId);
            socket.to(room).emit("thumb_kiss_partner_release", { senderId: userId });
        });
        // ── Disconnect ────────────────────────────────────────
        socket.on("disconnect", () => {
            console.log("Socket disconnected — userId:", userId);
            if (userId) {
                const stillConnected = Array.from(io.of("/").sockets.values()).some((s) => s.userId === userId && s.id !== socket.id);
                if (!stillConnected) {
                    const lastSeen = new Date();
                    User_1.default.findByIdAndUpdate(userId, {
                        isOnline: false,
                        lastSeen,
                    }).then(async (userObj) => {
                        if (userObj && userObj.partner_id) {
                            io.to(userObj.partner_id.toString()).emit("user_status_change", {
                                userId,
                                status: "offline",
                                lastSeen,
                            });
                        }
                    }).catch((err) => console.error("Error setting offline on disconnect:", err));
                }
                else {
                    console.log(`User ${userId} still has active connection(s).`);
                }
            }
        });
    });
};
exports.setupSockets = setupSockets;
