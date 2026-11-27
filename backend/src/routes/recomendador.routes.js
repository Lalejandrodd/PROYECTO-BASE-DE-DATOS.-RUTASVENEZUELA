import { Router } from 'express';
import { recomendarRutas } from '../controllers/recomendador.controller.js';

const router = Router();

router.get('/', recomendarRutas);

export default router;
