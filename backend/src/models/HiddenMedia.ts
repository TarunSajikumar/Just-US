import mongoose from "mongoose";

const hiddenMediaSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    couple_id: {
      type: String,
      default: null,
    },
    media_url: {
      type: String,
      required: true,
    },
    media_type: {
      type: String,
      enum: ["photo", "video"],
      default: "photo",
    },
    caption: {
      type: String,
      default: null,
    },
    source: {
      type: String,
      enum: ["local_import", "chat"],
      default: "local_import",
    },
    source_message_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
    original_filename: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

hiddenMediaSchema.index({ user_id: 1, createdAt: -1 });
hiddenMediaSchema.index({ user_id: 1, source_message_id: 1 });

export default mongoose.model("HiddenMedia", hiddenMediaSchema);
