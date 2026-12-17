import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import "./config/env";
import authRoutes from "./routes/auth.routes";
import chatRoutes from "./routes/chatRoutes";
import inviteRoutes from "./routes/inviteRoutes";
import dashboardRoutes from "./routes/dashboard.routes";
import messagesRoutes from "./routes/messages.routes";
import memoriesRoutes from "./routes/memories.routes";
import coupleRoutes from "./routes/couple.routes";
import userRoutes from "./routes/user.routes";
import notificationRoutes from "./routes/notification.routes";
import moodRoutes from "./routes/mood.routes";
import achievementRoutes from "./routes/achievement.routes";
import noteRoutes from "./routes/note.routes";
import timelineRoutes from "./routes/timeline.routes";
import goalRoutes from "./routes/goal.routes";
import pollRoutes from "./routes/poll.routes";
import activityRoutes from "./routes/activity.routes";
import eventRoutes from "./routes/event.routes";
import periodRoutes from "./routes/period.routes";
import eighteenPlusRoutes from "./routes/18plus.routes";
import appLockRoutes from "./routes/applock.routes";
import heartsRoutes from "./routes/hearts.routes";
import hiddenGalleryRoutes from "./routes/hiddenGallery.routes";
import { authMiddleware } from "./middleware/auth.middleware";
import { UPLOADS_ROOT } from "./middleware/uploadMiddleware";

const app = express();

// Middleware
app.use(cors({
  origin: true, // Allow all origins during development, or specify your app's origin
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
  optionsSuccessStatus: 200,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use("/uploads", express.static(UPLOADS_ROOT));

// Health check endpoint
app.get("/", (req, res) => {
  const isJson = req.headers.accept?.includes("application/json") || req.query.json === "true";
  const isConnected = mongoose.connection && mongoose.connection.readyState === 1;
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

app.get("/health", (req, res) => {
  const isJson = req.headers.accept?.includes("application/json") || req.query.json === "true";
  const isHealthy = mongoose.connection && mongoose.connection.readyState === 1;
  const dbStatus = isHealthy ? 'healthy' : 'unhealthy';
  const timestamp = new Date().toISOString();

  if (isJson) {
    return res.json({
      status: dbStatus,
      timestamp
    });
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>JustUs API Health Check ❤️</title>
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
      top: 15%;
      right: 20%;
      width: 350px;
      height: 350px;
      background: radial-gradient(circle, rgba(74, 222, 128, 0.16) 0%, rgba(74, 222, 128, 0) 70%);
      border-radius: 50%;
      pointer-events: none;
      animation: float 8s ease-in-out infinite alternate;
    }
    .glow-2 {
      position: absolute;
      bottom: 10%;
      left: 15%;
      width: 320px;
      height: 320px;
      background: radial-gradient(circle, rgba(255, 92, 151, 0.18) 0%, rgba(255, 92, 151, 0) 70%);
      border-radius: 50%;
      pointer-events: none;
      animation: float 10s ease-in-out infinite alternate-reverse;
    }
    @keyframes float {
      0% { transform: translateY(0px) scale(1); }
      100% { transform: translateY(-25px) scale(1.06); }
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
      background: ${isHealthy ? 'rgba(34, 197, 94, 0.14)' : 'rgba(239, 68, 68, 0.14)'};
      border: 1px solid ${isHealthy ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)'};
      color: ${isHealthy ? '#4ADE80' : '#EF4444'};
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
      background-color: ${isHealthy ? '#22C55E' : '#EF4444'};
      box-shadow: 0 0 10px ${isHealthy ? '#22C55E' : '#EF4444'};
      animation: pulse 1.8s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(1.3); }
    }
    .title {
      font-size: 32px;
      font-weight: 800;
      background: linear-gradient(135deg, #FFFFFF 0%, #4ADE80 100%);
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
      font-size: 14px;
      font-weight: 700;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .status-ok { color: #4ADE80; }
    .status-bad { color: #EF4444; }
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
      background: linear-gradient(135deg, #22C55E 0%, #16A34A 100%);
      color: #FFFFFF;
      box-shadow: 0 8px 20px rgba(34, 197, 94, 0.35);
    }
    .btn-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 24px rgba(34, 197, 94, 0.5);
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
      System Health: ${isHealthy ? 'Healthy' : 'Degraded'}
    </div>

    <h1 class="title">API Health Check ❤️</h1>
    <p class="subtitle">Live System Diagnostics & Database Connectivity Monitor.</p>

    <div class="grid">
      <div class="stat-box">
        <div class="stat-label">Health Status</div>
        <div class="stat-value ${isHealthy ? 'status-ok' : 'status-bad'}">
          ${isHealthy ? '● All Systems Nominal' : '○ Connection Issues'}
        </div>
      </div>

      <div class="stat-box">
        <div class="stat-label">Database Connection</div>
        <div class="stat-value ${isHealthy ? 'status-ok' : 'status-bad'}">
          ${isHealthy ? '● MongoDB Active' : '○ Disconnected'}
        </div>
      </div>

      <div class="stat-box" style="grid-column: span 2;">
        <div class="stat-label">Last Checked Timestamp</div>
        <div class="stat-value" style="font-family: monospace; font-size: 13px; color: #818CF8;">
          ${timestamp}
        </div>
      </div>
    </div>

    <div class="btn-group">
      <a href="/" class="btn btn-primary">Server Overview</a>
      <a href="/health?json=true" class="btn btn-secondary">Raw Health JSON</a>
    </div>
  </div>

  <div class="footer">
    JustUs Health Monitor &bull; Realtime Diagnostics
  </div>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html");
  return res.send(html);
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/invite", inviteRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/messages", messagesRoutes);
app.use("/api/memories", memoriesRoutes);
app.use("/api/couple", coupleRoutes);
app.use("/api/users", userRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/moods", moodRoutes);
app.use("/api/achievements", achievementRoutes);
app.use("/api/notes", noteRoutes);
app.use("/api/timeline", timelineRoutes);
app.use("/api/goals", goalRoutes);
app.use("/api/polls", pollRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/period", periodRoutes);
app.use("/api/18plus", eighteenPlusRoutes);
app.use("/api/applock", appLockRoutes);
app.use("/api/hearts", heartsRoutes);
app.use("/api/hidden-gallery", hiddenGalleryRoutes);

app.get("/api/me", authMiddleware, (req: any, res) => {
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
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("❌ Unhandled Error:", err);
  res.status(err.status || 500).json({
    message: err.message || "Internal server error",
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

export default app;
