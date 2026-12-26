import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';
import {
  handleAutoFillMetadata,
  handleCreateScheduledUploads,
  handleListScheduledUploads,
  handleUpdateScheduledUpload,
  handlePublishScheduledNow,
  handleCancelScheduledUpload,
  handleDeleteScheduledUpload,
  handleProcessDueScheduledUploads,
  getScheduledUploadsDir,
} from '../controllers/scheduledUploadController.js';

const router = Router();
router.use(requireAuth);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, getScheduledUploadsDir()),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.mp4';
    const base = path
      .basename(file.originalname || 'upload', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${base}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
});

router.post('/auto-fill', upload.single('media'), asyncHandler(handleAutoFillMetadata));
router.post(
  '/schedule',
  upload.fields([
    { name: 'media', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 },
  ]),
  asyncHandler(handleCreateScheduledUploads)
);
router.get('/scheduled', asyncHandler(handleListScheduledUploads));
router.patch('/scheduled/:id', asyncHandler(handleUpdateScheduledUpload));
router.post('/scheduled/:id/publish-now', asyncHandler(handlePublishScheduledNow));
router.post('/scheduled/:id/cancel', asyncHandler(handleCancelScheduledUpload));
router.delete('/scheduled/:id', asyncHandler(handleDeleteScheduledUpload));
router.post('/scheduled/process-due', asyncHandler(handleProcessDueScheduledUploads));

export default router;
