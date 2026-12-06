// backend/src/routes/paradas.routes.js | Autor: Lilian
// Consultar paradas es público. Las operaciones que cambian datos exigen sesión y rol (RF-35 a RF-40, RF-44).
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import {
  listarParadas, paradasPorRuta, rutasConTrasbordo, hitosConParadas, paradasCercanasAHito, obtenerParada, crearParada, actualizarParada,
  cambiarEstadoParada, eliminarParada, guardarHitoCercano, quitarHitoCercano, agregarTrasbordo, quitarTrasbordo,
} from '../controllers/paradas.controller.js';

const router = Router();
const soloAdmin = [authenticate, authorize('administrador')];
const adminOInstitucion = [authenticate, authorize('administrador', 'institucion')];
const adminOGuia = [authenticate, authorize('administrador', 'guia')];

// Las rutas fijas van ANTES de '/:codigo'; si no, Express creería que "por-ruta" es un código.
router.get('/', h(listarParadas));                                               // RF-36
router.get('/por-ruta', h(paradasPorRuta));
router.get('/rutas-con-trasbordo', h(rutasConTrasbordo));
router.get('/hitos-con-paradas', h(hitosConParadas));
router.get('/cercanas-a-hito/:idHito', h(paradasCercanasAHito));
router.get('/:codigo', h(obtenerParada));
router.post('/', ...adminOInstitucion, h(crearParada));                         // RF-35
router.put('/:codigo', ...adminOInstitucion, h(actualizarParada));              // RF-37, RF-38
router.patch('/:codigo/estado', ...adminOInstitucion, h(cambiarEstadoParada));  // RF-37
router.delete('/:codigo', ...soloAdmin, h(eliminarParada));                     // RF-40
router.put('/:codigo/hitos-cercanos/:idHito', ...soloAdmin, h(guardarHitoCercano));   // RF-39
router.delete('/:codigo/hitos-cercanos/:idHito', ...soloAdmin, h(quitarHitoCercano)); // RF-39
router.post('/:codigo/trasbordos', ...adminOGuia, h(agregarTrasbordo));         // RF-44
router.delete('/:codigo/trasbordos/:idRuta', ...adminOGuia, h(quitarTrasbordo)); // RF-44

export default router;