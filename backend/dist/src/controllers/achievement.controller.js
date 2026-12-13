"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAchievements = void 0;
const Achievement_1 = __importDefault(require("../models/Achievement"));
const User_1 = __importDefault(require("../models/User"));
const Couple_1 = __importDefault(require("../models/Couple"));
const achievement_service_1 = require("../services/achievement.service");
const getAchievements = async (req, res) => {
    const userId = req.userId;
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.couple_id) {
            return res.json({ achievements: [] });
        }
        const couple = await Couple_1.default.findById(user.couple_id);
        if (!couple) {
            return res.json({ achievements: [] });
        }
        // Calculate days together
        const start = new Date(couple.relationshipStartDate || couple.createdAt);
        const now = new Date();
        const diffMs = now.getTime() - start.getTime();
        const daysTogether = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
        // Automatically check and unlock time milestones
        if (daysTogether >= 100) {
            await (0, achievement_service_1.unlockAchievement)(user.couple_id, "100_DAYS");
        }
        if (daysTogether >= 365) {
            await (0, achievement_service_1.unlockAchievement)(user.couple_id, "365_DAYS");
        }
        const achievements = await Achievement_1.default.find({ coupleId: user.couple_id }).sort({ unlockedAt: -1 });
        res.json({
            success: true,
            achievements,
            daysTogether,
        });
    }
    catch (error) {
        console.error("Get achievements error:", error);
        res.status(500).json({ message: "Failed to fetch achievements" });
    }
};
exports.getAchievements = getAchievements;
