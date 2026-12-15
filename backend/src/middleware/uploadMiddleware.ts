import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import { v2 as cloudinary } from 'cloudinary';
import env from '../config/env';

const backendRoot = __dirname.includes(`${path.sep}dist${path.sep}`)
  ? path.resolve(__dirname, '../../..')
  : path.resolve(__dirname, '../..');

export const UPLOADS_ROOT = path.join(backendRoot, 'uploads');
const CHAT_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'chat');

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/heic': '.heic',
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'audio/mp4': '.m4a',
  'audio/m4a': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/mpeg': '.mp3',
  'audio/webm': '.webm',
  'audio/ogg': '.ogg',
  'application/pdf': '.pdf',
};

const hasCloudinaryEnv = Boolean(
  env.cloudinaryCloudName &&
  env.cloudinaryCloudName !== 'demo' &&
  env.cloudinaryApiKey &&
  env.cloudinaryApiKey !== 'demo' &&
  env.cloudinaryApiSecret
);

let storage: any;

if (hasCloudinaryEnv) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });

  storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async () => ({
      folder: 'just-us-media',
      resource_type: 'auto',
    }),
  });
} else {
  // Local disk storage fallback avoids MongoDB's 16MB BSON limit for videos/audio
  fs.mkdirSync(CHAT_UPLOADS_DIR, { recursive: true });
  storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(CHAT_UPLOADS_DIR, { recursive: true });
      cb(null, CHAT_UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const origExt = path.extname(file.originalname || '').toLowerCase();
      const mimeExt = EXT_BY_MIME[file.mimetype?.split(';')[0]?.toLowerCase() || ''] || '';
      const ext = origExt || mimeExt || '';
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
  });
}

export const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB file limit
});

export { cloudinary };
