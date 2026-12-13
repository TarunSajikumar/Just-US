"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEighteenPlusStatus = exports.revokeEighteenPlusMode = exports.rejectEighteenPlusMode = exports.acceptEighteenPlusMode = exports.requestEighteenPlusMode = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const _18PlusConsent_1 = __importDefault(require("../models/18PlusConsent"));
const User_1 = __importDefault(require("../models/User"));
const sockets_1 = require("../sockets");
/**
 * POST /api/18plus/request
 * Request 18+ mode from partner
 */
const requestEighteenPlusMode = async (req, res) => {
    const userId = req.userId;
    const { message } = req.body;
    try {
        const user = await User_1.default.findById(userId).populate("partner_id");
        if (!user || !user.partner_id || !user.couple_id) {
            return res.status(400).json({ message: "No active couple relationship" });
        }
        let consent = await _18PlusConsent_1.default.findOne({ coupleId: user.couple_id });
        if (consent && consent.overallStatus === "accepted") {
            return res.status(400).json({ message: "18+ mode already active for this couple" });
        }
        if (consent && consent.overallStatus === "pending") {
            return res.status(400).json({ message: "Request already pending" });
        }
        const partnerId = user.partner_id._id;
        consent = await _18PlusConsent_1.default.findOneAndUpdate({ coupleId: user.couple_id }, {
            coupleId: user.couple_id,
            requester: {
                userId: new mongoose_1.default.Types.ObjectId(userId),
                requestedAt: new Date(),
                message: message || "",
            },
            responder: {
                userId: new mongoose_1.default.Types.ObjectId(partnerId),
                status: "pending",
            },
            overallStatus: "pending",
        }, { upsert: true, new: true });
        // Notify partner via socket
        const io = (0, sockets_1.getIO)();
        if (io) {
            io.to(partnerId.toString()).emit("18plus_request_received", {
                coupleId: user.couple_id,
                requesterId: userId,
                requesterName: user.name,
                message: message || "",
                requestedAt: new Date(),
            });
        }
        return res.status(201).json({
            success: true,
            message: "Request sent to partner",
            consent,
        });
    }
    catch (error) {
        console.error("requestEighteenPlusMode error:", error);
        return res.status(500).json({ message: "Failed to send request" });
    }
};
exports.requestEighteenPlusMode = requestEighteenPlusMode;
/**
 * POST /api/18plus/accept
 * Accept 18+ mode request
 */
const acceptEighteenPlusMode = async (req, res) => {
    const userId = req.userId;
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.couple_id) {
            return res.status(400).json({ message: "No active couple relationship" });
        }
        const consent = await _18PlusConsent_1.default.findOne({ coupleId: user.couple_id });
        if (!consent) {
            return res.status(404).json({ message: "No pending request" });
        }
        if (consent.overallStatus !== "pending") {
            return res.status(400).json({ message: "Request is not pending" });
        }
        consent.responder = {
            ...(consent.responder || {}),
            userId: new mongoose_1.default.Types.ObjectId(userId),
            status: "accepted",
            respondedAt: new Date(),
        };
        consent.overallStatus = "accepted";
        consent.activatedAt = new Date();
        await consent.save();
        // Notify partner via socket
        const io = (0, sockets_1.getIO)();
        if (io && consent.requester?.userId) {
            io.to(consent.requester.userId.toString()).emit("18plus_request_accepted", {
                coupleId: user.couple_id,
                acceptedBy: userId,
                activatedAt: consent.activatedAt,
            });
        }
        return res.json({
            success: true,
            message: "18+ mode activated",
            consent,
        });
    }
    catch (error) {
        console.error("acceptEighteenPlusMode error:", error);
        return res.status(500).json({ message: "Failed to accept request" });
    }
};
exports.acceptEighteenPlusMode = acceptEighteenPlusMode;
/**
 * POST /api/18plus/reject
 * Reject 18+ mode request
 */
const rejectEighteenPlusMode = async (req, res) => {
    const userId = req.userId;
    const { reason } = req.body;
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.couple_id) {
            return res.status(400).json({ message: "No active couple relationship" });
        }
        const consent = await _18PlusConsent_1.default.findOne({ coupleId: user.couple_id });
        if (!consent) {
            return res.status(404).json({ message: "No pending request" });
        }
        if (consent.overallStatus !== "pending") {
            return res.status(400).json({ message: "Request is not pending" });
        }
        consent.responder = {
            ...(consent.responder || {}),
            userId: new mongoose_1.default.Types.ObjectId(userId),
            status: "rejected",
            respondedAt: new Date(),
            message: reason || "",
        };
        consent.overallStatus = "rejected";
        await consent.save();
        // Notify partner via socket
        const io = (0, sockets_1.getIO)();
        if (io && consent.requester?.userId) {
            io.to(consent.requester.userId.toString()).emit("18plus_request_rejected", {
                coupleId: user.couple_id,
                rejectedBy: userId,
                reason: reason || "",
            });
        }
        return res.json({
            success: true,
            message: "Request rejected",
            consent,
        });
    }
    catch (error) {
        console.error("rejectEighteenPlusMode error:", error);
        return res.status(500).json({ message: "Failed to reject request" });
    }
};
exports.rejectEighteenPlusMode = rejectEighteenPlusMode;
/**
 * POST /api/18plus/revoke
 * Revoke 18+ mode (by either partner)
 */
const revokeEighteenPlusMode = async (req, res) => {
    const userId = req.userId;
    const { reason } = req.body;
    try {
        const user = await User_1.default.findById(userId).populate("partner_id");
        if (!user || !user.couple_id) {
            return res.status(400).json({ message: "No active couple relationship" });
        }
        const consent = await _18PlusConsent_1.default.findOne({ coupleId: user.couple_id });
        if (!consent) {
            return res.status(404).json({ message: "No active consent" });
        }
        if (consent.overallStatus !== "accepted") {
            return res.status(400).json({ message: "18+ mode is not currently active" });
        }
        consent.overallStatus = "revoked";
        consent.revokedBy = {
            userId: new mongoose_1.default.Types.ObjectId(userId),
            revokedAt: new Date(),
            reason: reason || "",
        };
        await consent.save();
        // Notify partner via socket
        const io = (0, sockets_1.getIO)();
        if (io && user.partner_id) {
            const partnerId = user.partner_id._id;
            io.to(partnerId.toString()).emit("18plus_mode_revoked", {
                coupleId: user.couple_id,
                revokedBy: userId,
                revokedByName: user.name,
                reason: reason || "",
            });
        }
        return res.json({
            success: true,
            message: "18+ mode revoked",
            consent,
        });
    }
    catch (error) {
        console.error("revokeEighteenPlusMode error:", error);
        return res.status(500).json({ message: "Failed to revoke consent" });
    }
};
exports.revokeEighteenPlusMode = revokeEighteenPlusMode;
/**
 * GET /api/18plus/status
 * Get current 18+ mode status for couple
 */
const getEighteenPlusStatus = async (req, res) => {
    const userId = req.userId;
    try {
        const user = await User_1.default.findById(userId);
        if (!user || !user.couple_id) {
            return res.status(400).json({ message: "No active couple relationship" });
        }
        const consent = await _18PlusConsent_1.default.findOne({ coupleId: user.couple_id });
        if (!consent) {
            return res.json({
                status: "not_requested",
                consent: null,
            });
        }
        return res.json({
            status: consent.overallStatus,
            consent,
        });
    }
    catch (error) {
        console.error("getEighteenPlusStatus error:", error);
        return res.status(500).json({ message: "Failed to fetch status" });
    }
};
exports.getEighteenPlusStatus = getEighteenPlusStatus;
