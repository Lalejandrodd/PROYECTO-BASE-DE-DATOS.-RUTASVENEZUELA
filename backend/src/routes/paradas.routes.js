// backend/src/routes/paradas.routes.js | Autor: Lilian
import { Router } from 'express';
import { asyncHandler as h } from '../utils/http.js';
import {
  listarParadas, paradasPorRuta, rutasConTrasbordo, hitosConParadas, paradasCercanasAHito, obtenerParada, crearParada, actualizarParada,
  cambiarEstadoParada, eliminarParada, guardarHitoCercano, quitarHitoCercano, agregarTrasbordo, quitarTrasbordo,
} from '../controllers/paradas.controller.js';

const router = Router();

// Las rutas fijas van ANTES de '/:codigo'; si no, Express creería que "por-ruta" es un código.
router.get('/', h(listarParadas));
router.get('/por-ruta', h(paradasPorRuta));
router.get('/rutas-con-trasbordo', h(rutasConTrasbordo));
router.get('/hitos-con-paradas', h(hitosConParadas));
router.get('/cercanas-a-hito/:idHito', h(paradasCercanasAHito));
router.get('/:codigo', h(obtenerParada));
router.post('/', h(crearParada));
router.put('/:codigo', h(actualizarParada));
router.patch('/:codigo/estado', h(cambiarEstadoParada));
router.delete('/:codigo', h(eliminarParada));
router.put('/:codigo/hitos-cercanos/:idHito', h(guardarHitoCercano));
router.delete('/:codigo/hitos-cercanos/:idHito', h(quitarHitoCercano));
router.post('/:codigo/trasbordos', h(agregarTrasbordo));
router.delete('/:codigo/trasbordos/:idRuta', h(quitarTrasbordo));

export default router;
