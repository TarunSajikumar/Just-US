"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteGoal = exports.updateGoalProgress = exports.createGoal = exports.getGoals = void 0;
const Goal_1 = __importDefault(require("../models/Goal"));
const User_1 = __importDefault(require("../models/User"));
const Activity_1 = __importDefault(require("../models/Activity"));
const sockets_1 = require("../sockets");
// Helper: log activity
async function logActivity(coupleId, actorId, actionType, details) {
    try {
        await Activity_1.default.create({ coupleId, actorId, actionType, details });
    }
    catch (_) { }
}
// GET /api/goals
const getGoals = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId);
        if (!user?.couple_id)
            return res.json([]);
        const goals = await Goal_1.default.find({ coupleId: user.couple_id }).sort({
            completed: 1,
            createdAt: -1,
        });
        res.json(goals);
    }
    catch (err) {
        res.status(500).json({ message: "Failed to fetch goals" });
    }
};
exports.getGoals = getGoals;
// POST /api/goals
const createGoal = async (req, res) => {
    try {
        const { title, target, emoji } = req.body;
        const user = await User_1.default.findById(req.userId);
        if (!user?.couple_id)
            return res.status(400).json({ message: "Not in a couple" });
        if (!title || !target)
            return res.status(400).json({ message: "Title and target required" });
        const goal = await Goal_1.default.create({
            coupleId: user.couple_id,
            createdBy: user._id,
            title: title.trim(),
            emoji: emoji || "🎯",
            target: Math.max(1, parseInt(target)),
        });
        await logActivity(user.couple_id, user._id, "goal_created", {
            title,
            emoji: emoji || "🎯",
        });
        // Real-time push to partner
        try {
            const io = (0, sockets_1.getIO)();
            if (io && user.partner_id) {
                const room = (0, sockets_1.getCoupleRoomId)(user._id, user.partner_id);
                io.to(room).emit("goal_created", {
                    goal,
                    actorName: user.name,
                });
            }
        }
        catch (_) { }
        res.status(201).json(goal);
    }
    catch (err) {
        res.status(500).json({ message: "Failed to create goal" });
    }
};
exports.createGoal = createGoal;
// PATCH /api/goals/:id/progress
const updateGoalProgress = async (req, res) => {
    try {
        const { increment = 1 } = req.body;
        const user = await User_1.default.findById(req.userId);
        const goal = await Goal_1.default.findById(req.params.id);
        if (!goal)
            return res.status(404).json({ message: "Goal not found" });
        if (String(goal.coupleId) !== String(user?.couple_id))
            return res.status(403).json({ message: "Not your goal" });
        if (goal.completed)
            return res.json(goal);
        const prevCurrent = goal.current;
        const newCurrent = Math.min(goal.current + increment, goal.target);
        goal.current = newCurrent;
        if (newCurrent >= goal.target) {
            goal.completed = true;
            goal.completedAt = new Date();
            await logActivity(user.couple_id, user._id, "goal_completed", {
                title: goal.title,
            });
        }
        else {
            await logActivity(user.couple_id, user._id, "goal_updated", {
                title: goal.title,
                current: newCurrent,
                target: goal.target,
            });
        }
        await goal.save();
        // Real-time sync
        try {
            const io = (0, sockets_1.getIO)();
            if (io && user?.partner_id) {
                const room = (0, sockets_1.getCoupleRoomId)(user._id, user.partner_id);
                const event = goal.completed ? "goal_completed" : "goal_updated";
                io.to(room).emit(event, {
                    goal,
                    actorName: user.name,
                });
                // Milestone notifications at 50% and 75%
                if (!goal.completed) {
                    const prevPct = (prevCurrent / goal.target) * 100;
                    const newPct = (newCurrent / goal.target) * 100;
                    if (prevPct < 50 && newPct >= 50) {
                        io.to(room).emit("goal_milestone", {
                            goal,
                            milestone: 50,
                            actorName: user.name,
                        });
                    }
                    else if (prevPct < 75 && newPct >= 75) {
                        io.to(room).emit("goal_milestone", {
                            goal,
                            milestone: 75,
                            actorName: user.name,
                        });
                    }
                }
            }
        }
        catch (_) { }
        res.json(goal);
    }
    catch (err) {
        res.status(500).json({ message: "Failed to update goal" });
    }
};
exports.updateGoalProgress = updateGoalProgress;
// DELETE /api/goals/:id
const deleteGoal = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId);
        const goal = await Goal_1.default.findById(req.params.id);
        if (!goal)
            return res.status(404).json({ message: "Goal not found" });
        if (String(goal.coupleId) !== String(user?.couple_id))
            return res.status(403).json({ message: "Not your goal" });
        await goal.deleteOne();
        // Real-time sync
        try {
            const io = (0, sockets_1.getIO)();
            if (io && user?.partner_id) {
                const room = (0, sockets_1.getCoupleRoomId)(user._id, user.partner_id);
                io.to(room).emit("goal_deleted", {
                    goalId: req.params.id,
                    actorName: user.name,
                });
            }
        }
        catch (_) { }
        res.json({ success: true });
    }
    catch (err) {
        res.status(500).json({ message: "Failed to delete goal" });
    }
};
exports.deleteGoal = deleteGoal;
