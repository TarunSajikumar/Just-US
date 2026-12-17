import express from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import { upload } from "../middleware/uploadMiddleware";
import {
  getGalleryLockStatus,
  setupGalleryLock,
  verifyGalleryLock,
  changeGalleryPin,
  updateGalleryLockSettings,
  getHiddenMedia,
  importHiddenMedia,
  addFromChatToHiddenGallery,
  deleteHiddenMedia,
} from "../controllers/hiddenGallery.controller";

const router = express.Router();

router.get("/lock", authMiddleware, getGalleryLockStatus);
router.post("/lock/setup", authMiddleware, setupGalleryLock);
router.post("/lock/verify", authMiddleware, verifyGalleryLock);
router.put("/lock/change-pin", authMiddleware, changeGalleryPin);
router.put("/lock/settings", authMiddleware, updateGalleryLockSettings);

router.get("/", authMiddleware, getHiddenMedia);
router.post("/import", authMiddleware, upload.single("file"), importHiddenMedia);
router.post("/from-chat", authMiddleware, addFromChatToHiddenGallery);
router.delete("/:id", authMiddleware, deleteHiddenMedia);

export default router;
