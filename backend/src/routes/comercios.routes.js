// backend/src/routes/comercios.routes.js | Autor: Lilian
// Consultar comercios es público (con la cuenta bancaria enmascarada). Registrar un comercio nuevo
// lo hace el propio comercio desde Crear cuenta (RF-03); aquí el administrador lo da de alta o de baja
// y el comercio solo modifica sus propios datos.
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import {
  listarComercios, obtenerComercio, crearComercio, actualizarComercio, eliminarComercio,
} from '../controllers/comercios.controller.js';

const router = Router();

router.get('/', h(listarComercios));
router.get('/:rif', h(obtenerComercio));
router.post('/', authenticate, authorize('administrador'), h(crearComercio));
router.put('/:rif', authenticate, authorize('administrador', 'comercio_aliado'), h(actualizarComercio));
router.delete('/:rif', authenticate, authorize('administrador'), h(eliminarComercio));

export default router;