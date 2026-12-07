// backend/src/routes/experiencias.routes.js | Autor: Lilian
// Consultar experiencias es público (RF-58). Crear y modificar: comercio aliado o guía (RF-57, RF-59);
// retirar: además el administrador (RF-60). El administrador también puede crear y modificar
// para corregir el catálogo.
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import {
  listarExperiencias, opcionesFormulario, obtenerExperiencia, crearExperiencia, actualizarExperiencia,
  eliminarExperiencia,
} from '../controllers/experiencias.controller.js';

const router = Router();
const gestores = [authenticate, authorize('comercio_aliado', 'guia', 'administrador')];

router.get('/', h(listarExperiencias));
router.get('/opciones', h(opcionesFormulario)); // antes de '/:id'
router.get('/:id', h(obtenerExperiencia));
router.post('/', ...gestores, h(crearExperiencia));
router.put('/:id', ...gestores, h(actualizarExperiencia));
router.delete('/:id', ...gestores, h(eliminarExperiencia));

export default router;