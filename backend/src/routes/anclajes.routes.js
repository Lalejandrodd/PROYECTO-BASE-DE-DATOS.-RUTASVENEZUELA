import { Router } from 'express';
import {
  getPuntosAnclaje,
  getAnclajeCercanos,
  createPuntoAnclaje,
  updatePuntoAnclaje,
  deletePuntoAnclaje,
} from '../controllers/anclajes.controller.js';

const router = Router();

router.get('/', getPuntosAnclaje);
router.get('/cercanos', getAnclajeCercanos);
router.post('/', createPuntoAnclaje);
router.put('/:id', updatePuntoAnclaje);
router.delete('/:id', deletePuntoAnclaje);

export default router;
