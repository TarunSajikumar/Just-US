"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteEvent = exports.createEvent = exports.getEvents = void 0;
const Event_1 = __importDefault(require("../models/Event"));
const User_1 = __importDefault(require("../models/User"));
const Activity_1 = __importDefault(require("../models/Activity"));
const sockets_1 = require("../sockets");
async function logActivity(coupleId, actorId, actionType, details) {
    try {
        await Activity_1.default.create({ coupleId, actorId, actionType, details });
    }
    catch (_) { }
}
// GET /api/events — upcoming events for the couple
const getEvents = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId);
        if (!user?.couple_id)
            return res.json([]);
        const events = await Event_1.default.find({
            coupleId: user.couple_id,
            eventDate: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        })
            .sort({ eventDate: 1 })
            .limit(10);
        res.json(events);
    }
    catch (err) {
        res.status(500).json({ message: "Failed to fetch events" });
    }
};
exports.getEvents = getEvents;
// POST /api/events
const createEvent = async (req, res) => {
    try {
        const { title, eventDate, eventType = "custom", emoji = "📅" } = req.body;
        const user = await User_1.default.findById(req.userId);
        if (!user?.couple_id)
            return res.status(400).json({ message: "Not in a couple" });
        if (!title || !eventDate)
            return res.status(400).json({ message: "Title and date required" });
        const parsedDate = new Date(eventDate);
        if (isNaN(parsedDate.getTime())) {
            return res.status(400).json({ message: "Invalid date format" });
        }
        const event = await Event_1.default.create({
            coupleId: user.couple_id,
            createdBy: user._id,
            title: title.trim(),
            eventDate: parsedDate,
            eventType,
            emoji,
        });
        await logActivity(user.couple_id, user._id, "event_created", { title, eventType, emoji });
        // Real-time push to partner
        try {
            const io = (0, sockets_1.getIO)();
            if (io && user.partner_id) {
                const room = (0, sockets_1.getCoupleRoomId)(user._id, user.partner_id);
                io.to(room).emit("event_created", {
                    event,
                    actorName: user.name,
                });
            }
        }
        catch (_) { }
        res.status(201).json(event);
    }
    catch (err) {
        res.status(500).json({ message: "Failed to create event" });
    }
};
exports.createEvent = createEvent;
// DELETE /api/events/:id
const deleteEvent = async (req, res) => {
    try {
        const user = await User_1.default.findById(req.userId);
        const event = await Event_1.default.findById(req.params.id);
        if (!event)
            return res.status(404).json({ message: "Event not found" });
        if (String(event.coupleId) !== String(user?.couple_id)) {
            return res.status(403).json({ message: "Not your event" });
        }
        await event.deleteOne();
        // Real-time push
        try {
            const io = (0, sockets_1.getIO)();
            if (io && user?.partner_id) {
                const room = (0, sockets_1.getCoupleRoomId)(user._id, user.partner_id);
                io.to(room).emit("event_deleted", { eventId: req.params.id });
            }
        }
        catch (_) { }
        res.json({ success: true });
    }
    catch (err) {
        res.status(500).json({ message: "Failed to delete event" });
    }
};
exports.deleteEvent = deleteEvent;
