import { Router } from 'express';
import {
  getEstados, createEstado, updateEstado, deleteEstado,
  getMunicipios, createMunicipio, updateMunicipio, deleteMunicipio,
  getParroquias, createParroquia, updateParroquia, deleteParroquia,
} from '../controllers/territorio.controller.js';

const router = Router();

router.get('/estados', getEstados);
router.post('/estados', createEstado);
router.put('/estados/:id', updateEstado);
router.delete('/estados/:id', deleteEstado);

router.get('/municipios', getMunicipios);
router.post('/municipios', createMunicipio);
router.put('/municipios/:id_estado/:id_municipio', updateMunicipio);
router.delete('/municipios/:id_estado/:id_municipio', deleteMunicipio);

router.get('/parroquias', getParroquias);
router.post('/parroquias', createParroquia);
router.put('/parroquias/:id_estado/:id_municipio/:id_parroquia', updateParroquia);
router.delete('/parroquias/:id_estado/:id_municipio/:id_parroquia', deleteParroquia);

export default router;
