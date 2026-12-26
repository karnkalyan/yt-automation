import { Router } from 'express';
import {
  listIntegrations,
  saveIntegration,
  resetIntegration,
  listUsers,
  updateUserRole,
  verifyUserAccess,
  createVerifiedUser,
} from '../controllers/adminController.js';
import { requireAuth, requireAdmin } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/integrations', asyncHandler(listIntegrations));
router.put('/integrations/:provider', asyncHandler(saveIntegration));
router.delete('/integrations/:provider', asyncHandler(resetIntegration));
router.get('/users', asyncHandler(listUsers));
router.post('/users', asyncHandler(createVerifiedUser));
router.patch('/users/:id/verify', asyncHandler(verifyUserAccess));
router.patch('/users/:id/role', asyncHandler(updateUserRole));

export default router;
