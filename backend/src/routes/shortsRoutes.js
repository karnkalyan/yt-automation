import { Router } from 'express';
import {
  listMotionSkills,
  getSkillMasterPrompt,
  enhanceSkillPrompt,
  detectMotionSkill,
  listMotionJobs,
  getMotionJob,
  removeMotionJob,
  retryMotionJob,
  createShortDraft,
  createMultiClipsFromUrl,
  createMotionGraphicsVideo,
  approveAndUploadShort,
  getShortProcessingStatus,
} from '../controllers/shortsController.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadVideoAndThumbnail, uploadMotionImages } from '../middlewares/upload.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/skills', asyncHandler(listMotionSkills));
router.get('/skills/:skillId/master-prompt', asyncHandler(getSkillMasterPrompt));
router.post('/enhance-prompt', asyncHandler(enhanceSkillPrompt));
router.post('/detect-skill', asyncHandler(detectMotionSkill));
router.get('/motion-jobs', asyncHandler(listMotionJobs));
router.get('/motion-jobs/:jobId', asyncHandler(getMotionJob));
router.post('/motion-jobs/:jobId/retry', asyncHandler(retryMotionJob));
router.delete('/motion-jobs/:jobId', asyncHandler(removeMotionJob));
router.post('/render', uploadVideoAndThumbnail, asyncHandler(createShortDraft));
router.post('/clip-url', asyncHandler(createMultiClipsFromUrl));
router.post('/motion-graphics', uploadMotionImages, asyncHandler(createMotionGraphicsVideo));
router.post('/upload', asyncHandler(approveAndUploadShort));
router.get('/status/:accountId/:youtubeVideoId', asyncHandler(getShortProcessingStatus));

export default router;
