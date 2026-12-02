import { Router } from 'express';
import { getHitos, getHitoById, createHito, updateHito, deleteHito } from '../controllers/hitos.controller.js';

const router = Router();

router.get('/', getHitos);
router.get('/:id', getHitoById);
router.post('/', createHito);
router.put('/:id', updateHito);
router.delete('/:id', deleteHito);

export default router;
