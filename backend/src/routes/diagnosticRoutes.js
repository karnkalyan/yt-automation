import { Router } from 'express';
import {
  getDiagnosticsReport,
  runChannelDiagnostics,
  importStudioCsv,
  optimizeVideoWithAi,
  applyAiOptimization,
  oneClickFixVideo,
  generateAndApplyThumbnail,
  applyPreviewedThumbnail,
  runChannelRevivalAudit,
  applyChannelRevivalPlan,
  batchFixAllStuck,
  runVideoKeywordAudit,
  fixSingleChecklistItem,
} from '../controllers/diagnosticController.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadCsvMemory } from '../middlewares/upload.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/:accountId', asyncHandler(getDiagnosticsReport));
router.post('/:accountId/run', asyncHandler(runChannelDiagnostics));
router.post('/:accountId/import-csv', uploadCsvMemory, asyncHandler(importStudioCsv));
router.post('/:accountId/channel-revival', asyncHandler(runChannelRevivalAudit));
router.post('/:accountId/apply-revival', asyncHandler(applyChannelRevivalPlan));
router.post('/:accountId/fix-all-stuck', asyncHandler(batchFixAllStuck));
router.post('/videos/:videoId/optimize', asyncHandler(optimizeVideoWithAi));
router.post('/videos/:videoId/apply', asyncHandler(applyAiOptimization));
router.post('/videos/:videoId/one-click-fix', asyncHandler(oneClickFixVideo));
router.post('/videos/:videoId/keyword-audit', asyncHandler(runVideoKeywordAudit));
router.post('/videos/:videoId/fix-check', asyncHandler(fixSingleChecklistItem));
router.post('/videos/:videoId/generate-thumbnail', asyncHandler(generateAndApplyThumbnail));
router.post('/videos/:videoId/apply-generated-thumbnail', asyncHandler(applyPreviewedThumbnail));

export default router;
