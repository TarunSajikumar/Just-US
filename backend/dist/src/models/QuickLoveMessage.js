"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const quickLoveMessageSchema = new mongoose_1.default.Schema({
    couple_id: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "Couple",
        required: true,
    },
    text: {
        type: String,
        required: true,
    },
    emoji: {
        type: String,
        default: "💕",
    },
    sender_id: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
}, {
    timestamps: true,
});
const QuickLoveMessage = mongoose_1.default.model("QuickLoveMessage", quickLoveMessageSchema);
exports.default = QuickLoveMessage;
