// Controlador de Evaluaciones | Autor: Andrés E. Gil B. (Equipo 9)
import * as evaluacionesService from '../services/evaluaciones.service.js';
import { asyncHandler } from '../utils/httpError.js';

export const listEvaluaciones = asyncHandler(async (req, res) => {
  const result = await evaluacionesService.listEvaluaciones(req.query, req.user);
  res.json(result);
});

export const listElegibles = asyncHandler(async (req, res) => {
  const elegibles = await evaluacionesService.listElegibles(req.user);
  res.json(elegibles);
});

export const createEvaluacion = asyncHandler(async (req, res) => {
  const evaluacion = await evaluacionesService.createEvaluacion(req.body, req.user);
  res.status(201).json({ evaluacion });
});

export const updateEvaluacion = asyncHandler(async (req, res) => {
  const evaluacion = await evaluacionesService.updateEvaluacion(
    req.params.codigo_resena,
    req.body,
    req.user
  );
  res.json({ evaluacion });
});

export const deleteEvaluacion = asyncHandler(async (req, res) => {
  const result = await evaluacionesService.deleteEvaluacion(req.params.codigo_resena, req.user);
  res.json(result);
});
