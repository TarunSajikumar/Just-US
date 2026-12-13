"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const messageHeartSchema = new mongoose_1.default.Schema({
    messageId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "Message",
        required: true,
    },
    userId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    coupleId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "Couple",
        required: true,
    },
    heartType: {
        type: String,
        enum: ["heart", "loved", "laughed", "surprised", "sad", "angry"],
        default: "heart",
    },
}, { timestamps: true });
// Ensure one heart per user per message
messageHeartSchema.index({ messageId: 1, userId: 1 }, { unique: true });
messageHeartSchema.index({ coupleId: 1, createdAt: -1 });
exports.default = mongoose_1.default.model("MessageHeart", messageHeartSchema);
