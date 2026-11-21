import { Router } from 'express';
import health from './health.routes.js';

const router = Router();

router.use('/health', health);
// Aquí se montarán los módulos: /hitos, /rutas, /paradas, /incidencias, /reportes...

export default router;
