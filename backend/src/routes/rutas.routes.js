import { Router } from 'express';
import { getRutas, createRuta, updateRuta, deleteRuta } from '../controllers/rutas.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', getRutas);
router.post('/', authenticate, authorize('administrador', 'guia', 'visitante'), createRuta);
router.put('/:id', authenticate, authorize('administrador', 'guia', 'visitante'), updateRuta);
router.delete('/:id', authenticate, authorize('administrador', 'visitante'), deleteRuta);

export default router;
