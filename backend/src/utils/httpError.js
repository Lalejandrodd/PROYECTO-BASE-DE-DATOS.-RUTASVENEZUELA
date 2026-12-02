// Utilidades HTTP, mapeo de errores PostgreSQL y paginación segura | Autor: Andrés E. Gil B. (Equipo 9)

export function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function mapPgError(err) {
  if (!err) return createHttpError(500, 'Error inesperado en el servidor.');
  if (err.status) return err;

  if (err.message?.includes('Pool de base de datos no inicializado') || err.code === 'ECONNREFUSED') {
    return createHttpError(503, 'Base de datos no disponible en este momento.');
  }

  switch (err.code) {
    case '23505':
      return createHttpError(409, 'Ya existe un registro con ese identificador o clave única.');
    case '23503':
      return createHttpError(400, 'Referencia inválida: el registro relacionado no existe o sigue en uso.');
    case '23514':
      return createHttpError(400, err.detail ?? 'Los datos incumplen una restricción de dominio o validación.');
    case '22P02':
    case '22007':
    case '22001':
    case '23502':
      return createHttpError(400, 'Formato de datos, fecha o parámetro obligatorio inválido.');
    case 'P0001': {
      const msg = err.message ?? 'Regla de negocio incumplida.';
      if (/^(RF-67|RC3|R26):/.test(msg)) {
        return createHttpError(409, msg);
      }
      return createHttpError(400, msg);
    }
    default:
      return err;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((err) => next(mapPgError(err)));
  };
}

export function parsePagination(query = {}, allowedSortMap = {}, defaultSortKey = 'default') {
  const rawPage = Number.parseInt(query.page ?? '1', 10);
  const rawLimit = Number.parseInt(query.limit ?? '10', 10);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 10;
  const offset = (page - 1) * limit;

  const sortCol = allowedSortMap[query.sort] ?? allowedSortMap[defaultSortKey] ?? Object.values(allowedSortMap)[0] ?? '1';
  const sortDir = String(query.dir ?? 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  return { page, limit, offset, sortCol, sortDir };
}
