"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const coupleSchema = new mongoose_1.default.Schema({
    users: [
        {
            type: mongoose_1.default.Schema.Types.ObjectId,
            ref: "User",
        },
    ],
    relationshipStartDate: {
        type: Date,
        default: Date.now,
    },
    coupleFeatureStatus: {
        type: String,
        enum: ["pending", "active", "declined", null],
        default: null,
    },
    coupleFeatureRequester: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
        default: null,
    },
    connectionLevel: {
        type: Number,
        default: 75,
    },
    gameStreak: {
        type: Number,
        default: 0,
    },
    lastStreakDate: {
        type: Date,
        default: null,
    },
    streakHistory: [
        {
            date: String,
            completedBy: [{ type: mongoose_1.default.Schema.Types.ObjectId, ref: "User" }],
        },
    ],
}, {
    timestamps: true,
});
exports.default = mongoose_1.default.model("Couple", coupleSchema);
