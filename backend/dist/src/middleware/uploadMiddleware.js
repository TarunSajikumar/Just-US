"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cloudinary = exports.upload = void 0;
const multer_1 = __importDefault(require("multer"));
const multer_storage_cloudinary_1 = require("multer-storage-cloudinary");
const cloudinary_1 = require("cloudinary");
Object.defineProperty(exports, "cloudinary", { enumerable: true, get: function () { return cloudinary_1.v2; } });
const env_1 = __importDefault(require("../config/env"));
// Configuration from env
cloudinary_1.v2.config({
    cloud_name: env_1.default.cloudinaryCloudName || 'demo',
    api_key: env_1.default.cloudinaryApiKey || 'demo',
    api_secret: env_1.default.cloudinaryApiSecret || 'demo'
});
const storage = new multer_storage_cloudinary_1.CloudinaryStorage({
    cloudinary: cloudinary_1.v2,
    params: {
        folder: 'just-us-memories',
        allowed_formats: ['jpg', 'png', 'jpeg', 'webp'],
    },
});
exports.upload = (0, multer_1.default)({ storage: storage });
