import { Router } from 'express';
import {
  getUnifiedOverview,
  initiateMetaOAuth,
  metaOAuthCallback,
  initiateTikTokOAuth,
  tiktokOAuthCallback,
  connectManualSocialAccount,
  disconnectSocialAccount,
  syncSingleSocialAccount,
  createOrCrossPost,
  updateSocialPost,
  aiAdaptCrossPlatform,
  getPlatformWorkspaceOverview,
  getSocialPostDetail,
  optimizeSocialPost,
  replyToSocialComment,
  draftSocialCommentAiReply,
  listSocialConversations,
  getConversationMessages,
  syncAccountChats,
  sendSocialChatReply,
  draftSocialChatAiReply,
  runSocialAccountAudit,
  bulkOptimizeSocialPosts,
  suggestSocialTopics,
  generateSocialScript,
} from '../controllers/socialController.js';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

// OAuth Callbacks (public — verified via signed JWT state)
router.get('/auth/meta/callback', asyncHandler(metaOAuthCallback));
router.get('/auth/tiktok/callback', asyncHandler(tiktokOAuthCallback));

// Protected Multi-Platform Social Hub Routes
router.use(requireAuth);
router.get('/overview', asyncHandler(getUnifiedOverview));
router.get('/platform/:platform/overview', asyncHandler(getPlatformWorkspaceOverview));
router.get('/auth/meta', asyncHandler(initiateMetaOAuth));
router.get('/auth/tiktok', asyncHandler(initiateTikTokOAuth));
router.post('/accounts/manual', asyncHandler(connectManualSocialAccount));
router.delete('/accounts/:id', asyncHandler(disconnectSocialAccount));
router.post('/accounts/:id/sync', asyncHandler(syncSingleSocialAccount));
router.post('/accounts/:id/audit', asyncHandler(runSocialAccountAudit));
router.post('/accounts/:id/bulk-optimize', asyncHandler(bulkOptimizeSocialPosts));
router.post('/accounts/:id/topic-suggestions', asyncHandler(suggestSocialTopics));
router.post('/accounts/:id/script', asyncHandler(generateSocialScript));
router.post('/posts', asyncHandler(createOrCrossPost));
router.get('/posts/:id', asyncHandler(getSocialPostDetail));
router.put('/posts/:id', asyncHandler(updateSocialPost));
router.post('/posts/:id/optimize', asyncHandler(optimizeSocialPost));
router.post('/comments/:id/reply', asyncHandler(replyToSocialComment));
router.post('/comments/:id/ai-draft', asyncHandler(draftSocialCommentAiReply));
router.get('/conversations', asyncHandler(listSocialConversations));
router.get('/conversations/:id/messages', asyncHandler(getConversationMessages));
router.post('/conversations/:id/send', asyncHandler(sendSocialChatReply));
router.post('/conversations/:id/ai-draft', asyncHandler(draftSocialChatAiReply));
router.post('/accounts/:id/sync-chats', asyncHandler(syncAccountChats));
router.post('/ai-adapt', asyncHandler(aiAdaptCrossPlatform));

export default router;
