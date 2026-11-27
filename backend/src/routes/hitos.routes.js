import { Router } from 'express';
import { getHitos, getHitoById, createHito } from '../controllers/hitos.controller.js';

const router = Router();

router.get('/', getHitos);
router.get('/:id', getHitoById);
router.post('/', createHito);

export default router;
