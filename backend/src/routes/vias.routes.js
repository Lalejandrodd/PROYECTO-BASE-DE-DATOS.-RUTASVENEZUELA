// backend/src/routes/vias.routes.js | Autor: Lilian
// Consultar vías es público. Crear, modificar, eliminar y conectar vías exige iniciar sesión
// con el rol que indica la tabla de requisitos (RF-28 a RF-34).
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import {
  listarVias, obtenerVia, crearVia, actualizarVia, cambiarTransitabilidad, eliminarVia,
  conectarVias, desconectarVias,
} from '../controllers/vias.controller.js';

const router = Router();
const soloAdmin = [authenticate, authorize('administrador')];
const adminOInstitucion = [authenticate, authorize('administrador', 'institucion')];

router.get('/', h(listarVias));                                                  // RF-29
router.get('/:id', h(obtenerVia));
router.post('/', ...soloAdmin, h(crearVia));                                    // RF-28
router.put('/:id', ...soloAdmin, h(actualizarVia));                             // RF-30
router.patch('/:id/transitabilidad', ...adminOInstitucion, h(cambiarTransitabilidad)); // RF-31
router.delete('/:id', ...soloAdmin, h(eliminarVia));                            // RF-32
router.post('/:id/conexiones', ...soloAdmin, h(conectarVias));                  // RF-33
router.delete('/:id/conexiones/:idSiguiente', ...soloAdmin, h(desconectarVias)); // RF-34

export default router;