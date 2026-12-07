// backend/src/middlewares/errorHandler.js | Formato de errores común (Lilian)
// Traduce los errores de PostgreSQL a mensajes claros y siempre responde { ok: false, error }.

// Códigos de error de PostgreSQL más comunes -> [status HTTP, código propio, mensaje]
const ERRORES_PG = {
  23505: [409, 'DUPLICADO', 'Ya existe un registro con ese valor, y debe ser único.'],
  23503: [409, 'REFERENCIA', 'Problema de referencia entre registros.'],
  23514: [400, 'REGLA_VIOLADA', 'Los datos no cumplen una regla de la base de datos.'],
  23502: [400, 'DATO_OBLIGATORIO', 'Falta un dato obligatorio.'],
  '22P02': [400, 'FORMATO_INVALIDO', 'Un dato tiene un formato inválido.'],
  22001: [400, 'TEXTO_MUY_LARGO', 'Un texto es más largo de lo permitido.'],
  22007: [400, 'FECHA_INVALIDA', 'Una fecha u hora tiene un formato inválido.'],
  22008: [400, 'FECHA_INVALIDA', 'Una fecha u hora está fuera de rango.'],
  22003: [400, 'NUMERO_FUERA_DE_RANGO', 'Un número es demasiado grande.'],
  // Errores lanzados a propósito por triggers, funciones y procedimientos (RAISE EXCEPTION):
  // se muestra el mensaje que escribió la base de datos, porque ya está redactado para el usuario.
  P0001: [409, 'REGLA_DE_NEGOCIO', null],
  P0002: [404, 'NO_ENCONTRADO', null],
  22023: [400, 'DATO_INVALIDO', null],
};

// Código propio para los errores que traen solo un status HTTP (por ejemplo, los de authenticate/authorize).
const CODIGO_POR_STATUS = {
  400: 'DATOS_INVALIDOS',
  401: 'NO_AUTENTICADO',
  403: 'SIN_PERMISO',
  404: 'NO_ENCONTRADO',
  409: 'CONFLICTO',
  503: 'BD_NO_DISPONIBLE',
};

// Express reconoce un manejador de errores porque recibe 4 parámetros (aunque _next no se use).
export function errorHandler(err, req, res, _next) {
  let status = err.status ?? err.statusCode ?? 500;
  let code = typeof err.code === 'string' && !ERRORES_PG[err.code]
    ? err.code
    : (CODIGO_POR_STATUS[status] ?? 'ERROR_INTERNO');
  let message = err.message;
  let detalles = err.detalles;

  // Error que viene de PostgreSQL (trae un código de 5 caracteres)
  const pg = ERRORES_PG[err.code];
  if (pg) {
    [status, code] = pg;
    message = pg[2] ?? err.message;
    // 23503 tiene dos casos: borrar algo que otros usan, o guardar un enlace a algo que no existe
    if (err.code === '23503') {
      message = /^update or delete/i.test(err.message)
        ? 'No se puede borrar o cambiar: hay otros registros que dependen de este.'
        : 'Uno de los datos apunta a un registro que no existe.';
    }
    detalles = err.hint
      ? { regla: err.hint }
      : { restriccion: err.constraint, detalle: err.detail };
  }

  // JSON mal escrito en el cuerpo del pedido
  if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'JSON_INVALIDO';
    message = 'El cuerpo del pedido no es un JSON válido.';
  }

  if (status >= 500) {
    console.error(err); // el detalle técnico solo se ve en la terminal del backend
    code = 'ERROR_INTERNO';
    message = 'Error interno del servidor';
    detalles = undefined;
  }

  res.status(status).json({ ok: false, error: { code, message, ...(detalles && { detalles }) } });
}