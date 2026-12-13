import mongoose from "mongoose";

const appLockSettingsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isLockEnabled: {
      type: Boolean,
      default: false,
    },
    lockType: {
      type: String,
      enum: ["pin", "biometric"],
      default: "pin",
    },
    pinHash: {
      type: String,
      select: false,
    },
    biometricEnabled: {
      type: Boolean,
      default: false,
    },
    biometricType: {
      type: String,
      enum: ["fingerprint", "faceId", "iris"],
    },
    lockOnAppStart: {
      type: Boolean,
      default: true,
    },
    lockOnAppBackground: {
      type: Boolean,
      default: true,
    },
    lockTimeoutMinutes: {
      type: Number,
      default: 5,
      min: 1,
      max: 60,
    },
    failedAttempts: {
      type: Number,
      default: 0,
    },
    lockedUntil: {
      type: Date,
    },
    lastUnlockTime: {
      type: Date,
    },
  },
  { timestamps: true }
);

appLockSettingsSchema.index({ userId: 1 }, { unique: true });

export default mongoose.model("AppLockSettings", appLockSettingsSchema);
