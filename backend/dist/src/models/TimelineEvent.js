"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const timelineEventSchema = new mongoose_1.default.Schema({
    couple_id: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Couple',
        required: true,
    },
    created_by: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80,
    },
    description: {
        type: String,
        trim: true,
        maxlength: 300,
        default: '',
    },
    date: {
        type: Date,
        required: true,
    },
    type: {
        type: String,
        enum: ['milestone', 'memory', 'date', 'custom'],
        default: 'custom',
    },
}, {
    timestamps: true,
});
// Index for fast couple timeline queries sorted by date
timelineEventSchema.index({ couple_id: 1, date: -1 });
exports.default = mongoose_1.default.model('TimelineEvent', timelineEventSchema);
