// backend/src/routes/vias.routes.js | Autor: Lilian
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import {
  listarVias, obtenerVia, crearVia, actualizarVia, cambiarTransitabilidad, eliminarVia,
  conectarVias, desconectarVias,
} from '../controllers/vias.controller.js';

const router = Router();

router.get('/', h(listarVias));
router.get('/:id', h(obtenerVia));
router.post('/', h(crearVia));
router.put('/:id', h(actualizarVia));
router.patch('/:id/transitabilidad', h(cambiarTransitabilidad));
router.delete('/:id', h(eliminarVia));
router.post('/:id/conexiones', h(conectarVias));
router.delete('/:id/conexiones/:idSiguiente', h(desconectarVias));

export default router;
