"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const os_1 = __importDefault(require("os"));
const socket_io_1 = require("socket.io");
const app_1 = __importDefault(require("./app"));
const chatSocket_1 = require("./sockets/chatSocket");
const index_1 = require("./sockets/index");
const db_1 = require("./config/db");
const seeder_1 = require("./utils/seeder");
const PORT = Number(process.env.PORT) || 5000;
const server = http_1.default.createServer(app_1.default);
const getLocalIp = () => {
    const interfaces = os_1.default.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === "IPv4" && !iface.internal) {
                return iface.address;
            }
        }
    }
    return "localhost";
};
const io = new socket_io_1.Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
    },
    pingInterval: 10000,
    pingTimeout: 5000,
});
// Store io instance for global access
(0, index_1.setIO)(io);
// Setup socket handlers
(0, chatSocket_1.setupSockets)(io);
const start = async () => {
    try {
        await (0, db_1.connectDB)();
        const User = (await Promise.resolve().then(() => __importStar(require("./models/User")))).default;
        await User.updateMany({}, { isOnline: false });
        console.log("🧹 Cleared stale user online presence states.");
        await (0, seeder_1.seedDemoData)();
        server.listen(PORT, "0.0.0.0", () => {
            const localIp = getLocalIp();
            console.log(`🚀 Server running on port ${PORT}`);
            console.log(`📍 Local: http://localhost:${PORT}`);
            console.log(`🌐 Network: http://${localIp}:${PORT}`);
            console.log(`📱 Android Emulator: http://10.0.2.2:${PORT}`);
        });
    }
    catch (error) {
        console.error("Failed to start server:", error);
    }
};
start();
