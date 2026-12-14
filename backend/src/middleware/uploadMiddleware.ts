import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import { v2 as cloudinary } from 'cloudinary';
import env from '../config/env';

const hasCloudinaryEnv = Boolean(
  env.cloudinaryCloudName &&
  env.cloudinaryCloudName !== 'demo' &&
  env.cloudinaryApiKey &&
  env.cloudinaryApiKey !== 'demo'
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
  // Resilient Memory Storage Fallback for local development or unconfigured Cloudinary
  storage = multer.memoryStorage();
}

export const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB file limit
});

export { cloudinary };
