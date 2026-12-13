"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllNotes = exports.getPartnerNote = exports.saveNote = void 0;
const Note_1 = __importDefault(require("../models/Note"));
const User_1 = __importDefault(require("../models/User"));
const Activity_1 = __importDefault(require("../models/Activity"));
const achievement_service_1 = require("../services/achievement.service");
const sockets_1 = require("../sockets");
const saveNote = async (req, res) => {
    try {
        const { content } = req.body;
        const userId = req.userId;
        if (!content?.trim()) {
            return res.status(400).json({ message: "Content is required" });
        }
        const user = await User_1.default.findById(userId);
        if (!user?.couple_id) {
            return res.status(400).json({ message: "Not connected to a couple" });
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const updatedNote = await Note_1.default.findOneAndUpdate({
            userId: user._id,
            createdAt: { $gte: today },
        }, {
            userId: user._id,
            coupleId: user.couple_id,
            content: content.trim(),
        }, {
            upsert: true,
            new: true,
        });
        // Unlock FIRST_NOTE achievement
        await (0, achievement_service_1.unlockAchievement)(user.couple_id.toString(), "FIRST_NOTE");
        // Log Activity
        try {
            await Activity_1.default.create({
                coupleId: user.couple_id,
                actorId: user._id,
                actionType: "love_note_sent",
                details: { content: content.trim() },
            });
        }
        catch (_) { }
        // Real-time emit to partner
        try {
            const io = (0, sockets_1.getIO)();
            if (io && user.partner_id) {
                const room = (0, sockets_1.getCoupleRoomId)(user._id, user.partner_id);
                io.to(room).emit("new_love_note", {
                    content: content.trim(),
                    createdAt: updatedNote.createdAt,
                    actorName: user.name,
                });
            }
        }
        catch (_) { }
        res.json({
            success: true,
            note: updatedNote,
        });
    }
    catch (error) {
        console.error("Save note error:", error);
        res.status(500).json({ message: "Failed to save note" });
    }
};
exports.saveNote = saveNote;
const getPartnerNote = async (req, res) => {
    try {
        const userId = req.userId;
        const user = await User_1.default.findById(userId);
        if (!user?.partner_id) {
            return res.json(null);
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const note = await Note_1.default.findOne({
            userId: user.partner_id,
            createdAt: { $gte: today },
        }).sort({ createdAt: -1 });
        res.json(note);
    }
    catch (error) {
        console.error("Get partner note error:", error);
        res.status(500).json({ message: "Failed to fetch note" });
    }
};
exports.getPartnerNote = getPartnerNote;
const getAllNotes = async (req, res) => {
    try {
        const userId = req.userId;
        const user = await User_1.default.findById(userId);
        if (!user?.couple_id) {
            return res.status(400).json({ message: "Not connected to a couple" });
        }
        // Get all notes for the couple, sorted by date (newest first)
        const notes = await Note_1.default.find({
            coupleId: user.couple_id,
        }).sort({ createdAt: -1 });
        res.json(notes);
    }
    catch (error) {
        console.error("Get all notes error:", error);
        res.status(500).json({ message: "Failed to fetch notes" });
    }
};
exports.getAllNotes = getAllNotes;
