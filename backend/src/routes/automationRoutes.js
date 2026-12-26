import { Router } from 'express';
import {
  listRules,
  createRule,
  updateRule,
  deleteRule,
  runRuleNow,
  listUploadJobs,
  createUploadJob,
  deleteUploadJob,
  triggerUploadQueue,
} from '../controllers/automationController.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadVideoAndThumbnail } from '../middlewares/upload.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/rules', asyncHandler(listRules));
router.post('/rules', asyncHandler(createRule));
router.put('/rules/:id', asyncHandler(updateRule));
router.delete('/rules/:id', asyncHandler(deleteRule));
router.post('/rules/:id/run', asyncHandler(runRuleNow));

router.get('/uploads', asyncHandler(listUploadJobs));
router.post('/uploads', uploadVideoAndThumbnail, asyncHandler(createUploadJob));
router.delete('/uploads/:id', asyncHandler(deleteUploadJob));
router.post('/uploads/process', asyncHandler(triggerUploadQueue));

export default router;
