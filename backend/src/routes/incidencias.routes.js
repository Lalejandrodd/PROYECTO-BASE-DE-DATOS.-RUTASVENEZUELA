// Rutas de Incidencias (/api/incidencias) | Autor: Andrés E. Gil B. (Equipo 9)
import { Router } from 'express';
import * as incidenciasController from '../controllers/incidencias.controller.js';
import { authenticate, authorize, optionalAuth } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', optionalAuth, incidenciasController.listIncidencias);
router.post(
  '/vencer',
  authenticate,
  authorize('institucion', 'administrador'),
  incidenciasController.vencerIncidencias
);
router.get('/:nro_de_reporte', optionalAuth, incidenciasController.getIncidenciaById);

router.post(
  '/',
  authenticate,
  authorize('visitante', 'guia', 'institucion'),
  incidenciasController.createIncidencia
);
router.patch(
  '/:nro_de_reporte',
  authenticate,
  authorize('visitante', 'guia'),
  incidenciasController.updateIncidenciaPreliminar
);
router.delete(
  '/:nro_de_reporte',
  authenticate,
  authorize('visitante', 'guia'),
  incidenciasController.deleteIncidenciaPreliminar
);

router.patch(
  '/:nro_de_reporte/verificar',
  authenticate,
  authorize('institucion'),
  incidenciasController.verificarIncidencia
);
router.patch(
  '/:nro_de_reporte/prorrogar',
  authenticate,
  authorize('institucion'),
  incidenciasController.prorrogarIncidencia
);
router.patch(
  '/:nro_de_reporte/cerrar',
  authenticate,
  authorize('institucion'),
  incidenciasController.cerrarIncidencia
);

export default router;
