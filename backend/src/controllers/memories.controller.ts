import fs from "fs";
import path from "path";
import { Response } from "express";
import User from "../models/User";
import Memory from "../models/Memory";
import Activity from "../models/Activity";
import { unlockAchievement } from "../services/achievement.service";
import { cloudinary, UPLOADS_ROOT } from "../middleware/uploadMiddleware";
import { getIO, getCoupleRoomId } from "../sockets";

const formatMemory = (doc: any) => ({
  id: String(doc._id),
  _id: String(doc._id),
  couple_id: String(doc.couple_id),
  image_url: doc.image_url,
  media_url: doc.image_url,
  media_type: doc.media_type === "video" ? "video" : "photo",
  title: doc.title || null,
  caption: doc.caption || null,
  memory_date: (doc.memory_date || doc.createdAt || new Date()).toISOString(),
  created_at: (doc.createdAt || new Date()).toISOString(),
  created_by: doc.created_by ? String(doc.created_by) : null,
});

const parseMemoryDate = (input?: string | null): Date => {
  if (!input || !String(input).trim()) return new Date();
  const trimmed = String(input).trim();
  // If YYYY-MM-DD is provided, anchor at noon UTC so date never shifts across local timezones
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T12:00:00.000Z`);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? new Date() : d;
};

/**
 * GET /api/memories/:coupleId
 * Returns all memories for a couple, newest memory_date first.
 */
export const getMemories = async (req: any, res: Response) => {
  const userId = req.userId;
  const { coupleId } = req.params;

  if (!coupleId) {
    return res.status(400).json({ message: "coupleId is required" });
  }

  try {
    const user = await User.findOne({ _id: userId, couple_id: coupleId });
    if (!user) {
      return res.status(403).json({ message: "Not authorized for this couple" });
    }

    const memories = await Memory.find({ couple_id: coupleId }).sort({
      memory_date: -1,
      createdAt: -1,
    });

    return res.json({ memories: (memories ?? []).map(formatMemory) });
  } catch (error) {
    console.error("getMemories error:", error);
    return res.status(500).json({ message: "Failed to fetch memories" });
  }
};

/**
 * POST /api/memories/upload
 * Multipart upload (photo or video) from local storage with optional title and date.
 */
export const uploadMemoryMedia = async (req: any, res: Response) => {
  const userId = req.userId;
  const { coupleId: bodyCoupleId, title, caption, memoryDate, mediaType } = req.body;

  if (!req.file) {
    return res.status(400).json({ message: "Media file is required" });
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    const resolvedCoupleId = bodyCoupleId || (user.couple_id ? String(user.couple_id) : "");
    if (!resolvedCoupleId || String(user.couple_id) !== String(resolvedCoupleId)) {
      return res.status(403).json({ message: "Not authorized for this couple" });
    }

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

    if (!mediaUrl) {
      return res.status(500).json({ message: "Failed to store uploaded media" });
    }

    const cleanTitle = typeof title === "string" && title.trim() ? title.trim() : null;
    const cleanCaption =
      typeof caption === "string" && caption.trim() ? caption.trim() : null;

    const memory = await Memory.create({
      couple_id: resolvedCoupleId,
      image_url: mediaUrl,
      media_type: resolvedType,
      title: cleanTitle,
      caption: cleanCaption,
      memory_date: parseMemoryDate(memoryDate),
      created_by: user._id,
    });

    await unlockAchievement(resolvedCoupleId, "FIRST_MEMORY");

    try {
      await Activity.create({
        coupleId: resolvedCoupleId,
        actorId: userId,
        actionType: "memory_added",
        details: { title: cleanTitle, caption: cleanCaption, mediaType: resolvedType },
      });
    } catch (_) {}

    const formatted = formatMemory(memory);

    try {
      const io = getIO();
      if (io && user.partner_id) {
        const room = getCoupleRoomId(user._id, user.partner_id);
        io.to(room).emit("memory_added", {
          memory: formatted,
          actorName: user.name,
        });
      }
    } catch (_) {}

    return res.status(201).json({ memory: formatted });
  } catch (error: any) {
    console.error("uploadMemoryMedia error:", error);
    return res.status(500).json({
      message: "Failed to upload memory",
      error: error.message,
    });
  }
};

/**
 * POST /api/memories
 * Body: { coupleId, imageBase64, mimeType, caption, title, memoryDate }
 * Uploads image to Cloudinary (or local uploads dir if Cloudinary isn't configured).
 */
export const createMemory = async (req: any, res: Response) => {
  const userId = req.userId;
  const { coupleId, imageBase64, mimeType, caption, title, memoryDate, mediaType } = req.body;

  if (!coupleId || !imageBase64 || !mimeType) {
    return res.status(400).json({ message: "coupleId, imageBase64 and mimeType are required" });
  }

  try {
    const user = await User.findOne({ _id: userId, couple_id: coupleId });
    if (!user) {
      return res.status(403).json({ message: "Not authorized for this couple" });
    }

    const resolvedType =
      mediaType === "video" || String(mimeType).startsWith("video/") ? "video" : "photo";

    let imageUrl = "";
    try {
      const dataUri = `data:${mimeType};base64,${imageBase64}`;
      const uploadResponse = await cloudinary.uploader.upload(dataUri, {
        folder: "just-us-memories",
        resource_type: resolvedType === "video" ? "video" : "image",
      });
      imageUrl = uploadResponse.secure_url;
    } catch (uploadError: any) {
      // Save locally to UPLOADS_ROOT when Cloudinary credentials aren't configured
      const ext = String(mimeType).split("/")[1]?.split(";")[0] || (resolvedType === "video" ? "mp4" : "jpg");
      const chatDir = path.join(UPLOADS_ROOT, "chat");
      fs.mkdirSync(chatDir, { recursive: true });
      const filename = `memory_${Date.now()}_${Math.round(Math.random() * 1e6)}.${ext}`;
      fs.writeFileSync(path.join(chatDir, filename), Buffer.from(imageBase64, "base64"));
      imageUrl = `/uploads/chat/${filename}`;
    }

    const cleanTitle = typeof title === "string" && title.trim() ? title.trim() : null;
    const cleanCaption = typeof caption === "string" && caption.trim() ? caption.trim() : null;

    const memory = await Memory.create({
      couple_id: coupleId,
      image_url: imageUrl,
      media_type: resolvedType,
      title: cleanTitle,
      caption: cleanCaption,
      memory_date: parseMemoryDate(memoryDate),
      created_by: user._id,
    });

    await unlockAchievement(coupleId, "FIRST_MEMORY");

    try {
      await Activity.create({
        coupleId,
        actorId: userId,
        actionType: "memory_added",
        details: { title: cleanTitle, caption: cleanCaption },
      });
    } catch (_) {}

    const formatted = formatMemory(memory);

    try {
      const io = getIO();
      if (io && user.partner_id) {
        const room = getCoupleRoomId(user._id, user.partner_id);
        io.to(room).emit("memory_added", {
          memory: formatted,
          actorName: user.name,
        });
      }
    } catch (_) {}

    return res.status(201).json({ memory: formatted });
  } catch (error: any) {
    console.error("createMemory error:", error);
    return res.status(500).json({
      message: "Failed to save memory record",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/memories/:id
 */
export const deleteMemory = async (req: any, res: Response) => {
  const userId = req.userId;
  const { id } = req.params;

  try {
    const memory = await Memory.findById(id);
    if (!memory) {
      return res.status(404).json({ message: "Memory not found" });
    }

    const user = await User.findOne({ _id: userId, couple_id: String(memory.couple_id) });
    if (!user) {
      return res.status(403).json({ message: "Not authorized to delete this memory" });
    }

    const storedUrl = memory.image_url;
    await Memory.deleteOne({ _id: memory._id });

    if (typeof storedUrl === "string" && storedUrl.startsWith("/uploads/chat/")) {
      const filename = path.basename(storedUrl);
      const targetPath = path.resolve(UPLOADS_ROOT, "chat", filename);
      const chatRoot = path.resolve(UPLOADS_ROOT, "chat");
      if (targetPath.startsWith(chatRoot) && fs.existsSync(targetPath)) {
        try {
          fs.unlinkSync(targetPath);
        } catch (_) {}
      }
    }

    try {
      const io = getIO();
      if (io && user.partner_id) {
        const room = getCoupleRoomId(user._id, user.partner_id);
        io.to(room).emit("memory_deleted", { id: String(memory._id) });
      }
    } catch (_) {}

    return res.json({ success: true, id: String(memory._id) });
  } catch (error: any) {
    console.error("deleteMemory error:", error);
    return res.status(500).json({ message: "Failed to delete memory" });
  }
};
