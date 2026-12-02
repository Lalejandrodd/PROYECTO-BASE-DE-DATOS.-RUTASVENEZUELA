// Rutas de Pasaporte Turístico (/api/pasaporte) | Autor: Andrés E. Gil B. (Equipo 9)
import { Router } from 'express';
import * as pasaporteController from '../controllers/pasaporte.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.get(
  '/',
  authenticate,
  authorize('visitante', 'administrador'),
  pasaporteController.getPasaporte
);
router.post('/pasos', authenticate, authorize('visitante'), pasaporteController.registrarPaso);

export default router;
