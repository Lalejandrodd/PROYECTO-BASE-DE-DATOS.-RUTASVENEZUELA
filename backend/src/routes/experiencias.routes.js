// backend/src/routes/experiencias.routes.js | Autor: Lilian
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import {
  listarExperiencias, opcionesFormulario, obtenerExperiencia, crearExperiencia, actualizarExperiencia,
  eliminarExperiencia,
} from '../controllers/experiencias.controller.js';

const router = Router();

router.get('/', h(listarExperiencias));
router.get('/opciones', h(opcionesFormulario)); // antes de '/:id'
router.get('/:id', h(obtenerExperiencia));
router.post('/', h(crearExperiencia));
router.put('/:id', h(actualizarExperiencia));
router.delete('/:id', h(eliminarExperiencia));

export default router;