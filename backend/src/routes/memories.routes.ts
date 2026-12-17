import { Router } from 'express';
import {
  getMemories,
  createMemory,
  uploadMemoryMedia,
  deleteMemory,
} from '../controllers/memories.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { upload } from '../middleware/uploadMiddleware';

const router = Router();

router.get('/:coupleId', authMiddleware, getMemories);
router.post('/upload', authMiddleware, upload.single('file'), uploadMemoryMedia);
router.post('/', authMiddleware, createMemory);
router.delete('/:id', authMiddleware, deleteMemory);

export default router;
