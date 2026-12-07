// backend/src/controllers/experiencias.controller.js | Autor: Lilian | Equipo 9 - RutasVenezuela
// EXPERIENCIA_PROMOCIONAL (R24) y ENGLOBA (R25). RF-57 a RF-60.
// Reglas: RD7, RX1 (vigencia) y RX2 (código único) son CHECK/UNIQUE de la tabla;
// RX3 (sus hitos están en su ruta) y RX4 (su guía encabeza la ruta) son triggers de la base.
import { query, withTransaction } from '../config/db.js';
import { ok, created, noContent, badRequest, notFoundError, AppError } from '../utils/http.js';
import { texto, numero, fecha } from '../utils/dominios.js';

const ESTADOS_PROMO = ['por activar', 'vigente', 'vencida'];

// La vista v_experiencias_publico (14_triggers_views_lilian.sql) calcula estado_promo,
// precio_final, dias_para_vencer y cupo_disponible con la fecha de hoy, y arma la lista de hitos.
const SELECT_EXPERIENCIA = 'SELECT * FROM v_experiencias_publico ex';

const leerId = (valor) => {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1) throw badRequest('El id de la experiencia debe ser un número entero positivo.');
  return id;
};

function validarExperiencia(b) {
  const errores = [];
  texto(errores, b.titulo_exper_promo, 'titulo_exper_promo', 150);
  fecha(errores, b.fecha_activacion, 'fecha_activacion');
  fecha(errores, b.fecha_vencimiento, 'fecha_vencimiento');
  if (b.fecha_vencimiento <= b.fecha_activacion) {
    errores.push('La fecha de vencimiento debe ser posterior a la de activación.');
  }
  texto(errores, b.descripcion_exper_promo, 'descripcion_exper_promo', 500);
  numero(errores, b.precio, 'precio', { min: 0 });                                  // RD7
  numero(errores, b.cupo_maximo, 'cupo_maximo', { min: 1, entero: true });          // RD7
  numero(errores, b.porcentaje_descuento, 'porcentaje_descuento', { min: 0, max: 100 }); // RD7
  if (b.codigo_promocional != null && b.codigo_promocional !== '') {
    texto(errores, b.codigo_promocional, 'codigo_promocional', 30);
  }
  texto(errores, b.rif_comercio_aliado, 'rif_comercio_aliado', 12);
  ['id_guia', 'id_estado', 'id_municipio', 'id_ruta'].forEach((c) => numero(errores, b[c], c, { min: 1, entero: true }));
  if (!Array.isArray(b.hitos) || b.hitos.length === 0) errores.push('Elige al menos un hito.');
  return errores;
}

// Un comercio solo maneja sus propias experiencias y un guía solo las que dirige.
// El administrador puede manejar cualquiera.
function verificarDueno(user, datos) {
  if (user?.rol === 'comercio_aliado' && datos.rif_comercio_aliado?.toUpperCase() !== user.rif_comercio_aliado) {
    throw new AppError(403, 'Solo puedes manejar las experiencias de tu propio comercio.', { code: 'SIN_PERMISO' });
  }
  if (user?.rol === 'guia' && Number(datos.id_guia) !== Number(user.id_guia)) {
    throw new AppError(403, 'Solo puedes manejar las experiencias que diriges.', { code: 'SIN_PERMISO' });
  }
}

const valoresExperiencia = (b) => [
  b.titulo_exper_promo.trim(), b.fecha_activacion, b.descripcion_exper_promo.trim(), b.precio,
  b.cupo_maximo, b.porcentaje_descuento, b.fecha_vencimiento,
  b.codigo_promocional ? b.codigo_promocional.trim().toUpperCase() : null, // RX2: opcional y único
  b.rif_comercio_aliado.trim().toUpperCase(), b.id_guia, b.id_estado, b.id_municipio, b.id_ruta,
];

async function buscarExperiencia(id) {
  const { rows } = await query(`${SELECT_EXPERIENCIA} WHERE ex.id_exper_promo = $1`, [id]);
  if (rows.length === 0) throw notFoundError('Experiencia no encontrada.');
  return rows[0];
}

// GET /api/experiencias?estado=vigente&id_estado=&id_municipio=&id_ruta=&rif=&id_guia=&precio_min=&precio_max=  (RF-58)
export async function listarExperiencias(req, res) {
  const { estado, id_estado, id_municipio, id_ruta, rif, id_guia, precio_min, precio_max } = req.query;
  const conds = [];
  const params = [];
  const agregar = (valor, sql) => { params.push(valor); conds.push(sql.replaceAll('?', `$${params.length}`)); };
  if (estado) {
    if (!ESTADOS_PROMO.includes(estado)) throw badRequest(`estado debe ser uno de: ${ESTADOS_PROMO.join(', ')}.`);
    agregar(estado, 'x.estado_promo = ?');
  }
  if (id_estado)    agregar(Number(id_estado), 'x.id_estado = ?');
  if (id_municipio) agregar(Number(id_municipio), 'x.id_municipio = ?');
  if (id_ruta)      agregar(Number(id_ruta), 'x.id_ruta = ?');
  if (rif)          agregar(rif.toUpperCase(), 'x.rif_comercio_aliado = ?');
  if (id_guia)      agregar(Number(id_guia), 'x.id_guia = ?');
  if (precio_min)   agregar(Number(precio_min), 'x.precio_final >= ?');
  if (precio_max)   agregar(Number(precio_max), 'x.precio_final <= ?');
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT * FROM (${SELECT_EXPERIENCIA}) AS x ${where} ORDER BY x.fecha_vencimiento, x.titulo_exper_promo`, params);
  ok(res, rows, { total: rows.length });
}

// GET /api/experiencias/opciones?id_estado=&id_municipio=&id_ruta=
// Datos para llenar los selectores del formulario: sin ruta -> rutas y comercios;
// con ruta -> los hitos de esa ruta y los guías que la encabezan.
export async function opcionesFormulario(req, res) {
  const { id_estado, id_municipio, id_ruta } = req.query;
  if (!id_ruta) {
    const { rows: rutas } = await query(`
      SELECT r.id_estado, r.id_municipio, r.id_ruta, r.nombre_ruta, m.nombre_municipio, e.nombre_estado
        FROM ruta r
        JOIN municipio m ON (m.id_estado, m.id_municipio) = (r.id_estado, r.id_municipio)
        JOIN estado e ON e.id_estado = r.id_estado
       ORDER BY e.nombre_estado, r.nombre_ruta`);
    const { rows: comercios } = await query(
      'SELECT rif_comercio_aliado, razon_social FROM comercio_aliado ORDER BY razon_social');
    return ok(res, { rutas, comercios });
  }
  const ruta = [Number(id_estado), Number(id_municipio), Number(id_ruta)];
  const { rows: hitos } = await query(`
    SELECT i.orden_recorrido, h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito
      FROM incluye i
      JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                   = (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
     WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = ($1, $2, $3)
     ORDER BY i.orden_recorrido`, ruta);
  const { rows: guias } = await query(`
    SELECT g.id_guia, g.nro_rtn, g.licencia, g.acreditacion
      FROM encabeza en JOIN guia g ON g.id_guia = en.id_guia
     WHERE (en.id_estado, en.id_municipio, en.id_ruta) = ($1, $2, $3)
     ORDER BY g.acreditacion`, ruta);
  ok(res, { hitos, guias });
}

// GET /api/experiencias/:id
export async function obtenerExperiencia(req, res) {
  ok(res, await buscarExperiencia(leerId(req.params.id)));
}

// POST /api/experiencias   (RF-57)
// La crea la función almacenada fn_lilian_crear_experiencia (experiencia + sus hitos en un paso).
// Si el guía no encabeza la ruta (RX4) o algún hito no está en ella (RX3), los triggers lo impiden (409).
export async function crearExperiencia(req, res) {
  const b = req.body;
  const errores = validarExperiencia(b);
  if (errores.length) throw badRequest('Revisa los datos de la experiencia.', errores);
  verificarDueno(req.user, b);

  const { rows: [{ id }] } = await query(
    `SELECT fn_lilian_crear_experiencia($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb) AS id`,
    [...valoresExperiencia(b), JSON.stringify(b.hitos)]);
  created(res, await buscarExperiencia(id));
}

// PUT /api/experiencias/:id   (RF-59) — reemplaza datos e hitos
// Los hitos los reemplaza el procedimiento sp_lilian_reemplazar_hitos_experiencia.
export async function actualizarExperiencia(req, res) {
  const id = leerId(req.params.id);
  const b = req.body;
  const errores = validarExperiencia(b);
  if (errores.length) throw badRequest('Revisa los datos de la experiencia.', errores);
  verificarDueno(req.user, await buscarExperiencia(id)); // la que ya existe es suya
  verificarDueno(req.user, b);                           // y no se la pasa a otro

  await withTransaction(async (client) => {
    const { rowCount } = await client.query(`
      UPDATE experiencia_promocional SET titulo_exper_promo = $1, fecha_activacion = $2,
        descripcion_exper_promo = $3, precio = $4, cupo_maximo = $5, porcentaje_descuento = $6,
        fecha_vencimiento = $7, codigo_promocional = $8, rif_comercio_aliado = $9, id_guia = $10,
        id_estado = $11, id_municipio = $12, id_ruta = $13
       WHERE id_exper_promo = $14`, [...valoresExperiencia(b), id]);
    if (rowCount === 0) throw notFoundError('Experiencia no encontrada.');
    await client.query('CALL sp_lilian_reemplazar_hitos_experiencia($1, $2::jsonb)', [id, JSON.stringify(b.hitos)]);
  });
  ok(res, await buscarExperiencia(id));
}

// DELETE /api/experiencias/:id   (RF-60) — si ya tiene credenciales vendidas, PostgreSQL lo impide (409)
export async function eliminarExperiencia(req, res) {
  const id = leerId(req.params.id);
  verificarDueno(req.user, await buscarExperiencia(id));
  await query('DELETE FROM experiencia_promocional WHERE id_exper_promo = $1', [id]);
  noContent(res);
}