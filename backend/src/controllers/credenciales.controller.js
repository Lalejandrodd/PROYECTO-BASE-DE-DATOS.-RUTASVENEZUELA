// Controlador de Credenciales de Acceso | Autor: Andrés E. Gil B. (Equipo 9)
import * as credencialesService from '../services/credenciales.service.js';
import { asyncHandler, createHttpError } from '../utils/httpError.js';

export const listCredenciales = asyncHandler(async (req, res) => {
  const result = await credencialesService.listCredenciales(req.query, req.user);
  res.json(result);
});

export const createCredencial = asyncHandler(async (req, res) => {
  const credencial = await credencialesService.createCredencial(req.body, req.user);
  res.status(201).json({ credencial });
});

export const validarCredencial = asyncHandler(async (req, res) => {
  const result = await credencialesService.validarCredencial(
    req.params.codigo_verificacion,
    req.user
  );
  res.json(result);
});

export const canjearCredencial = asyncHandler(async (req, res) => {
  const credencial = await credencialesService.canjearCredencial(
    req.params.codigo_verificacion,
    req.body,
    req.user
  );
  res.json({ credencial });
});

export const cancelarCredencial = asyncHandler(async (req, res) => {
  const credencial = await credencialesService.cancelarCredencial(
    req.params.codigo_verificacion,
    req.user
  );
  res.json({ credencial });
});

export const vencerCredenciales = asyncHandler(async (req, res) => {
  const result = await credencialesService.vencerCredenciales();
  res.json(result);
});

export function bloquearBorradoFisico(req, res, next) {
  return next(
    createHttpError(
      403,
      'RF-67: Prohibido el borrado físico de credenciales de acceso. Utiliza la cancelación lógica.'
    )
  );
}
