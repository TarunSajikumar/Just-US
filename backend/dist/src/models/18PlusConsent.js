"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const eighteenPlusConsentSchema = new mongoose_1.default.Schema({
    coupleId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "Couple",
        required: true,
    },
    requester: {
        userId: {
            type: mongoose_1.default.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        requestedAt: {
            type: Date,
            default: Date.now,
        },
        message: {
            type: String,
            default: "",
        },
    },
    responder: {
        userId: {
            type: mongoose_1.default.Schema.Types.ObjectId,
            ref: "User",
        },
        status: {
            type: String,
            enum: ["pending", "accepted", "rejected"],
            default: "pending",
        },
        respondedAt: {
            type: Date,
        },
        message: {
            type: String,
            default: "",
        },
    },
    overallStatus: {
        type: String,
        enum: ["pending", "accepted", "rejected", "revoked"],
        default: "pending",
    },
    activatedAt: {
        type: Date,
    },
    revokedBy: {
        userId: {
            type: mongoose_1.default.Schema.Types.ObjectId,
            ref: "User",
        },
        revokedAt: {
            type: Date,
        },
        reason: {
            type: String,
            default: "",
        },
    },
}, { timestamps: true });
// Ensure only one consent record per couple
eighteenPlusConsentSchema.index({ coupleId: 1 }, { unique: true });
exports.default = mongoose_1.default.model("18PlusConsent", eighteenPlusConsentSchema);
