import { Router } from 'express';
import { getSurvey, submitResponse } from '../controllers/public.controller.js';

const router = Router();

router.get('/surveys/:id', getSurvey);
router.post('/surveys/:id/responses', submitResponse);

export default router;