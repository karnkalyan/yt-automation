import { Router } from 'express';
import {
  listChannels,
  getChannelOverview,
  triggerChannelSync,
  enableReachReporting,
  getChannelBranding,
  optimizeChannelBrandingAi,
  saveChannelBrandingLive,
  suggestChannelTopics,
  generateChannelScript,
  generateBannerPreview,
  applyGeneratedBannerLive,
  uploadCustomBannerLive,
} from '../controllers/channelController.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadThumbnailOnly } from '../middlewares/upload.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/', asyncHandler(listChannels));
router.get('/:accountId/overview', asyncHandler(getChannelOverview));
router.post('/:accountId/sync', asyncHandler(triggerChannelSync));
router.post('/:accountId/reporting-job', asyncHandler(enableReachReporting));
router.get('/:accountId/branding', asyncHandler(getChannelBranding));
router.post('/:accountId/branding/ai-optimize', asyncHandler(optimizeChannelBrandingAi));
router.put('/:accountId/branding', asyncHandler(saveChannelBrandingLive));
router.post('/:accountId/banner/generate', asyncHandler(generateBannerPreview));
router.post('/:accountId/banner/apply', asyncHandler(applyGeneratedBannerLive));
router.post('/:accountId/banner/upload', uploadThumbnailOnly, asyncHandler(uploadCustomBannerLive));
router.post('/:accountId/topic-suggestions', asyncHandler(suggestChannelTopics));
router.post('/:accountId/script-generator', asyncHandler(generateChannelScript));

export default router;
