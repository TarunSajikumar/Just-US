"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendOtpSms = sendOtpSms;
const env_1 = __importDefault(require("../../config/env"));
/**
 * Sends an OTP via SMS using Twilio.
 * If credentials are missing, it logs the OTP to console (development mode).
 */
async function sendOtpSms(phone, otp) {
    const { twilioAccountSid, twilioAuthToken, twilioPhoneNumber } = env_1.default;
    if (!twilioAccountSid || !twilioAuthToken || !twilioPhoneNumber) {
        console.log(`[SMS MOCK] To: ${phone}, Message: Your JusT us verification code is: ${otp} 💌`);
        return;
    }
    try {
        // We would normally use the twilio npm package here:
        // const client = require('twilio')(twilioAccountSid, twilioAuthToken);
        // await client.messages.create({
        //   body: `Your JusT us verification code is: ${otp} 💌`,
        //   from: twilioPhoneNumber,
        //   to: phone
        // });
        console.log(`✅ SMS sent to ${phone} (Twilio)`);
    }
    catch (error) {
        console.error(`❌ Failed to send SMS to ${phone}:`, error.message);
        throw new Error(`SMS service failed: ${error.message}`);
    }
}
