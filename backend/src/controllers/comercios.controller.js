// backend/src/controllers/comercios.controller.js | Autor: Lilian | Equipo 9 - RutasVenezuela
// CRUD de COMERCIO_ALIADO (R23). Reglas: RU1 (razón social única), RD11 (aforo > 0), RD12 (apertura < cierre).
import { query } from '../config/db.js';
import { ok, created, noContent, badRequest, notFoundError } from '../utils/http.js';
import { texto, numero, hora } from '../utils/dominios.js';

// En listados públicos la cuenta bancaria se muestra enmascarada (solo los 4 últimos dígitos).
const SELECT_COMERCIO = `
  SELECT c.rif_comercio_aliado, c.razon_social, c.categoria_comercio_aliado, c.aforo,
         c.nro_permiso_sanitario,
         to_char(c.hora_apertura_comercio_aliado, 'HH24:MI') AS hora_apertura_comercio_aliado,
         to_char(c.hora_cierre_comercio_aliado, 'HH24:MI')   AS hora_cierre_comercio_aliado,
         '****' || right(c.cuenta_bancaria, 4) AS cuenta_bancaria_enmascarada,
         (SELECT COUNT(*)::int FROM experiencia_promocional ex
           WHERE ex.rif_comercio_aliado = c.rif_comercio_aliado) AS total_experiencias,
         (SELECT COUNT(*)::int FROM experiencia_promocional ex
           WHERE ex.rif_comercio_aliado = c.rif_comercio_aliado
             AND CURRENT_DATE BETWEEN ex.fecha_activacion AND ex.fecha_vencimiento) AS experiencias_vigentes
    FROM comercio_aliado c`;

const leerRif = (rif) => String(rif ?? '').trim().toUpperCase();

function validarComercio(b, { esNuevo }) {
  const errores = [];
  if (esNuevo) texto(errores, b.rif_comercio_aliado, 'rif_comercio_aliado', 12);
  texto(errores, b.razon_social, 'razon_social', 150);
  texto(errores, b.categoria_comercio_aliado, 'categoria_comercio_aliado', 60);
  numero(errores, b.aforo, 'aforo', { minExclusivo: 0, entero: true });              // RD11
  texto(errores, b.nro_permiso_sanitario, 'nro_permiso_sanitario', 30);
  hora(errores, b.hora_apertura_comercio_aliado, 'hora_apertura_comercio_aliado');
  hora(errores, b.hora_cierre_comercio_aliado, 'hora_cierre_comercio_aliado');
  if (b.hora_apertura_comercio_aliado >= b.hora_cierre_comercio_aliado) {
    errores.push('La hora de apertura debe ser anterior a la de cierre (RD12).');
  }
  texto(errores, b.cuenta_bancaria, 'cuenta_bancaria', 20);
  return errores;
}

async function buscarComercio(rif) {
  const { rows } = await query(`${SELECT_COMERCIO} WHERE c.rif_comercio_aliado = $1`, [rif]);
  if (rows.length === 0) throw notFoundError('Comercio aliado no encontrado.');
  return rows[0];
}

// GET /api/comercios?q=&categoria=
export async function listarComercios(req, res) {
  const { q, categoria } = req.query;
  const conds = [];
  const params = [];
  if (q) {
    params.push(q);
    conds.push(`(c.razon_social ILIKE '%' || $${params.length} || '%' OR c.rif_comercio_aliado ILIKE '%' || $${params.length} || '%')`);
  }
  if (categoria) { params.push(categoria); conds.push(`c.categoria_comercio_aliado = $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const { rows } = await query(`${SELECT_COMERCIO} ${where} ORDER BY c.razon_social`, params);
  ok(res, rows, { total: rows.length });
}

// GET /api/comercios/:rif
export async function obtenerComercio(req, res) {
  ok(res, await buscarComercio(leerRif(req.params.rif)));
}

// POST /api/comercios
export async function crearComercio(req, res) {
  const b = req.body;
  const errores = validarComercio(b, { esNuevo: true });
  if (errores.length) throw badRequest('Revisa los datos del comercio.', errores);
  const rif = leerRif(b.rif_comercio_aliado);
  // Si el RIF o la razón social ya existen, PostgreSQL responde 23505 y errorHandler da 409 (RU1).
  await query(`
    INSERT INTO comercio_aliado (rif_comercio_aliado, razon_social, categoria_comercio_aliado, aforo,
      nro_permiso_sanitario, hora_apertura_comercio_aliado, hora_cierre_comercio_aliado, cuenta_bancaria)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
  [rif, b.razon_social.trim(), b.categoria_comercio_aliado.trim(), b.aforo, b.nro_permiso_sanitario.trim(),
    b.hora_apertura_comercio_aliado, b.hora_cierre_comercio_aliado, b.cuenta_bancaria.trim()]);
  created(res, await buscarComercio(rif));
}

// PUT /api/comercios/:rif   (el RIF no se cambia: es el identificador)
export async function actualizarComercio(req, res) {
  const rif = leerRif(req.params.rif);
  const b = req.body;
  const errores = validarComercio(b, { esNuevo: false });
  if (errores.length) throw badRequest('Revisa los datos del comercio.', errores);
  const { rowCount } = await query(`
    UPDATE comercio_aliado SET razon_social = $2, categoria_comercio_aliado = $3, aforo = $4,
      nro_permiso_sanitario = $5, hora_apertura_comercio_aliado = $6, hora_cierre_comercio_aliado = $7,
      cuenta_bancaria = $8
     WHERE rif_comercio_aliado = $1`,
  [rif, b.razon_social.trim(), b.categoria_comercio_aliado.trim(), b.aforo, b.nro_permiso_sanitario.trim(),
    b.hora_apertura_comercio_aliado, b.hora_cierre_comercio_aliado, b.cuenta_bancaria.trim()]);
  if (rowCount === 0) throw notFoundError('Comercio aliado no encontrado.');
  ok(res, await buscarComercio(rif));
}

// DELETE /api/comercios/:rif — si tiene experiencias o credenciales, PostgreSQL lo impide (409)
export async function eliminarComercio(req, res) {
  const { rowCount } = await query(
    'DELETE FROM comercio_aliado WHERE rif_comercio_aliado = $1', [leerRif(req.params.rif)]);
  if (rowCount === 0) throw notFoundError('Comercio aliado no encontrado.');
  noContent(res);
}