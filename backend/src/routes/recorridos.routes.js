import { Router } from 'express';
import {
  getRecorridos,
  iniciarRecorrido,
  registrarVisitaHito,
  finalizarRecorrido,
} from '../controllers/recorridos.controller.js';

const router = Router();

router.get('/', getRecorridos);
router.post('/iniciar', iniciarRecorrido);
router.put('/:id/hito', registrarVisitaHito);
router.put('/:id/finalizar', finalizarRecorrido);

export default router;
