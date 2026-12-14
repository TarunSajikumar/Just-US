import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import { v2 as cloudinary } from 'cloudinary';
import env from '../config/env';

// Configuration from env
cloudinary.config({
  cloud_name: env.cloudinaryCloudName || 'demo',
  api_key: env.cloudinaryApiKey || 'demo',
  api_secret: env.cloudinaryApiSecret || 'demo'
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req: any, file: any) => {
    return {
      folder: 'just-us-media',
      resource_type: 'auto',
    };
  },
});

export const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB file limit
});
export { cloudinary };
