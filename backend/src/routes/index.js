import { Router } from 'express';
import health from './health.routes.js';
import territorio from './territorio.routes.js';
import hitos from './hitos.routes.js';
import anclajes from './anclajes.routes.js';
import rutas from './rutas.routes.js';
import recorridos from './recorridos.routes.js';
import recomendador from './recomendador.routes.js';
import reportes from './reportes.routes.js';
import vias from './vias.routes.js';        // Lilian
import paradas from './paradas.routes.js';  // Lilian
import comercios from './comercios.routes.js';        // Lilian
import experiencias from './experiencias.routes.js';  // Lilian

const router = Router();

router.use('/health', health);
router.use('/territorio', territorio);
router.use('/hitos', hitos);
router.use('/puntos-anclaje', anclajes);
router.use('/rutas', rutas);
router.use('/recorridos', recorridos);
router.use('/recomendador', recomendador);
router.use('/reportes', reportes);
router.use('/vias', vias);       // Lilian
router.use('/paradas', paradas); // Lilian
router.use('/comercios', comercios); // Lilian
router.use('/experiencias', experiencias); // Lilian

export default router;
