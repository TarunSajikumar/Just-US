import mongoose from "mongoose";

const eighteenPlusConsentSchema = new mongoose.Schema(
  {
    coupleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Couple",
      required: true,
    },
    requester: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      requestedAt: {
        type: Date,
        default: Date.now,
      },
      message: {
        type: String,
        default: "",
      },
    },
    responder: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      status: {
        type: String,
        enum: ["pending", "accepted", "rejected"],
        default: "pending",
      },
      respondedAt: {
        type: Date,
      },
      message: {
        type: String,
        default: "",
      },
    },
    overallStatus: {
      type: String,
      enum: ["pending", "accepted", "rejected", "revoked"],
      default: "pending",
    },
    activatedAt: {
      type: Date,
    },
    revokedBy: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      revokedAt: {
        type: Date,
      },
      reason: {
        type: String,
        default: "",
      },
    },
  },
  { timestamps: true }
);

// Ensure only one consent record per couple
eighteenPlusConsentSchema.index({ coupleId: 1 }, { unique: true });

export default mongoose.model("18PlusConsent", eighteenPlusConsentSchema);
