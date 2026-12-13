import mongoose from "mongoose";
import env from "./env";

export const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 10000,
    });
    console.log(`✅ MongoDB Connected successfully: ${conn.connection.host}`);
  } catch (error: any) {
    console.error("❌ MongoDB Connection Error:", error.message);
    if (error.message.includes("selection") || error.message.includes("whitelist")) {
      console.error("\n=======================================================");
      console.error("👉 FIX REQUIRED IN MONGODB ATLAS:");
      console.error("1. Open MongoDB Atlas in Chrome: https://cloud.mongodb.com/");
      console.error("2. Click 'Network Access' on the left menu under Security.");
      console.error("3. Click '+ Add IP Address'.");
      console.error("4. Click 'Allow Access From Anywhere' (0.0.0.0/0) or 'Add Current IP Address'.");
      console.error("5. Click 'Confirm' and wait 30 seconds for it to apply.");
      console.error("=======================================================\n");
    }
    throw error;
  }
};


