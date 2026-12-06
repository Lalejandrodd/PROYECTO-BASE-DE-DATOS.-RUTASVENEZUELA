// backend/src/routes/reportesGestion.routes.js | Autor: Lilian
// Los RI los ven la institución y el administrador; los RA, solo el administrador
// (el servicio revisa el grupo de cada reporte).
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { listarCatalogo, obtenerReporte, exportarPdf } from '../controllers/reportesGestion.controller.js';

const router = Router();
router.use(authenticate, authorize('institucion', 'administrador'));

router.get('/', h(listarCatalogo));
router.get('/:codigo', h(obtenerReporte));
router.get('/:codigo/pdf', h(exportarPdf));

export default router;