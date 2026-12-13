"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMoodHistory = exports.getMyMood = exports.getPartnerMood = exports.saveMood = void 0;
const Mood_1 = __importDefault(require("../models/Mood"));
const User_1 = __importDefault(require("../models/User"));
const Activity_1 = __importDefault(require("../models/Activity"));
const sockets_1 = require("../sockets");
const saveMood = async (req, res) => {
    try {
        const { mood, emoji } = req.body;
        const userId = req.userId;
        if (!mood) {
            return res.status(400).json({ message: "Mood is required" });
        }
        const user = await User_1.default.findById(userId);
        if (!user?.couple_id) {
            return res.status(400).json({
                message: "Not connected to a couple",
            });
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const updatedMood = await Mood_1.default.findOneAndUpdate({
            userId: user._id,
            createdAt: { $gte: today },
        }, {
            userId: user._id,
            coupleId: user.couple_id,
            mood,
            emoji,
        }, {
            upsert: true,
            new: true,
        });
        // Log Activity
        try {
            await Activity_1.default.create({
                coupleId: user.couple_id,
                actorId: user._id,
                actionType: "mood_updated",
                details: { mood, emoji },
            });
        }
        catch (_) { }
        // Real-time emit to partner
        try {
            const io = (0, sockets_1.getIO)();
            if (io && user.partner_id) {
                const room = (0, sockets_1.getCoupleRoomId)(user._id, user.partner_id);
                io.to(room).emit("partner_mood_updated", {
                    mood,
                    emoji,
                    actorName: user.name,
                });
            }
        }
        catch (_) { }
        res.json({
            success: true,
            mood: updatedMood.mood,
            emoji: updatedMood.emoji,
        });
    }
    catch (error) {
        console.error("Save mood error:", error);
        res.status(500).json({
            message: "Failed to save mood",
        });
    }
};
exports.saveMood = saveMood;
const getPartnerMood = async (req, res) => {
    try {
        const userId = req.userId;
        const user = await User_1.default.findById(userId);
        if (!user?.partner_id) {
            return res.json(null);
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const mood = await Mood_1.default.findOne({
            userId: user.partner_id,
            createdAt: {
                $gte: today,
            },
        });
        res.json(mood);
    }
    catch (error) {
        console.error("Get partner mood error:", error);
        res.status(500).json({
            message: "Failed to fetch mood",
        });
    }
};
exports.getPartnerMood = getPartnerMood;
const getMyMood = async (req, res) => {
    try {
        const userId = req.userId;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const mood = await Mood_1.default.findOne({
            userId,
            createdAt: {
                $gte: today,
            },
        });
        res.json(mood);
    }
    catch (error) {
        console.error("Get my mood error:", error);
        res.status(500).json({
            message: "Failed to fetch mood",
        });
    }
};
exports.getMyMood = getMyMood;
const getMoodHistory = async (req, res) => {
    try {
        const userId = req.userId;
        const moods = await Mood_1.default.find({ userId })
            .sort({ createdAt: -1 })
            .limit(7);
        const history = moods.map(m => ({
            mood: m.emoji || m.mood,
            date: m.createdAt,
        }));
        res.json(history.reverse());
    }
    catch (error) {
        console.error("Get mood history error:", error);
        res.status(500).json({
            message: "Failed to fetch mood history",
        });
    }
};
exports.getMoodHistory = getMoodHistory;
