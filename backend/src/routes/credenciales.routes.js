// Rutas de Credenciales (/api/credenciales) | Autor: Andrés E. Gil B. (Equipo 9)
import { Router } from 'express';
import * as credencialesController from '../controllers/credenciales.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', authenticate, credencialesController.listCredenciales);
router.post(
  '/vencer',
  authenticate,
  authorize('administrador', 'institucion'),
  credencialesController.vencerCredenciales
);
router.post('/', authenticate, authorize('visitante'), credencialesController.createCredencial);

router.get(
  '/:codigo_verificacion/validar',
  authenticate,
  authorize('guia', 'comercio_aliado', 'administrador'),
  credencialesController.validarCredencial
);
router.post(
  '/:codigo_verificacion/canjear',
  authenticate,
  authorize('guia', 'comercio_aliado'),
  credencialesController.canjearCredencial
);
router.patch(
  '/:codigo_verificacion/cancelar',
  authenticate,
  authorize('visitante'),
  credencialesController.cancelarCredencial
);

// RF-67: El borrado físico está estrictamente prohibido en BD y API
router.delete('/:codigo_verificacion', authenticate, credencialesController.bloquearBorradoFisico);

export default router;
