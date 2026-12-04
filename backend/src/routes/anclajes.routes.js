import { Router } from 'express';
import {
  getPuntosAnclaje,
  getAnclajeCercanos,
  createPuntoAnclaje,
  updatePuntoAnclaje,
  deletePuntoAnclaje,
} from '../controllers/anclajes.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', getPuntosAnclaje);
router.get('/cercanos', getAnclajeCercanos);
router.post('/', authenticate, authorize('administrador'), createPuntoAnclaje);
router.put('/:id', authenticate, authorize('administrador'), updatePuntoAnclaje);
router.delete('/:id', authenticate, authorize('administrador'), deletePuntoAnclaje);

export default router;
