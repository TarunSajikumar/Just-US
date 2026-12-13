"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginUser = exports.signupUser = void 0;
const User_1 = __importDefault(require("../models/User"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const signupUser = async (data) => {
    const { email, phone } = data;
    // Check if user already exists
    const existingUser = await User_1.default.findOne({
        $or: [{ email: email }, { phone: phone }]
    });
    if (existingUser) {
        throw new Error("User already exists with this email or phone");
    }
    const user = await User_1.default.create({
        name: data.name,
        email: data.email,
        phone: data.phone,
        relationship_mode: data.relationship_mode || "NONE",
        invite_code: data.invite_code || null
    });
    const token = jsonwebtoken_1.default.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "30d" });
    return { user, token };
};
exports.signupUser = signupUser;
const loginUser = async (data) => {
    const contact = data.email || data.phone;
    const user = await User_1.default.findOne({
        $or: [{ email: contact }, { phone: contact }]
    });
    if (!user) {
        throw new Error("User not found");
    }
    const token = jsonwebtoken_1.default.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "30d" });
    return { token, user };
};
exports.loginUser = loginUser;
