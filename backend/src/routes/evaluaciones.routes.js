// Rutas de Evaluaciones (/api/evaluaciones) | Autor: Andrés E. Gil B. (Equipo 9)
import { Router } from 'express';
import * as evaluacionesController from '../controllers/evaluaciones.controller.js';
import { authenticate, authorize, optionalAuth } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', optionalAuth, evaluacionesController.listEvaluaciones);
router.get('/elegibles', authenticate, authorize('visitante'), evaluacionesController.listElegibles);
router.post('/', authenticate, authorize('visitante'), evaluacionesController.createEvaluacion);
router.patch(
  '/:codigo_resena',
  authenticate,
  authorize('visitante'),
  evaluacionesController.updateEvaluacion
);
router.delete(
  '/:codigo_resena',
  authenticate,
  authorize('visitante', 'administrador'),
  evaluacionesController.deleteEvaluacion
);

export default router;
