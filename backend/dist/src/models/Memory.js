"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const memorySchema = new mongoose_1.default.Schema({
    couple_id: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "Couple",
        required: true,
    },
    image_url: {
        type: String,
        required: true,
    },
    caption: {
        type: String,
    },
}, {
    timestamps: true,
});
exports.default = mongoose_1.default.model("Memory", memorySchema);
