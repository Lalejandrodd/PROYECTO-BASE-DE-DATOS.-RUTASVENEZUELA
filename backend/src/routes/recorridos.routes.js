import { Router } from 'express';
import {
  getRecorridos,
  iniciarRecorrido,
  registrarVisitaHito,
  finalizarRecorrido,
} from '../controllers/recorridos.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', getRecorridos);
router.post('/iniciar', authenticate, authorize('visitante', 'administrador'), iniciarRecorrido);
router.put('/:id/hito', authenticate, authorize('visitante', 'administrador'), registrarVisitaHito);
router.put('/:id/finalizar', authenticate, authorize('visitante', 'administrador'), finalizarRecorrido);

export default router;
