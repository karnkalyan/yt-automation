import { Router } from 'express';
import {
  initiateGoogleAuth,
  handleGoogleCallback,
  getCurrentUser,
  rotateMcpApiKey,
} from '../controllers/authController.js';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.get('/google', initiateGoogleAuth);
router.get('/google/callback', asyncHandler(handleGoogleCallback));
router.get('/me', requireAuth, asyncHandler(getCurrentUser));
router.post('/mcp-key/rotate', requireAuth, asyncHandler(rotateMcpApiKey));

export default router;
