"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const userSchema = new mongoose_1.default.Schema({
    email: {
        type: String,
        sparse: true,
        unique: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    phone: {
        type: String,
        sparse: true,
        unique: true,
        trim: true,
        index: true,
    },
    name: String,
    profile_picture: {
        type: String,
        default: null,
    },
    password: {
        type: String,
        select: false,
    },
    email_verified: {
        type: Boolean,
        default: false,
    },
    birthday: Date,
    gender: String,
    relationship_status: {
        type: String,
        default: "none",
    },
    relationship_mode: {
        type: String,
        default: "NONE",
    },
    invite_code: {
        type: String,
        default: null,
    },
    partner_id: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
    },
    couple_id: String,
    partnerNickname: {
        type: String,
        default: "",
    },
    partnerPingMessage: {
        type: String,
        default: "I miss you, where are you? ❤️",
    },
    fcmToken: {
        type: String,
        default: null,
    },
    isOnline: {
        type: Boolean,
        default: false,
    },
    lastSeen: {
        type: Date,
        default: null,
    },
    lastHeartbeat: {
        type: Date,
        default: null,
    },
    notificationsEnabled: {
        type: Boolean,
        default: false,
    },
    preferences: {
        language: { type: String, default: 'en' },
        fontSize: { type: String, enum: ['small', 'medium', 'large'], default: 'medium' },
        quickLoveNotifications: { type: Boolean, default: true },
    },
    quickLoveDefaultMessage: {
        type: String,
        default: "I Love You ❤️",
    },
    appLockSettings: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "AppLockSettings",
        nullable: true,
    },
}, {
    timestamps: true,
});
exports.default = mongoose_1.default.model("User", userSchema);
