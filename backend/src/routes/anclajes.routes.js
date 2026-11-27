import { Router } from 'express';
import { getPuntosAnclaje, getAnclajeCercanos } from '../controllers/anclajes.controller.js';

const router = Router();

router.get('/', getPuntosAnclaje);
router.get('/cercanos', getAnclajeCercanos);

export default router;
