import fs from "fs";
import path from "path";
import { Response } from "express";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import HiddenMedia from "../models/HiddenMedia";
import GalleryLock from "../models/GalleryLock";
import Message from "../models/Message";
import User from "../models/User";
import { AuthRequest } from "../middleware/auth.middleware";
import { UPLOADS_ROOT } from "../middleware/uploadMiddleware";

const formatHiddenItem = (doc: any) => ({
  id: String(doc._id),
  user_id: String(doc.user_id),
  couple_id: doc.couple_id || null,
  media_url: doc.media_url,
  media_type: doc.media_type === "video" ? "video" : "photo",
  caption: doc.caption || null,
  source: doc.source || "local_import",
  source_message_id: doc.source_message_id ? String(doc.source_message_id) : null,
  original_filename: doc.original_filename || null,
  created_at: doc.createdAt,
});

// ─── Lock Endpoints ──────────────────────────────────────────────────────────

export const getGalleryLockStatus = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const doc = await GalleryLock.findOne({ userId }).select("+pinHash");
    if (!doc) {
      return res.json({
        isLockEnabled: false,
        hasPin: false,
        pinLength: 4,
        biometricEnabled: false,
        lockedUntil: null,
      });
    }
    return res.json({
      isLockEnabled: Boolean(doc.isLockEnabled),
      hasPin: Boolean(doc.pinHash),
      pinLength: doc.pinLength || 4,
      biometricEnabled: Boolean(doc.biometricEnabled),
      lockedUntil: doc.lockedUntil && doc.lockedUntil > new Date() ? doc.lockedUntil : null,
    });
  } catch (err) {
    console.error("getGalleryLockStatus error:", err);
    return res.status(500).json({ message: "Failed to load gallery lock status" });
  }
};

export const setupGalleryLock = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { pin, biometricEnabled = false } = req.body;

  if (typeof pin !== "string" || !/^\d{4,6}$/.test(pin.trim())) {
    return res.status(400).json({ message: "PIN must be 4 to 6 digits" });
  }

  try {
    const cleanPin = pin.trim();
    const pinHash = await bcrypt.hash(cleanPin, 10);

    const doc = await GalleryLock.findOneAndUpdate(
      { userId },
      {
        $set: {
          isLockEnabled: true,
          pinHash,
          pinLength: cleanPin.length,
          biometricEnabled: Boolean(biometricEnabled),
          failedAttempts: 0,
          lockedUntil: null,
        },
      },
      { new: true, upsert: true }
    );

    return res.status(201).json({
      success: true,
      lock: {
        isLockEnabled: doc.isLockEnabled,
        hasPin: true,
        pinLength: doc.pinLength,
        biometricEnabled: doc.biometricEnabled,
        lockedUntil: null,
      },
    });
  } catch (err) {
    console.error("setupGalleryLock error:", err);
    return res.status(500).json({ message: "Failed to configure gallery lock" });
  }
};

export const verifyGalleryLock = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { pin, biometric } = req.body;

  try {
    const doc = await GalleryLock.findOne({ userId }).select("+pinHash");
    if (!doc || !doc.isLockEnabled) {
      return res.json({ success: true, message: "Gallery lock not enabled" });
    }

    if (doc.lockedUntil && doc.lockedUntil > new Date()) {
      const minutesLeft = Math.ceil((doc.lockedUntil.getTime() - Date.now()) / 60000);
      return res.status(429).json({
        message: `Too many failed attempts. Try again in ${minutesLeft} minute(s).`,
        lockedUntil: doc.lockedUntil,
      });
    }

    let verified = false;
    if (biometric === true && doc.biometricEnabled) {
      verified = true;
    } else if (typeof pin === "string" && doc.pinHash) {
      verified = await bcrypt.compare(pin.trim(), doc.pinHash);
    }

    if (!verified) {
      doc.failedAttempts = (doc.failedAttempts || 0) + 1;
      if (doc.failedAttempts >= 5) {
        doc.lockedUntil = new Date(Date.now() + 5 * 60 * 1000);
      }
      await doc.save();
      return res.status(403).json({
        message: "Incorrect PIN",
        attemptsRemaining: Math.max(0, 5 - doc.failedAttempts),
        lockedUntil: doc.lockedUntil,
      });
    }

    doc.failedAttempts = 0;
    doc.lockedUntil = null;
    await doc.save();

    return res.json({ success: true });
  } catch (err) {
    console.error("verifyGalleryLock error:", err);
    return res.status(500).json({ message: "Failed to verify gallery lock" });
  }
};

export const changeGalleryPin = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { oldPin, newPin } = req.body;

  if (typeof newPin !== "string" || !/^\d{4,6}$/.test(newPin.trim())) {
    return res.status(400).json({ message: "New PIN must be 4 to 6 digits" });
  }

  try {
    const doc = await GalleryLock.findOne({ userId }).select("+pinHash");
    if (!doc || !doc.pinHash) {
      return res.status(400).json({ message: "No PIN configured yet" });
    }

    const match = await bcrypt.compare(String(oldPin || "").trim(), doc.pinHash);
    if (!match) {
      return res.status(403).json({ message: "Current PIN is incorrect" });
    }

    const cleanNew = newPin.trim();
    doc.pinHash = await bcrypt.hash(cleanNew, 10);
    doc.pinLength = cleanNew.length;
    doc.failedAttempts = 0;
    doc.lockedUntil = null;
    await doc.save();

    return res.json({
      success: true,
      lock: {
        isLockEnabled: doc.isLockEnabled,
        hasPin: true,
        pinLength: doc.pinLength,
        biometricEnabled: doc.biometricEnabled,
        lockedUntil: null,
      },
    });
  } catch (err) {
    console.error("changeGalleryPin error:", err);
    return res.status(500).json({ message: "Failed to update PIN" });
  }
};

export const updateGalleryLockSettings = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { isLockEnabled, biometricEnabled, pin } = req.body;

  try {
    const doc = await GalleryLock.findOne({ userId }).select("+pinHash");
    if (!doc) {
      return res.status(400).json({ message: "Set up a PIN lock first" });
    }

    // Require PIN verification when disabling lock
    if (isLockEnabled === false && doc.isLockEnabled && doc.pinHash) {
      const ok = await bcrypt.compare(String(pin || "").trim(), doc.pinHash);
      if (!ok) {
        return res.status(403).json({ message: "Enter current PIN to disable lock" });
      }
    }

    if (typeof isLockEnabled === "boolean") {
      if (isLockEnabled && !doc.pinHash) {
        return res.status(400).json({ message: "Set up a PIN first" });
      }
      doc.isLockEnabled = isLockEnabled;
    }

    if (typeof biometricEnabled === "boolean") {
      doc.biometricEnabled = biometricEnabled;
    }

    await doc.save();

    return res.json({
      success: true,
      lock: {
        isLockEnabled: doc.isLockEnabled,
        hasPin: Boolean(doc.pinHash),
        pinLength: doc.pinLength,
        biometricEnabled: doc.biometricEnabled,
        lockedUntil: null,
      },
    });
  } catch (err) {
    console.error("updateGalleryLockSettings error:", err);
    return res.status(500).json({ message: "Failed to update lock settings" });
  }
};

// ─── Hidden Media Endpoints ──────────────────────────────────────────────────

export const getHiddenMedia = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const docs = await HiddenMedia.find({ user_id: userId }).sort({ createdAt: -1 });
    return res.json({ items: docs.map(formatHiddenItem) });
  } catch (err) {
    console.error("getHiddenMedia error:", err);
    return res.status(500).json({ message: "Failed to load hidden gallery" });
  }
};

export const importHiddenMedia = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { mediaType, caption } = req.body;

  if (!req.file) {
    return res.status(400).json({ message: "No media file provided" });
  }

  try {
    const user = await User.findById(userId).select("couple_id");
    const resolvedType =
      mediaType === "video" || req.file.mimetype?.startsWith("video/")
        ? "video"
        : "photo";

    let mediaUrl =
      (req.file as any).secure_url ||
      (typeof req.file.path === "string" && /^https?:\/\//i.test(req.file.path)
        ? req.file.path
        : "");

    if (!mediaUrl && req.file.filename) {
      mediaUrl = `/uploads/chat/${req.file.filename}`;
    }

    if (!mediaUrl && req.file.buffer) {
      const b64 = req.file.buffer.toString("base64");
      const mime =
        req.file.mimetype || (resolvedType === "video" ? "video/mp4" : "image/jpeg");
      mediaUrl = `data:${mime};base64,${b64}`;
    }

    const doc = await HiddenMedia.create({
      user_id: new mongoose.Types.ObjectId(userId),
      couple_id: user?.couple_id || null,
      media_url: mediaUrl,
      media_type: resolvedType,
      caption: typeof caption === "string" && caption.trim() ? caption.trim() : null,
      source: "local_import",
      original_filename: req.file.originalname || null,
    });

    return res.status(201).json({ item: formatHiddenItem(doc) });
  } catch (err) {
    console.error("importHiddenMedia error:", err);
    return res.status(500).json({ message: "Failed to import media to hidden gallery" });
  }
};

export const addFromChatToHiddenGallery = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { messageId, mediaUrl, mediaType, caption } = req.body;

  try {
    const user = await User.findById(userId).select("couple_id");
    let resolvedUrl = typeof mediaUrl === "string" ? mediaUrl.trim() : "";
    let resolvedType: "photo" | "video" = mediaType === "video" ? "video" : "photo";
    let resolvedCaption: string | null =
      typeof caption === "string" && caption.trim() ? caption.trim() : null;
    let sourceMsgObjId: mongoose.Types.ObjectId | null = null;

    if (messageId && mongoose.Types.ObjectId.isValid(messageId)) {
      const msg: any = await Message.findById(messageId);
      if (!msg) {
        return res.status(404).json({ message: "Chat message not found" });
      }
      const isParticipant =
        String(msg.sender_id) === String(userId) || String(msg.receiver_id) === String(userId);
      if (!isParticipant) {
        return res.status(403).json({ message: "Not authorized to access this chat media" });
      }
      if (!msg.media_url) {
        return res.status(400).json({ message: "Message has no media attachment" });
      }
      sourceMsgObjId = msg._id;
      resolvedUrl = msg.media_url;
      resolvedType = msg.media_type === "video" ? "video" : "photo";
      if (!resolvedCaption && msg.message) {
        resolvedCaption = msg.message;
      }

      const existing = await HiddenMedia.findOne({
        user_id: userId,
        source_message_id: sourceMsgObjId,
      });
      if (existing) {
        return res.json({ item: formatHiddenItem(existing), alreadySaved: true });
      }
    }

    if (!resolvedUrl) {
      return res.status(400).json({ message: "Media URL or valid messageId is required" });
    }

    const doc = await HiddenMedia.create({
      user_id: new mongoose.Types.ObjectId(userId),
      couple_id: user?.couple_id || null,
      media_url: resolvedUrl,
      media_type: resolvedType,
      caption: resolvedCaption,
      source: "chat",
      source_message_id: sourceMsgObjId,
    });

    return res.status(201).json({ item: formatHiddenItem(doc), alreadySaved: false });
  } catch (err) {
    console.error("addFromChatToHiddenGallery error:", err);
    return res.status(500).json({ message: "Failed to hide chat media in gallery" });
  }
};

export const deleteHiddenMedia = async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const id = String(req.params.id || "");

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: "Invalid hidden media ID" });
  }

  try {
    const doc = await HiddenMedia.findOneAndDelete({
      _id: id,
      user_id: userId,
    });

    if (!doc) {
      return res.status(404).json({ message: "Hidden item not found" });
    }

    // Remove local uploaded file if no other HiddenMedia or Message references it
    if (typeof doc.media_url === "string" && doc.media_url.startsWith("/uploads/chat/")) {
      const [otherHidden, otherMsg] = await Promise.all([
        HiddenMedia.exists({ media_url: doc.media_url }),
        Message.exists({ media_url: doc.media_url }),
      ]);
      if (!otherHidden && !otherMsg) {
        const filename = path.basename(doc.media_url);
        const filePath = path.join(UPLOADS_ROOT, "chat", filename);
        fs.promises.unlink(filePath).catch(() => {});
      }
    }

    return res.json({ success: true });
  } catch (err) {
    console.error("deleteHiddenMedia error:", err);
    return res.status(500).json({ message: "Failed to delete hidden media" });
  }
};
