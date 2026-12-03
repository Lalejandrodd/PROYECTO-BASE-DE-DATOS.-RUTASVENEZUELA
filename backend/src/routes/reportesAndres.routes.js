// Rutas de Reportes (/api/reportes) | Autor: Andrés E. Gil B. (Equipo 9)
import { Router } from 'express';
import * as reportesController from '../controllers/reportesAndres.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();
const ALLOWED_ROLES = ['guia', 'comercio_aliado', 'administrador'];

router.get('/', authenticate, authorize(...ALLOWED_ROLES), reportesController.listCatalogo);
router.get('/:codigo', authenticate, authorize(...ALLOWED_ROLES), reportesController.getReporte);
router.get('/:codigo/pdf', authenticate, authorize(...ALLOWED_ROLES), reportesController.exportPdf);
router.post('/:codigo/pdf', authenticate, authorize(...ALLOWED_ROLES), reportesController.exportPdf);

export default router;
