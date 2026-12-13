"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const mongoose_1 = __importDefault(require("mongoose"));
require("./config/env");
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const chatRoutes_1 = __importDefault(require("./routes/chatRoutes"));
const inviteRoutes_1 = __importDefault(require("./routes/inviteRoutes"));
const dashboard_routes_1 = __importDefault(require("./routes/dashboard.routes"));
const messages_routes_1 = __importDefault(require("./routes/messages.routes"));
const memories_routes_1 = __importDefault(require("./routes/memories.routes"));
const couple_routes_1 = __importDefault(require("./routes/couple.routes"));
const user_routes_1 = __importDefault(require("./routes/user.routes"));
const notification_routes_1 = __importDefault(require("./routes/notification.routes"));
const mood_routes_1 = __importDefault(require("./routes/mood.routes"));
const achievement_routes_1 = __importDefault(require("./routes/achievement.routes"));
const note_routes_1 = __importDefault(require("./routes/note.routes"));
const timeline_routes_1 = __importDefault(require("./routes/timeline.routes"));
const goal_routes_1 = __importDefault(require("./routes/goal.routes"));
const poll_routes_1 = __importDefault(require("./routes/poll.routes"));
const activity_routes_1 = __importDefault(require("./routes/activity.routes"));
const event_routes_1 = __importDefault(require("./routes/event.routes"));
const period_routes_1 = __importDefault(require("./routes/period.routes"));
const _18plus_routes_1 = __importDefault(require("./routes/18plus.routes"));
const applock_routes_1 = __importDefault(require("./routes/applock.routes"));
const hearts_routes_1 = __importDefault(require("./routes/hearts.routes"));
const auth_middleware_1 = require("./middleware/auth.middleware");
const app = (0, express_1.default)();
// Middleware
app.use((0, cors_1.default)({
    origin: true, // Allow all origins during development, or specify your app's origin
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
    optionsSuccessStatus: 200,
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ limit: '10mb', extended: true }));
// Health check endpoint
app.get("/", (_, res) => {
    const dbStatus = (mongoose_1.default.connection && mongoose_1.default.connection.readyState === 1) ? 'connected' : 'disconnected';
    res.json({
        status: "ok",
        message: "JustUs Backend Running ❤️",
        timestamp: new Date().toISOString(),
        env: process.env.NODE_ENV || 'development',
        db: dbStatus
    });
});
app.get("/health", (_, res) => {
    const dbStatus = (mongoose_1.default.connection && mongoose_1.default.connection.readyState === 1) ? 'healthy' : 'unhealthy';
    res.json({
        status: dbStatus,
        timestamp: new Date().toISOString()
    });
});
// API Routes
app.use("/api/auth", auth_routes_1.default);
app.use("/api/chat", chatRoutes_1.default);
app.use("/api/invite", inviteRoutes_1.default);
app.use("/api/dashboard", dashboard_routes_1.default);
app.use("/api/messages", messages_routes_1.default);
app.use("/api/memories", memories_routes_1.default);
app.use("/api/couple", couple_routes_1.default);
app.use("/api/users", user_routes_1.default);
app.use("/api/notifications", notification_routes_1.default);
app.use("/api/moods", mood_routes_1.default);
app.use("/api/achievements", achievement_routes_1.default);
app.use("/api/notes", note_routes_1.default);
app.use("/api/timeline", timeline_routes_1.default);
app.use("/api/goals", goal_routes_1.default);
app.use("/api/polls", poll_routes_1.default);
app.use("/api/activities", activity_routes_1.default);
app.use("/api/events", event_routes_1.default);
app.use("/api/period", period_routes_1.default);
app.use("/api/18plus", _18plus_routes_1.default);
app.use("/api/applock", applock_routes_1.default);
app.use("/api/hearts", hearts_routes_1.default);
app.get("/api/me", auth_middleware_1.authMiddleware, (req, res) => {
    res.json({ userId: req.userId });
});
// 404 handler for undefined routes
app.use((req, res) => {
    console.log(`❌ 404 Not Found: ${req.method} ${req.path}`);
    res.status(404).json({
        message: "Endpoint not found",
        path: req.path,
        method: req.method
    });
});
// Error handler
app.use((err, req, res, next) => {
    console.error("❌ Unhandled Error:", err);
    res.status(err.status || 500).json({
        message: err.message || "Internal server error",
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});
exports.default = app;
