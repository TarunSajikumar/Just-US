"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDB = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = __importDefault(require("./env"));
const connectDB = async () => {
    try {
        const conn = await mongoose_1.default.connect(env_1.default.mongodbUri, {
            serverSelectionTimeoutMS: 8000,
            connectTimeoutMS: 10000,
        });
        console.log(`✅ MongoDB Connected successfully: ${conn.connection.host}`);
    }
    catch (error) {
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
exports.connectDB = connectDB;
