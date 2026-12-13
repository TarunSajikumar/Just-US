"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const inviteSchema = new mongoose_1.default.Schema({
    code: {
        type: String,
        unique: true,
        required: true,
    },
    created_by: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    used_by: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
    },
    status: {
        type: String,
        enum: ["pending", "used", "cancelled"],
        default: "pending",
    },
    expires_at: {
        type: Date,
    },
}, {
    timestamps: true,
});
exports.default = mongoose_1.default.model("Invite", inviteSchema);
