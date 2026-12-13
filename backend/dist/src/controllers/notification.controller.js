"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendQuestionAnswer = exports.sendDateIdea = exports.sendIntimateQuestion = exports.sendMissYouPing = void 0;
const User_1 = __importDefault(require("../models/User"));
const firebase_service_1 = require("../services/firebase.service");
const sockets_1 = require("../sockets");
const sendMissYouPing = async (req, res) => {
    const userId = req.userId;
    const { customMessage } = req.body; // Optional quick ping message
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.partner_id) {
            return res.status(400).json({ message: "Partner not found" });
        }
        const partner = await User_1.default.findById(user.partner_id);
        if (!partner) {
            return res.status(404).json({ message: "Partner not found" });
        }
        const io = (0, sockets_1.getIO)();
        const partnerRoom = io ? io.sockets.adapter.rooms.get(partner._id.toString()) : null;
        const isPartnerOnline = partnerRoom ? partnerRoom.size > 0 : partner.isOnline;
        const hasFcmToken = !!partner.fcmToken;
        if (!isPartnerOnline && !hasFcmToken) {
            return res.status(404).json({ message: "Partner is offline or hasn't enabled notifications" });
        }
        const body = customMessage || user.partnerPingMessage || "I miss you, where are you? ❤️";
        // 1. Deliver via Socket.io if partner is online / room is available
        let socketSent = false;
        if (io) {
            try {
                const room = (0, sockets_1.getCoupleRoomId)(userId, partner._id);
                io.to(room).emit("quick_love_received", { message: body });
                socketSent = true;
            }
            catch (socketErr) {
                console.error("Socket emit failed in sendMissYouPing:", socketErr);
            }
        }
        // 2. Deliver via Firebase Push Notification if FCM token is registered
        let fcmSent = false;
        if (hasFcmToken && partner.notificationsEnabled !== false) {
            try {
                const title = `❤️ ${user.name} misses you`;
                await (0, firebase_service_1.sendPushNotification)(partner.fcmToken, title, body, {
                    type: 'MISS_YOU_PING',
                    senderId: userId,
                });
                fcmSent = true;
            }
            catch (pushErr) {
                console.error("Push notification failed in sendMissYouPing:", pushErr);
            }
        }
        if (!socketSent && !fcmSent) {
            return res.status(500).json({ message: "Failed to deliver ping notification" });
        }
        res.status(200).json({
            success: true,
            message: fcmSent ? "Miss You notification sent ❤️" : "Partner notified via real-time connection ❤️"
        });
    }
    catch (error) {
        console.error("Send Miss You Ping Error:", error);
        res.status(500).json({ message: "Failed to send notification" });
    }
};
exports.sendMissYouPing = sendMissYouPing;
const sendIntimateQuestion = async (req, res) => {
    const userId = req.userId;
    const { question } = req.body;
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.partner_id) {
            return res.status(400).json({ message: "Partner not found" });
        }
        const partner = await User_1.default.findById(user.partner_id);
        if (!partner || !partner.fcmToken) {
            return res.status(404).json({ message: "Partner is offline or hasn't enabled notifications" });
        }
        if (!partner.notificationsEnabled) {
            return res.status(403).json({ message: "Partner has disabled notifications" });
        }
        await (0, firebase_service_1.sendPushNotification)(partner.fcmToken, "💭 New Intimate Question", question, {
            type: 'INTIMATE_QUESTION',
            senderId: userId,
        });
        res.status(200).json({ success: true, message: "Intimate question sent ❤️" });
    }
    catch (error) {
        console.error("Send Intimate Question Error:", error);
        res.status(500).json({ message: "Failed to send notification" });
    }
};
exports.sendIntimateQuestion = sendIntimateQuestion;
const sendDateIdea = async (req, res) => {
    const userId = req.userId;
    const { idea } = req.body;
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.partner_id) {
            return res.status(400).json({ message: "Partner not found" });
        }
        const partner = await User_1.default.findById(user.partner_id);
        if (!partner || !partner.fcmToken) {
            return res.status(404).json({ message: "Partner is offline or hasn't enabled notifications" });
        }
        if (!partner.notificationsEnabled) {
            return res.status(403).json({ message: "Partner has disabled notifications" });
        }
        await (0, firebase_service_1.sendPushNotification)(partner.fcmToken, "💕 New Date Night Idea!", idea, {
            type: 'DATE_IDEA',
            senderId: userId,
        });
        res.status(200).json({ success: true, message: "Date idea sent ❤️" });
    }
    catch (error) {
        console.error("Send Date Idea Error:", error);
        res.status(500).json({ message: "Failed to send notification" });
    }
};
exports.sendDateIdea = sendDateIdea;
const sendQuestionAnswer = async (req, res) => {
    const userId = req.userId;
    const { question, answer } = req.body;
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.partner_id) {
            return res.status(400).json({ message: "Partner not found" });
        }
        const partner = await User_1.default.findById(user.partner_id);
        if (!partner || !partner.fcmToken) {
            return res.status(404).json({ message: "Partner is offline or hasn't enabled notifications" });
        }
        if (!partner.notificationsEnabled) {
            return res.status(403).json({ message: "Partner has disabled notifications" });
        }
        await (0, firebase_service_1.sendPushNotification)(partner.fcmToken, "💌 Answer to Question", `Q: "${question}"\nA: "${answer}"`, {
            type: 'QUESTION_ANSWER',
            senderId: userId,
        });
        res.status(200).json({ success: true, message: "Answer sent ❤️" });
    }
    catch (error) {
        console.error("Send Question Answer Error:", error);
        res.status(500).json({ message: "Failed to send notification" });
    }
};
exports.sendQuestionAnswer = sendQuestionAnswer;
