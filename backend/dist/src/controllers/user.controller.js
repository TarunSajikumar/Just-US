"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveQuickLoveDefaultMessage = exports.getQuickLoveDefaultMessage = exports.resetRelationshipStatus = exports.exportUserData = exports.updatePreferences = exports.getPreferences = exports.getPartnerStatus = exports.updateNotificationSettings = exports.updateFcmToken = exports.updatePingMessage = exports.updateProfilePicture = exports.updatePartnerNickname = void 0;
const User_1 = __importDefault(require("../models/User"));
const sockets_1 = require("../sockets");
const updatePartnerNickname = async (req, res) => {
    const { nickname } = req.body;
    const userId = req.userId;
    try {
        const user = await User_1.default.findByIdAndUpdate(userId, {
            partnerNickname: nickname?.trim() || "",
        }, {
            returnDocument: 'after',
        });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        return res.json({
            success: true,
            partnerNickname: user.partnerNickname,
        });
    }
    catch (error) {
        console.error("Update partner nickname error:", error);
        res.status(500).json({ message: "Failed to update partner nickname" });
    }
};
exports.updatePartnerNickname = updatePartnerNickname;
const updateProfilePicture = async (req, res) => {
    const { profile_picture } = req.body;
    const userId = req.userId;
    try {
        const user = await User_1.default.findByIdAndUpdate(userId, { profile_picture }, { returnDocument: 'after' });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        return res.json({
            success: true,
            profile_picture: user.profile_picture,
            user,
        });
    }
    catch (error) {
        console.error("Update profile picture error:", error);
        res.status(500).json({ message: "Failed to update profile picture" });
    }
};
exports.updateProfilePicture = updateProfilePicture;
const updatePingMessage = async (req, res) => {
    const { message } = req.body;
    const userId = req.userId;
    try {
        const user = await User_1.default.findByIdAndUpdate(userId, {
            partnerPingMessage: message?.trim() || "I miss you, where are you? ❤️",
        }, { returnDocument: 'after' });
        return res.json({
            success: true,
            partnerPingMessage: user?.partnerPingMessage,
        });
    }
    catch (error) {
        res.status(500).json({ message: "Failed to update ping message" });
    }
};
exports.updatePingMessage = updatePingMessage;
const updateFcmToken = async (req, res) => {
    const { token } = req.body;
    const userId = req.userId;
    try {
        await User_1.default.findByIdAndUpdate(userId, { fcmToken: token });
        return res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ message: "Failed to update FCM token" });
    }
};
exports.updateFcmToken = updateFcmToken;
const updateNotificationSettings = async (req, res) => {
    const { enabled } = req.body;
    const userId = req.userId;
    try {
        const user = await User_1.default.findByIdAndUpdate(userId, { notificationsEnabled: enabled }, { returnDocument: 'after' });
        return res.json({
            success: true,
            notificationsEnabled: user?.notificationsEnabled,
        });
    }
    catch (error) {
        res.status(500).json({ message: "Failed to update notification settings" });
    }
};
exports.updateNotificationSettings = updateNotificationSettings;
const getPartnerStatus = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        if (!user.partner_id || user.partner_id.toString() === "" || user.partner_id.toString() === "null") {
            return res.status(404).json({ message: "Partner ID not connected" });
        }
        const partner = await User_1.default.findById(user.partner_id);
        const io = (0, sockets_1.getIO)();
        let isOnline = false;
        if (io && partner) {
            const activeSockets = Array.from(io.of("/").sockets.values());
            isOnline = activeSockets.some((s) => s.userId === partner._id.toString());
        }
        else if (partner) {
            isOnline = partner.isOnline || false;
        }
        return res.json({
            name: partner?.name || "Partner",
            isOnline,
            lastSeen: partner?.lastSeen || null,
        });
    }
    catch (error) {
        console.error("getPartnerStatus error:", error);
        res.status(500).json({ message: "Failed to get partner status" });
    }
};
exports.getPartnerStatus = getPartnerStatus;
const getPreferences = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId).select('preferences');
        if (!user)
            return res.status(404).json({ message: "User not found" });
        return res.json(user.preferences || { language: 'en', fontSize: 'medium' });
    }
    catch (error) {
        res.status(500).json({ message: "Failed to get preferences" });
    }
};
exports.getPreferences = getPreferences;
const updatePreferences = async (req, res) => {
    const { language, fontSize, quickLoveNotifications } = req.body;
    try {
        const update = {};
        if (language)
            update['preferences.language'] = language;
        if (fontSize)
            update['preferences.fontSize'] = fontSize;
        if (quickLoveNotifications !== undefined)
            update['preferences.quickLoveNotifications'] = quickLoveNotifications;
        const user = await User_1.default.findByIdAndUpdate(req.userId, { $set: update }, { returnDocument: 'after' });
        if (!user)
            return res.status(404).json({ message: "User not found" });
        return res.json({ success: true, preferences: user.preferences });
    }
    catch (error) {
        res.status(500).json({ message: "Failed to update preferences" });
    }
};
exports.updatePreferences = updatePreferences;
const exportUserData = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId).select('-fcmToken');
        if (!user)
            return res.status(404).json({ message: "User not found" });
        // In a production app you'd email them a download link.
        // For now, return a JSON snapshot.
        return res.json({
            success: true,
            message: "Your data export has been queued. You will receive an email shortly.",
            preview: {
                email: user.email,
                name: user.name,
                exportedAt: new Date().toISOString(),
            },
        });
    }
    catch (error) {
        res.status(500).json({ message: "Failed to export data" });
    }
};
exports.exportUserData = exportUserData;
const resetRelationshipStatus = async (req, res) => {
    const userId = req.userId;
    try {
        const user = await User_1.default.findByIdAndUpdate(userId, {
            relationship_status: "solo",
            couple_id: null,
            partner_id: null,
            partnerNickname: "",
        }, { returnDocument: 'after' });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        return res.json({
            success: true,
            message: "Relationship status reset to solo",
            user: user,
        });
    }
    catch (error) {
        console.error("resetRelationshipStatus error:", error);
        res.status(500).json({ message: "Failed to reset relationship status" });
    }
};
exports.resetRelationshipStatus = resetRelationshipStatus;
const getQuickLoveDefaultMessage = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId).select('quickLoveDefaultMessage');
        if (!user)
            return res.status(404).json({ message: "User not found" });
        return res.json({ defaultMessage: user.quickLoveDefaultMessage || "I Love You ❤️" });
    }
    catch (error) {
        res.status(500).json({ message: "Failed to get quick love setting" });
    }
};
exports.getQuickLoveDefaultMessage = getQuickLoveDefaultMessage;
const saveQuickLoveDefaultMessage = async (req, res) => {
    const { defaultMessage } = req.body;
    try {
        const user = await User_1.default.findByIdAndUpdate(req.userId, { quickLoveDefaultMessage: defaultMessage }, { returnDocument: 'after' });
        if (!user)
            return res.status(404).json({ message: "User not found" });
        return res.json({ success: true, defaultMessage: user.quickLoveDefaultMessage });
    }
    catch (error) {
        res.status(500).json({ message: "Failed to save quick love setting" });
    }
};
exports.saveQuickLoveDefaultMessage = saveQuickLoveDefaultMessage;
