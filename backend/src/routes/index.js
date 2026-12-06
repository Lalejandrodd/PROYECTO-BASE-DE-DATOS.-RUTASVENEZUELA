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
import reportesGestion from './reportesGestion.routes.js'; // Lilian (RI-01..09, RA-01..03)
import authRoutes from './auth.routes.js';            // Andrés
import incidenciasRoutes from './incidencias.routes.js';   // Andrés
import evaluacionesRoutes from './evaluaciones.routes.js'; // Andrés
import credencialesRoutes from './credenciales.routes.js'; // Andrés
import pasaporteRoutes from './pasaporte.routes.js';       // Andrés
import reportesAndres from './reportesAndres.routes.js';   // Andrés

const router = Router();

router.use('/health', health);
router.use('/territorio', territorio);
router.use('/hitos', hitos);
router.use('/puntos-anclaje', anclajes);
router.use('/rutas', rutas);
router.use('/recorridos', recorridos);
router.use('/recomendador', recomendador);
router.use('/reportes', reportes);
router.use('/reportes', reportesAndres); // Andrés (RG-01..05, RC-01..05)
router.use('/vias', vias);       // Lilian
router.use('/paradas', paradas); // Lilian
router.use('/comercios', comercios); // Lilian
router.use('/experiencias', experiencias); // Lilian
router.use('/reportes-gestion', reportesGestion); // Lilian
router.use('/auth', authRoutes);                 // Andrés
router.use('/incidencias', incidenciasRoutes);   // Andrés
router.use('/evaluaciones', evaluacionesRoutes); // Andrés
router.use('/credenciales', credencialesRoutes); // Andrés
router.use('/pasaporte', pasaporteRoutes);       // Andrés

export default router;