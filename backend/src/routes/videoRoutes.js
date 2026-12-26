import { Router } from 'express';
import {
  listVideos,
  getVideoDetail,
  updateVideoOnYouTube,
  swapVideoThumbnail,
  overrideVideoMetrics,
  removeVideoFromYouTube,
} from '../controllers/videoController.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadThumbnailOnly } from '../middlewares/upload.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/', asyncHandler(listVideos));
router.get('/:id', asyncHandler(getVideoDetail));
router.put('/:id', asyncHandler(updateVideoOnYouTube));
router.delete('/:id', asyncHandler(removeVideoFromYouTube));
router.post('/:id/thumbnail', uploadThumbnailOnly, asyncHandler(swapVideoThumbnail));
router.patch('/:id/metrics', asyncHandler(overrideVideoMetrics));

export default router;
