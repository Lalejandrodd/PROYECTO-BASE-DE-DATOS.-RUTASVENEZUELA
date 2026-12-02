// Controlador de Incidencias | Autor: Andrés E. Gil B. (Equipo 9)
import * as incidenciasService from '../services/incidencias.service.js';
import { asyncHandler } from '../utils/httpError.js';

export const listIncidencias = asyncHandler(async (req, res) => {
  const result = await incidenciasService.listIncidencias(req.query, req.user);
  res.json(result);
});

export const getIncidenciaById = asyncHandler(async (req, res) => {
  const incidencia = await incidenciasService.getIncidenciaById(req.params.nro_de_reporte);
  res.json({ incidencia });
});

export const createIncidencia = asyncHandler(async (req, res) => {
  const incidencia = await incidenciasService.createIncidencia(req.body, req.user);
  res.status(201).json({ incidencia });
});

export const updateIncidenciaPreliminar = asyncHandler(async (req, res) => {
  const incidencia = await incidenciasService.updateIncidenciaPreliminar(
    req.params.nro_de_reporte,
    req.body,
    req.user
  );
  res.json({ incidencia });
});

export const deleteIncidenciaPreliminar = asyncHandler(async (req, res) => {
  const result = await incidenciasService.deleteIncidenciaPreliminar(
    req.params.nro_de_reporte,
    req.user
  );
  res.json(result);
});

export const verificarIncidencia = asyncHandler(async (req, res) => {
  const incidencia = await incidenciasService.verificarIncidencia(
    req.params.nro_de_reporte,
    req.body,
    req.user
  );
  res.json({ incidencia });
});

export const prorrogarIncidencia = asyncHandler(async (req, res) => {
  const incidencia = await incidenciasService.prorrogarIncidencia(
    req.params.nro_de_reporte,
    req.body
  );
  res.json({ incidencia });
});

export const cerrarIncidencia = asyncHandler(async (req, res) => {
  const incidencia = await incidenciasService.cerrarIncidencia(
    req.params.nro_de_reporte,
    req.body,
    req.user
  );
  res.json({ incidencia });
});

export const vencerIncidencias = asyncHandler(async (req, res) => {
  const result = await incidenciasService.vencerIncidencias();
  res.json(result);
});
