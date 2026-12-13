"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const pushNotificationLogSchema = new mongoose_1.default.Schema({
    userId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    notificationType: {
        type: String,
        enum: [
            "message",
            "love_note",
            "memory",
            "heart_reaction",
            "quick_love",
            "period_reminder",
            "period_starting",
            "ovulation_day",
            "pms_reminder",
            "18plus_request",
            "event_reminder",
            "partner_online",
            "other",
        ],
        required: true,
    },
    title: {
        type: String,
        required: true,
    },
    body: {
        type: String,
        required: true,
    },
    data: {
        type: mongoose_1.default.Schema.Types.Mixed,
        default: {},
    },
    status: {
        type: String,
        enum: ["pending", "sent", "failed", "delivery_confirmed"],
        default: "pending",
    },
    fcmToken: {
        type: String,
    },
    error: {
        type: String,
    },
    sentAt: {
        type: Date,
    },
    deliveredAt: {
        type: Date,
    },
    retryCount: {
        type: Number,
        default: 0,
    },
    maxRetries: {
        type: Number,
        default: 3,
    },
}, { timestamps: true });
// Index for efficient queries
pushNotificationLogSchema.index({ userId: 1, createdAt: -1 });
pushNotificationLogSchema.index({ status: 1, createdAt: -1 });
pushNotificationLogSchema.index({ notificationType: 1, userId: 1 });
exports.default = mongoose_1.default.model("PushNotificationLog", pushNotificationLogSchema);
