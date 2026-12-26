import { Router } from 'express';
import { listAllMedia, deleteMediaFile, generateMediaSeoSuggestions } from '../controllers/mediaController.js';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/', asyncHandler(listAllMedia));
router.post('/seo-suggestions', asyncHandler(generateMediaSeoSuggestions));
router.delete('/', asyncHandler(deleteMediaFile));

export default router;
