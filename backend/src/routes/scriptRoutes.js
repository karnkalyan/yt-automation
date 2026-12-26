import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';
import {
  listSavedScripts,
  getSavedScript,
  createSavedScript,
  updateSavedScript,
  duplicateSavedScript,
  deleteSavedScript,
} from '../controllers/scriptController.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(listSavedScripts));
router.post('/', asyncHandler(createSavedScript));
router.get('/:id', asyncHandler(getSavedScript));
router.patch('/:id', asyncHandler(updateSavedScript));
router.post('/:id/duplicate', asyncHandler(duplicateSavedScript));
router.delete('/:id', asyncHandler(deleteSavedScript));

export default router;
