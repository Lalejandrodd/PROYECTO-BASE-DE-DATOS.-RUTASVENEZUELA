import { Router } from 'express';
import { getEstados, getMunicipios, getParroquias } from '../controllers/territorio.controller.js';

const router = Router();

router.get('/estados', getEstados);
router.get('/municipios', getMunicipios);
router.get('/parroquias', getParroquias);

export default router;
