import { Router } from 'express';
import { getHitos, getHitoById, createHito, updateHito, deleteHito } from '../controllers/hitos.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', getHitos);
router.get('/:id', getHitoById);
router.post('/', authenticate, authorize('administrador'), createHito);
router.put('/:id', authenticate, authorize('administrador', 'institucion'), updateHito);
router.delete('/:id', authenticate, authorize('administrador'), deleteHito);

export default router;
