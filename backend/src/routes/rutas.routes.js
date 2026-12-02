import { Router } from 'express';
import { getRutas, createRuta, updateRuta, deleteRuta } from '../controllers/rutas.controller.js';

const router = Router();

router.get('/', getRutas);
router.post('/', createRuta);
router.put('/:id', updateRuta);
router.delete('/:id', deleteRuta);

export default router;
