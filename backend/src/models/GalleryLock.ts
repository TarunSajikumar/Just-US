import mongoose from "mongoose";

const galleryLockSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    isLockEnabled: {
      type: Boolean,
      default: false,
    },
    pinHash: {
      type: String,
      select: false,
      default: null,
    },
    pinLength: {
      type: Number,
      default: 4,
    },
    biometricEnabled: {
      type: Boolean,
      default: false,
    },
    failedAttempts: {
      type: Number,
      default: 0,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model("GalleryLock", galleryLockSchema);
