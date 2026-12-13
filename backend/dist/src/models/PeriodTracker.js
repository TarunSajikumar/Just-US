"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const periodTrackerSchema = new mongoose_1.default.Schema({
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
    lastPeriodDate: {
        type: Date,
        required: true,
    },
    cycleLengthDays: {
        type: Number,
        required: true,
        min: 21,
        max: 35,
        default: 28,
    },
    periodDurationDays: {
        type: Number,
        required: true,
        min: 2,
        max: 7,
        default: 5,
    },
    isPrivate: {
        type: Boolean,
        default: true,
    },
    notificationsEnabled: {
        type: Boolean,
        default: true,
    },
    reminders: {
        periodStarting: { type: Boolean, default: true },
        ovulationDay: { type: Boolean, default: false },
        pmsReminder: { type: Boolean, default: true },
    },
    history: [
        {
            startDate: Date,
            endDate: Date,
            flow: { type: String, enum: ["light", "normal", "heavy"], default: "normal" },
            symptoms: [String],
            notes: String,
            createdAt: { type: Date, default: Date.now },
        },
    ],
}, { timestamps: true });
// Index for efficient querying
periodTrackerSchema.index({ userId: 1, coupleId: 1 });
periodTrackerSchema.index({ userId: 1, lastPeriodDate: -1 });
exports.default = mongoose_1.default.model("PeriodTracker", periodTrackerSchema);
