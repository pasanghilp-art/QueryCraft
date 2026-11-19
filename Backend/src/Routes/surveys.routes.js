import { Router } from 'express';
import {
  analytics,
  create,
  get,
  list,
  remove,
  update,
} from '../controllers/surveys.controller.js';
import requireAuth from '../middleware/requireAuth.js';

const router = Router();

router.use(requireAuth);
router.get('/', list);
router.post('/', create);
router.get('/:id/analytics', analytics);
router.get('/:id', get);
router.put('/:id', update);
router.delete('/:id', remove);

export default router;