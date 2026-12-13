"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.unlockAchievement = void 0;
const Achievement_1 = __importDefault(require("../models/Achievement"));
const unlockAchievement = async (coupleId, code) => {
    try {
        const existing = await Achievement_1.default.findOne({ coupleId, code });
        if (!existing) {
            await Achievement_1.default.create({
                coupleId,
                code,
                unlockedAt: new Date(),
            });
            console.log(`🏆 Achievement unlocked: ${code} for couple ${coupleId}`);
        }
    }
    catch (error) {
        console.error(`Failed to unlock achievement ${code}:`, error);
    }
};
exports.unlockAchievement = unlockAchievement;
