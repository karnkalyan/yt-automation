import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';
import {
  listProjects,
  createProject,
  createSampleMotionProject,
  getProject,
  updateProject,
  duplicateProject,
  deleteProject,
  uploadProjectMedia,
  listMediaAssets,
  listLibraryMedia,
  importLibraryMedia,
  deleteMediaAsset,
  analyzeMediaAsset,
  listSfxLibrary,
  listEditorStylePresets,
  enhanceEditorPrompt,
  triggerAiAutoEdit,
  generateAutoCaptions,
  startProjectRender,
  getRenderJobStatus,
  getEditorUploadDir,
} from '../controllers/editorController.js';

const router = Router();
router.use(requireAuth);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, getEditorUploadDir()),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const base = path
      .basename(file.originalname || 'media', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${base}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 1024 * 1024 * 1024, files: 50 },
});

router.get('/projects', asyncHandler(listProjects));
router.post('/projects', asyncHandler(createProject));
router.post('/projects/sample-motion', asyncHandler(createSampleMotionProject));
router.get('/projects/:id', asyncHandler(getProject));
router.patch('/projects/:id', asyncHandler(updateProject));
router.post('/projects/:id/duplicate', asyncHandler(duplicateProject));
router.delete('/projects/:id', asyncHandler(deleteProject));

router.post('/projects/:id/media', upload.array('files', 50), asyncHandler(uploadProjectMedia));
router.post('/projects/:id/import-library', asyncHandler(importLibraryMedia));
router.get('/library-media', asyncHandler(listLibraryMedia));
router.get('/media', asyncHandler(listMediaAssets));
router.delete('/media/:assetId', asyncHandler(deleteMediaAsset));
router.post('/media/:assetId/analyze', asyncHandler(analyzeMediaAsset));

router.get('/sfx', asyncHandler(listSfxLibrary));
router.get('/style-presets', asyncHandler(listEditorStylePresets));

router.post('/projects/:id/enhance-prompt', asyncHandler(enhanceEditorPrompt));
router.post('/projects/:id/ai-edit', asyncHandler(triggerAiAutoEdit));
router.post('/projects/:id/auto-captions', asyncHandler(generateAutoCaptions));
router.post('/projects/:id/render', asyncHandler(startProjectRender));
router.get('/renders/:jobId', asyncHandler(getRenderJobStatus));

export default router;
