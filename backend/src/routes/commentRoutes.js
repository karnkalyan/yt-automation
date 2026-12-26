import { Router } from 'express';
import {
  listComments,
  postCommentReply,
  generateCommentReplyDraft,
  syncVideoCommentsNow,
} from '../controllers/commentController.js';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/', asyncHandler(listComments));
router.post('/:id/reply', asyncHandler(postCommentReply));
router.post('/:id/ai-draft', asyncHandler(generateCommentReplyDraft));
router.post('/sync/:videoId', asyncHandler(syncVideoCommentsNow));

export default router;
