// Controlador de Pasaporte Turístico | Autor: Andrés E. Gil B. (Equipo 9)
import * as pasaporteService from '../services/pasaporte.service.js';
import { asyncHandler } from '../utils/httpError.js';

export const getPasaporte = asyncHandler(async (req, res) => {
  const result = await pasaporteService.getPasaporte(req.query, req.user);
  res.json(result);
});

export const registrarPaso = asyncHandler(async (req, res) => {
  const paso = await pasaporteService.registrarPaso(req.body, req.user);
  res.status(201).json({ paso });
});
