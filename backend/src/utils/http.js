// backend/src/utils/http.js | Autor: Lilian | Equipo 9 - RutasVenezuela
// Formato JSON común del contrato de la API.
//   Éxito: { "ok": true,  "data": ..., "meta": { ... } }       (meta es opcional)
//   Error: { "ok": false, "error": { "code", "message", "detalles" } }

// Error "esperado" que el controlador lanza a propósito (datos mal enviados, algo que no existe...).
export class AppError extends Error {
  constructor(status, message, { code = 'ERROR', detalles } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.detalles = detalles;
  }
}

export const badRequest = (message, detalles) =>
  new AppError(400, message, { code: 'DATOS_INVALIDOS', detalles });
export const notFoundError = (message) =>
  new AppError(404, message, { code: 'NO_ENCONTRADO' });
export const conflict = (message, detalles) =>
  new AppError(409, message, { code: 'CONFLICTO', detalles });

// Respuestas de éxito
export const ok = (res, data, meta) =>
  res.status(200).json({ ok: true, data, ...(meta && { meta }) });
export const created = (res, data) => res.status(201).json({ ok: true, data });
export const noContent = (res) => res.status(204).end();

// Express 4 no atrapa los errores de las funciones async: este envoltorio los manda a errorHandler.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Convierte "1-1-1-3" en [1, 1, 1, 3] (ids compuestos en la URL, igual que /api/hitos/:id).
export function idCompuesto(texto, partes, nombre = 'id') {
  const ids = String(texto ?? '').split('-').map(Number);
  if (ids.length !== partes || ids.some((n) => !Number.isInteger(n) || n < 1)) {
    throw badRequest(`El ${nombre} debe tener ${partes} números separados por guiones.`);
  }
  return ids;
}