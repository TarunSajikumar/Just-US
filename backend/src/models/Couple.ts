import mongoose from "mongoose";

const coupleSchema = new mongoose.Schema(
  {
    users: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    relationshipStartDate: {
      type: Date,
      default: Date.now,
    },

    coupleFeatureStatus: {
      type: String,
      enum: ["pending", "active", "declined", null],
      default: null,
    },
    coupleFeatureRequester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    connectionLevel: {
      type: Number,
      default: 75,
    },
    gameStreak: {
      type: Number,
      default: 0,
    },
    lastStreakDate: {
      type: Date,
      default: null,
    },
    streakHistory: [
      {
        date: String,
        completedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      },
    ],
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Couple", coupleSchema);
