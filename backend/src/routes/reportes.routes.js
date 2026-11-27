import { Router } from 'express';
import { rv01, rv02, rv03, rv04, rv06, rv07, rv09 } from '../controllers/reportes.controller.js';
import { getAnclajeCercanos } from '../controllers/anclajes.controller.js';
import { recomendarRutas } from '../controllers/recomendador.controller.js';

const router = Router();

router.get('/rv01', rv01);
router.get('/rv02', rv02);
router.get('/rv03', rv03);
router.get('/rv04', rv04);
router.get('/rv05', getAnclajeCercanos);
router.get('/rv06', rv06);
router.get('/rv07', rv07);
router.get('/rv08', recomendarRutas);
router.get('/rv09', rv09);

export default router;
