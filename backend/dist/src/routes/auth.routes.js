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
const express_1 = __importDefault(require("express"));
const auth_controller_1 = require("../controllers/auth.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = express_1.default.Router();
router.post("/signup", auth_controller_1.signup);
router.post("/verify-email-otp", auth_controller_1.verifyEmailOtp);
router.post("/register", auth_controller_1.register);
router.post("/login", auth_controller_1.login);
router.post("/forgot-password", auth_controller_1.forgotPassword);
router.post("/verify-reset-otp", auth_controller_1.verifyResetOtp);
router.post("/reset-password", auth_controller_1.resetPassword);
router.get("/me", auth_middleware_1.authMiddleware, auth_controller_1.getProfile);
router.put("/profile", auth_middleware_1.authMiddleware, auth_controller_1.updateProfile);
// Test email endpoint - sends a test OTP email
router.get("/test-email", async (req, res) => {
    try {
        const { sendOtpEmail } = await Promise.resolve().then(() => __importStar(require("../modules/auth/mail.service")));
        const testEmail = "test@example.com";
        await sendOtpEmail(testEmail, "123456");
        res.status(200).json({
            message: "Test email sent successfully",
            sentTo: testEmail,
            status: "✅ BREVO SMTP WORKING"
        });
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to send test email",
            error: error.message,
            status: "❌ BREVO SMTP ERROR"
        });
    }
});
exports.default = router;
