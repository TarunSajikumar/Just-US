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
app.get("/", (req, res) => {
    const isJson = req.headers.accept?.includes("application/json") || req.query.json === "true";
    const isConnected = mongoose_1.default.connection && mongoose_1.default.connection.readyState === 1;
    const dbStatus = isConnected ? 'connected' : 'disconnected';
    if (isJson) {
        return res.json({
            status: "ok",
            message: "JustUs Backend Running ❤️",
            timestamp: new Date().toISOString(),
            env: process.env.NODE_ENV || 'development',
            db: dbStatus
        });
    }
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>JustUs Backend Server ❤️</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Plus Jakarta Sans', sans-serif; }
    body {
      background: #08070F;
      color: #FFFFFF;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      position: relative;
      overflow-x: hidden;
    }
    .glow-1 {
      position: absolute;
      top: 10%;
      left: 15%;
      width: 320px;
      height: 320px;
      background: radial-gradient(circle, rgba(255, 92, 151, 0.22) 0%, rgba(255, 92, 151, 0) 70%);
      border-radius: 50%;
      pointer-events: none;
      animation: float 8s ease-in-out infinite alternate;
    }
    .glow-2 {
      position: absolute;
      bottom: 15%;
      right: 15%;
      width: 380px;
      height: 380px;
      background: radial-gradient(circle, rgba(255, 42, 109, 0.18) 0%, rgba(255, 42, 109, 0) 70%);
      border-radius: 50%;
      pointer-events: none;
      animation: float 10s ease-in-out infinite alternate-reverse;
    }
    @keyframes float {
      0% { transform: translateY(0px) scale(1); }
      100% { transform: translateY(-30px) scale(1.08); }
    }
    .card {
      width: 100%;
      max-width: 600px;
      background: rgba(255, 255, 255, 0.04);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 28px;
      padding: 40px;
      box-shadow: 0 30px 60px rgba(0, 0, 0, 0.45);
      position: relative;
      z-index: 10;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 20px;
      background: rgba(34, 197, 94, 0.14);
      border: 1px solid rgba(34, 197, 94, 0.35);
      color: #4ADE80;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      margin-bottom: 24px;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: #22C55E;
      box-shadow: 0 0 10px #22C55E;
      animation: pulse 1.8s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(1.3); }
    }
    .title {
      font-size: 32px;
      font-weight: 800;
      background: linear-gradient(135deg, #FFFFFF 0%, #FF88B6 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      margin-bottom: 8px;
    }
    .subtitle {
      color: rgba(255, 255, 255, 0.65);
      font-size: 14px;
      line-height: 1.6;
      margin-bottom: 32px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
      margin-bottom: 32px;
    }
    .stat-box {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 18px;
      padding: 16px 20px;
    }
    .stat-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: rgba(255, 255, 255, 0.45);
      font-weight: 600;
      margin-bottom: 6px;
    }
    .stat-value {
      font-size: 15px;
      font-weight: 700;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .db-online { color: #4ADE80; }
    .db-offline { color: #EF4444; }
    .btn-group {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .btn {
      flex: 1;
      min-width: 140px;
      padding: 12px 20px;
      border-radius: 14px;
      font-size: 13px;
      font-weight: 700;
      text-decoration: none;
      text-align: center;
      transition: all 0.2s ease;
    }
    .btn-primary {
      background: linear-gradient(135deg, #FF5C97 0%, #FF2668 100%);
      color: #FFFFFF;
      box-shadow: 0 8px 20px rgba(255, 42, 109, 0.35);
    }
    .btn-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 24px rgba(255, 42, 109, 0.5);
    }
    .btn-secondary {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #FFFFFF;
    }
    .btn-secondary:hover {
      background: rgba(255, 255, 255, 0.12);
      transform: translateY(-2px);
    }
    .footer {
      margin-top: 32px;
      text-align: center;
      font-size: 12px;
      color: rgba(255, 255, 255, 0.35);
    }
  </style>
</head>
<body>
  <div class="glow-1"></div>
  <div class="glow-2"></div>

  <div class="card">
    <div class="badge">
      <div class="dot"></div>
      Server Online & Operational
    </div>

    <h1 class="title">JustUs API Server ❤️</h1>
    <p class="subtitle">Production Backend Service for JustUs Couple & Private Mobile Ecosystem.</p>

    <div class="grid">
      <div class="stat-box">
        <div class="stat-label">Database Status</div>
        <div class="stat-value ${isConnected ? 'db-online' : 'db-offline'}">
          ${isConnected ? '● MongoDB Connected' : '○ Disconnected'}
        </div>
      </div>

      <div class="stat-box">
        <div class="stat-label">Environment</div>
        <div class="stat-value">${process.env.NODE_ENV || 'production'}</div>
      </div>

      <div class="stat-box">
        <div class="stat-label">API Health</div>
        <div class="stat-value db-online">● 100% Operational</div>
      </div>

      <div class="stat-box">
        <div class="stat-label">WebSockets</div>
        <div class="stat-value db-online">● Socket.io Active</div>
      </div>
    </div>

    <div class="btn-group">
      <a href="/health" class="btn btn-primary">Check API Health</a>
      <a href="/?json=true" class="btn btn-secondary">Raw JSON View</a>
    </div>
  </div>

  <div class="footer">
    JustUs Mobile & Web API &bull; Powered by Render
  </div>
</body>
</html>`;
    res.setHeader("Content-Type", "text/html");
    return res.send(html);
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
