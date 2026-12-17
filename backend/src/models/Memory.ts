import mongoose from "mongoose";

const memorySchema = new mongoose.Schema(
  {
    couple_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Couple",
      required: true,
    },
    image_url: {
      type: String,
      required: true,
    },
    media_type: {
      type: String,
      enum: ["photo", "video"],
      default: "photo",
    },
    title: {
      type: String,
      default: null,
    },
    caption: {
      type: String,
      default: null,
    },
    memory_date: {
      type: Date,
      default: Date.now,
    },
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

memorySchema.index({ couple_id: 1, memory_date: -1, createdAt: -1 });

export default mongoose.model("Memory", memorySchema);
