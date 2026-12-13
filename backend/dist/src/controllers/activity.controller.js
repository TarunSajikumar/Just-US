"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getActivities = void 0;
const Activity_1 = __importDefault(require("../models/Activity"));
const User_1 = __importDefault(require("../models/User"));
// GET /api/activities
const getActivities = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId);
        if (!user?.couple_id)
            return res.json([]);
        const activities = await Activity_1.default.find({ coupleId: user.couple_id })
            .sort({ createdAt: -1 })
            .limit(30)
            .populate("actorId", "name");
        res.json(activities);
    }
    catch (err) {
        res.status(500).json({ message: "Failed to fetch activity feed" });
    }
};
exports.getActivities = getActivities;
