import { Router } from 'express';
import { getReportsOverview, exportReportsCsv } from '../controllers/reportsController.js';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/overview', asyncHandler(getReportsOverview));
router.get('/export.csv', asyncHandler(exportReportsCsv));

export default router;
