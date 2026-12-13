"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const appLockSettingsSchema = new mongoose_1.default.Schema({
    userId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    isLockEnabled: {
        type: Boolean,
        default: false,
    },
    lockType: {
        type: String,
        enum: ["pin", "biometric"],
        default: "pin",
    },
    pinHash: {
        type: String,
        select: false,
    },
    biometricEnabled: {
        type: Boolean,
        default: false,
    },
    biometricType: {
        type: String,
        enum: ["fingerprint", "faceId", "iris"],
    },
    lockOnAppStart: {
        type: Boolean,
        default: true,
    },
    lockOnAppBackground: {
        type: Boolean,
        default: true,
    },
    lockTimeoutMinutes: {
        type: Number,
        default: 5,
        min: 1,
        max: 60,
    },
    failedAttempts: {
        type: Number,
        default: 0,
    },
    lockedUntil: {
        type: Date,
    },
    lastUnlockTime: {
        type: Date,
    },
}, { timestamps: true });
appLockSettingsSchema.index({ userId: 1 }, { unique: true });
exports.default = mongoose_1.default.model("AppLockSettings", appLockSettingsSchema);
