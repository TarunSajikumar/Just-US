"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteTimelineEvent = exports.createTimelineEvent = exports.getTimelineEvents = void 0;
const User_1 = __importDefault(require("../models/User"));
const TimelineEvent_1 = __importDefault(require("../models/TimelineEvent"));
const Activity_1 = __importDefault(require("../models/Activity"));
const sockets_1 = require("../sockets");
/**
 * GET /api/timeline/:coupleId
 * Returns all timeline events for a couple, sorted by date (newest first).
 */
const getTimelineEvents = async (req, res) => {
    const userId = req.userId;
    const { coupleId } = req.params;
    if (!coupleId) {
        return res.status(400).json({ message: "coupleId is required" });
    }
    try {
        // Verify user belongs to this couple
        const user = await User_1.default.findOne({ _id: userId, couple_id: coupleId });
        if (!user) {
            return res.status(403).json({ message: "Not authorized for this couple" });
        }
        const events = await TimelineEvent_1.default.find({ couple_id: coupleId }).sort({ date: -1 });
        return res.json({ events });
    }
    catch (error) {
        console.error("getTimelineEvents error:", error);
        return res.status(500).json({ message: "Failed to fetch timeline events" });
    }
};
exports.getTimelineEvents = getTimelineEvents;
/**
 * POST /api/timeline
 * Body: { coupleId, title, description, date, type }
 * Adds a new event to the couple's timeline.
 */
const createTimelineEvent = async (req, res) => {
    const userId = req.userId;
    const { coupleId, title, description, date, type } = req.body;
    if (!coupleId || !title || !date) {
        return res.status(400).json({ message: "coupleId, title, and date are required" });
    }
    try {
        // Verify user belongs to this couple
        const user = await User_1.default.findOne({ _id: userId, couple_id: coupleId });
        if (!user) {
            return res.status(403).json({ message: "Not authorized for this couple" });
        }
        const event = await TimelineEvent_1.default.create({
            couple_id: coupleId,
            created_by: userId,
            title,
            description,
            date: new Date(date),
            type: type || "custom",
        });
        // Log Activity
        try {
            await Activity_1.default.create({
                coupleId: coupleId,
                actorId: userId,
                actionType: "timeline_added",
                details: { title },
            });
        }
        catch (_) { }
        // Real-time emit to partner
        try {
            const io = (0, sockets_1.getIO)();
            if (io && user.partner_id) {
                io.to(user.partner_id.toString()).emit("timeline_added", {
                    event,
                    actorName: user.name,
                });
            }
        }
        catch (_) { }
        return res.status(201).json({ event });
    }
    catch (error) {
        console.error("createTimelineEvent error:", error);
        return res.status(500).json({ message: "Failed to create timeline event" });
    }
};
exports.createTimelineEvent = createTimelineEvent;
/**
 * DELETE /api/timeline/:eventId
 */
const deleteTimelineEvent = async (req, res) => {
    const userId = req.userId;
    const { eventId } = req.params;
    try {
        const event = await TimelineEvent_1.default.findById(eventId);
        if (!event) {
            return res.status(404).json({ message: "Event not found" });
        }
        // Verify user belongs to the couple of this event
        const user = await User_1.default.findOne({ _id: userId, couple_id: event.couple_id.toString() });
        if (!user) {
            return res.status(403).json({ message: "Not authorized to delete this event" });
        }
        await TimelineEvent_1.default.findByIdAndDelete(eventId);
        return res.json({ success: true, message: "Event deleted" });
    }
    catch (error) {
        console.error("deleteTimelineEvent error:", error);
        return res.status(500).json({ message: "Failed to delete event" });
    }
};
exports.deleteTimelineEvent = deleteTimelineEvent;
