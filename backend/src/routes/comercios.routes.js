// backend/src/routes/comercios.routes.js | Autor: Lilian
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import {
  listarComercios, obtenerComercio, crearComercio, actualizarComercio, eliminarComercio,
} from '../controllers/comercios.controller.js';

const router = Router();

router.get('/', h(listarComercios));
router.get('/:rif', h(obtenerComercio));
router.post('/', h(crearComercio));
router.put('/:rif', h(actualizarComercio));
router.delete('/:rif', h(eliminarComercio));

export default router;