"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const ActivitySchema = new mongoose_1.Schema({
    coupleId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Couple", required: true },
    actorId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    actionType: {
        type: String,
        enum: [
            "goal_created",
            "goal_updated",
            "goal_completed",
            "poll_created",
            "poll_voted",
            "mood_updated",
            "love_note_sent",
            "memory_added",
            "timeline_added",
            "miss_you_ping",
        ],
        required: true,
    },
    details: { type: mongoose_1.Schema.Types.Mixed, default: {} },
}, { timestamps: true });
ActivitySchema.index({ coupleId: 1, createdAt: -1 });
exports.default = mongoose_1.default.model("Activity", ActivitySchema);
