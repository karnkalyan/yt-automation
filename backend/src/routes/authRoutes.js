import { Router } from 'express';
import {
  getAuthSetupStatus,
  registerWithEmail,
  loginWithEmail,
  changePassword,
  initiateGoogleAuth,
  handleGoogleCallback,
  getCurrentUser,
  rotateMcpApiKey,
} from '../controllers/authController.js';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.get('/setup-status', asyncHandler(getAuthSetupStatus));
router.post('/register', asyncHandler(registerWithEmail));
router.post('/login', asyncHandler(loginWithEmail));
router.post('/change-password', requireAuth, asyncHandler(changePassword));
router.get('/google', initiateGoogleAuth);
router.get('/google/callback', asyncHandler(handleGoogleCallback));
router.get('/me', requireAuth, asyncHandler(getCurrentUser));
router.post('/mcp-key/rotate', requireAuth, asyncHandler(rotateMcpApiKey));

export default router;
