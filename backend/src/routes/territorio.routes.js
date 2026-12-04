import { Router } from 'express';
import {
  getEstados, createEstado, updateEstado, deleteEstado,
  getMunicipios, createMunicipio, updateMunicipio, deleteMunicipio,
  getParroquias, createParroquia, updateParroquia, deleteParroquia,
} from '../controllers/territorio.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/estados', getEstados);
router.post('/estados', authenticate, authorize('administrador'), createEstado);
router.put('/estados/:id', authenticate, authorize('administrador'), updateEstado);
router.delete('/estados/:id', authenticate, authorize('administrador'), deleteEstado);

router.get('/municipios', getMunicipios);
router.post('/municipios', authenticate, authorize('administrador'), createMunicipio);
router.put('/municipios/:id_estado/:id_municipio', authenticate, authorize('administrador'), updateMunicipio);
router.delete('/municipios/:id_estado/:id_municipio', authenticate, authorize('administrador'), deleteMunicipio);

router.get('/parroquias', getParroquias);
router.post('/parroquias', authenticate, authorize('administrador'), createParroquia);
router.put('/parroquias/:id_estado/:id_municipio/:id_parroquia', authenticate, authorize('administrador'), updateParroquia);
router.delete('/parroquias/:id_estado/:id_municipio/:id_parroquia', authenticate, authorize('administrador'), deleteParroquia);

export default router;
