// backend/src/controllers/experiencias.controller.js | Autor: Lilian | Equipo 9 - RutasVenezuela
// EXPERIENCIA_PROMOCIONAL (R24) y ENGLOBA (R25). RF-57 a RF-60.
// Reglas: RD7, RX1 (vigencia), RX2 (código único), RX3 (sus hitos están en su ruta), RX4 (su guía encabeza la ruta).
import { query, withTransaction } from '../config/db.js';
import { ok, created, noContent, badRequest, notFoundError, conflict } from '../utils/http.js';
import { texto, numero, fecha } from '../utils/dominios.js';

const ESTADOS_PROMO = ['por activar', 'vigente', 'vencida'];

// estado_promo y dias_para_vencer se calculan con la fecha de hoy; no se guardan.
// cupo_disponible descuenta los beneficiarios de credenciales emitidas o canjeadas (tabla de Andrés).
const SELECT_EXPERIENCIA = `
  SELECT ex.id_exper_promo, ex.titulo_exper_promo,
         to_char(ex.fecha_activacion, 'YYYY-MM-DD')  AS fecha_activacion,
         to_char(ex.fecha_vencimiento, 'YYYY-MM-DD') AS fecha_vencimiento,
         ex.descripcion_exper_promo, ex.precio, ex.cupo_maximo, ex.porcentaje_descuento, ex.codigo_promocional,
         ROUND(ex.precio * (1 - ex.porcentaje_descuento / 100), 2) AS precio_final,
         CASE WHEN CURRENT_DATE < ex.fecha_activacion  THEN 'por activar'
              WHEN CURRENT_DATE <= ex.fecha_vencimiento THEN 'vigente'
              ELSE 'vencida' END AS estado_promo,
         (ex.fecha_vencimiento - CURRENT_DATE) AS dias_para_vencer,
         (ex.cupo_maximo - COALESCE((SELECT SUM(c.nro_beneficiarios) FROM credencial_de_acceso c
                                      WHERE c.id_exper_promo = ex.id_exper_promo
                                        AND c.estado_credencial IN ('emitido', 'canjeado')), 0))::int AS cupo_disponible,
         ex.rif_comercio_aliado, ca.razon_social, ca.categoria_comercio_aliado,
         ex.id_guia, g.nro_rtn, g.licencia, g.acreditacion AS guia_acreditacion,
         ex.id_estado, ex.id_municipio, ex.id_ruta, r.nombre_ruta, m.nombre_municipio, e.nombre_estado,
         COALESCE((SELECT json_agg(json_build_object(
                            'id_estado', h.id_estado, 'id_municipio', h.id_municipio,
                            'id_parroquia', h.id_parroquia, 'id_hito', h.id_hito, 'nombre_hito', h.nombre_hito)
                          ORDER BY h.nombre_hito)
                     FROM engloba eg
                     JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                                  = (eg.id_estado, eg.id_municipio, eg.id_parroquia, eg.id_hito)
                    WHERE eg.id_exper_promo = ex.id_exper_promo), '[]') AS hitos
    FROM experiencia_promocional ex
    JOIN comercio_aliado ca ON ca.rif_comercio_aliado = ex.rif_comercio_aliado
    JOIN guia g             ON g.id_guia = ex.id_guia
    JOIN ruta r      ON (r.id_estado, r.id_municipio, r.id_ruta) = (ex.id_estado, ex.id_municipio, ex.id_ruta)
    JOIN municipio m ON (m.id_estado, m.id_municipio) = (ex.id_estado, ex.id_municipio)
    JOIN estado e    ON e.id_estado = ex.id_estado`;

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
    errores.push('La fecha de vencimiento debe ser posterior a la de activación (RX1).');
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
  if (!Array.isArray(b.hitos) || b.hitos.length === 0) errores.push('hitos debe tener al menos un hito.');
  return errores;
}

// RX3 y RX4: se revisan dentro de la transacción, antes de guardar.
async function verificarReglasRX(client, b) {
  const ruta = [b.id_estado, b.id_municipio, b.id_ruta];

  // RX4: el guía que dirige la experiencia encabeza esa ruta (ENCABEZA)
  const { rowCount: encabeza } = await client.query(
    'SELECT 1 FROM encabeza WHERE id_guia = $1 AND (id_estado, id_municipio, id_ruta) = ($2, $3, $4)',
    [b.id_guia, ...ruta]);
  if (encabeza === 0) throw conflict('El guía elegido no encabeza la ruta de la experiencia (RX4).');

  // RX3: cada hito englobado forma parte de la ruta (INCLUYE)
  const { rows: fuera } = await client.query(`
    SELECT x.id_estado, x.id_municipio, x.id_parroquia, x.id_hito, h.nombre_hito
      FROM jsonb_to_recordset($4::jsonb) AS x(id_estado int, id_municipio int, id_parroquia int, id_hito int)
      LEFT JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                        = (x.id_estado, x.id_municipio, x.id_parroquia, x.id_hito)
     WHERE NOT EXISTS (
       SELECT 1 FROM incluye i
        WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = ($1, $2, $3)
          AND (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
            = (x.id_estado, x.id_municipio, x.id_parroquia, x.id_hito))`,
  [...ruta, JSON.stringify(b.hitos)]);
  if (fuera.length > 0) {
    throw conflict('Hay hitos que no forman parte de la ruta de la experiencia (RX3).', { hitos_fuera_de_ruta: fuera });
  }
}

async function guardarHitos(client, id, hitos) {
  await client.query('DELETE FROM engloba WHERE id_exper_promo = $1', [id]);
  const vistos = new Set();
  for (const h of hitos) {
    const clave = `${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    await client.query(`
      INSERT INTO engloba (id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo)
      VALUES ($1, $2, $3, $4, $5)`, [h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, id]);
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
// con ruta -> los hitos de esa ruta (RX3) y los guías que la encabezan (RX4).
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
export async function crearExperiencia(req, res) {
  const b = req.body;
  const errores = validarExperiencia(b);
  if (errores.length) throw badRequest('Revisa los datos de la experiencia.', errores);

  const id = await withTransaction(async (client) => {
    await verificarReglasRX(client, b);
    const { rows: [nueva] } = await client.query(`
      INSERT INTO experiencia_promocional (titulo_exper_promo, fecha_activacion, descripcion_exper_promo,
        precio, cupo_maximo, porcentaje_descuento, fecha_vencimiento, codigo_promocional,
        rif_comercio_aliado, id_guia, id_estado, id_municipio, id_ruta)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id_exper_promo`, valoresExperiencia(b));
    await guardarHitos(client, nueva.id_exper_promo, b.hitos);
    return nueva.id_exper_promo;
  });
  created(res, await buscarExperiencia(id));
}

// PUT /api/experiencias/:id   (RF-59) — reemplaza datos e hitos
export async function actualizarExperiencia(req, res) {
  const id = leerId(req.params.id);
  const b = req.body;
  const errores = validarExperiencia(b);
  if (errores.length) throw badRequest('Revisa los datos de la experiencia.', errores);

  await withTransaction(async (client) => {
    await verificarReglasRX(client, b);
    const { rowCount } = await client.query(`
      UPDATE experiencia_promocional SET titulo_exper_promo = $1, fecha_activacion = $2,
        descripcion_exper_promo = $3, precio = $4, cupo_maximo = $5, porcentaje_descuento = $6,
        fecha_vencimiento = $7, codigo_promocional = $8, rif_comercio_aliado = $9, id_guia = $10,
        id_estado = $11, id_municipio = $12, id_ruta = $13
       WHERE id_exper_promo = $14`, [...valoresExperiencia(b), id]);
    if (rowCount === 0) throw notFoundError('Experiencia no encontrada.');
    await guardarHitos(client, id, b.hitos);
  });
  ok(res, await buscarExperiencia(id));
}

// DELETE /api/experiencias/:id   (RF-60) — si ya tiene credenciales vendidas, PostgreSQL lo impide (409)
export async function eliminarExperiencia(req, res) {
  const { rowCount } = await query(
    'DELETE FROM experiencia_promocional WHERE id_exper_promo = $1', [leerId(req.params.id)]);
  if (rowCount === 0) throw notFoundError('Experiencia no encontrada.');
  noContent(res);
}