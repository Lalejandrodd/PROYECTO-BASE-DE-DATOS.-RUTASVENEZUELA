// backend/src/controllers/recorridos.controller.js
import { query, withTransaction } from '../config/db.js';
import { asyncHandler, ok, created, badRequest, notFoundError } from '../utils/http.js';

// Los procedimientos almacenados (script 14) validan con RAISE EXCEPTION (código P0001).
// RR5 -> 400; ruta o recorrido inexistente -> 404.
function traducirErrorPg(err) {
  if (err?.code !== 'P0001') return err;
  return /^RR5/.test(err.message) ? badRequest(err.message) : notFoundError(err.message);
}

/**
 * GET /api/recorridos
 * Lista todos los recorridos registrados en `completa` junto con la ruta y sus hitos.
 */
export const getRecorridos = asyncHandler(async (_req, res) => {
  const { rows } = await query(`
    SELECT c.id_visitante,
           c.id_estado,
           c.id_municipio,
           c.id_ruta,
           c.fecha_hora_inicio,
           c.fecha_hora_fin,
           (v.nombres_visitante || ' ' || v.apellidos_visitante) AS nombre_visitante,
           r.nombre_ruta,
           r.nivel_dificultad,
           r.duracion_estimada,
           e.nombre_estado,
           m.nombre_municipio,
           CASE WHEN rf.id_ruta IS NOT NULL THEN 'Fija' ELSE 'Dinámica' END AS tipo,
           CASE WHEN c.fecha_hora_fin IS NOT NULL THEN 'completado' ELSE 'en curso' END AS estado_recorrido,
           COALESCE(
             json_agg(
               json_build_object(
                 'orden_recorrido', i.orden_recorrido,
                 'id_hito', i.id_hito,
                 'nombre_hito', h.nombre_hito,
                 'nombre_parroquia', p.nombre_parroquia
               ) ORDER BY i.orden_recorrido
             ) FILTER (WHERE i.orden_recorrido IS NOT NULL),
             '[]'
           ) AS hitos
      FROM completa c
      JOIN visitante v USING (id_visitante)
      JOIN ruta r      USING (id_estado, id_municipio, id_ruta)
      JOIN estado e    ON c.id_estado = e.id_estado
      JOIN municipio m ON c.id_estado = m.id_estado AND c.id_municipio = m.id_municipio
      LEFT JOIN ruta_fija rf ON  rf.id_estado = r.id_estado
                             AND rf.id_municipio = r.id_municipio
                             AND rf.id_ruta = r.id_ruta
      LEFT JOIN incluye i    ON  i.id_estado_ruta = r.id_estado
                             AND i.id_municipio_ruta = r.id_municipio
                             AND i.id_ruta = r.id_ruta
      LEFT JOIN hito h       ON  i.id_estado_hito = h.id_estado
                             AND i.id_municipio_hito = h.id_municipio
                             AND i.id_parroquia = h.id_parroquia
                             AND i.id_hito = h.id_hito
      LEFT JOIN parroquia p  ON  h.id_estado = p.id_estado
                             AND h.id_municipio = p.id_municipio
                             AND h.id_parroquia = p.id_parroquia
     GROUP BY c.id_visitante, c.id_estado, c.id_municipio, c.id_ruta,
              c.fecha_hora_inicio, c.fecha_hora_fin,
              v.nombres_visitante, v.apellidos_visitante,
              r.nombre_ruta, r.nivel_dificultad, r.duracion_estimada,
              e.nombre_estado, m.nombre_municipio, rf.id_ruta
     ORDER BY c.fecha_hora_inicio DESC
  `);

  const formatted = rows.map((row, idx) => ({
    ...row,
    id_recorrido: `${row.id_visitante}-${row.id_estado}-${row.id_municipio}-${row.id_ruta}-${new Date(row.fecha_hora_inicio).getTime()}`,
    codigo_display: idx + 1,
  }));

  ok(res, formatted);
});

/**
 * POST /api/recorridos/iniciar
 * Body: { id_estado, id_municipio, id_ruta, id_visitante }
 */
export const iniciarRecorrido = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio, id_ruta, id_visitante } = req.body;

  if (!id_estado || !id_municipio || !id_ruta) {
    throw badRequest('Se requiere id_estado, id_municipio e id_ruta.');
  }

  const ie = Number(id_estado);
  const im = Number(id_municipio);
  const ir = Number(id_ruta);
  const iv = Number(id_visitante) || 1;

  // La validación de la ruta y el INSERT viven en sp_iniciar_recorrido; el trigger RR5 valida las fechas.
  const result = await withTransaction(async (client) => {
    try {
      await client.query('CALL sp_iniciar_recorrido($1, $2, $3, $4)', [iv, ie, im, ir]);
    } catch (err) {
      throw traducirErrorPg(err);
    }
    const { rows: [row] } = await client.query(`
      SELECT * FROM completa
       WHERE id_visitante = $1 AND id_estado = $2 AND id_municipio = $3 AND id_ruta = $4
         AND fecha_hora_fin IS NULL
       ORDER BY fecha_hora_inicio DESC
       LIMIT 1
    `, [iv, ie, im, ir]);
    return row;
  });

  created(res, result);
});

/**
 * PUT /api/recorridos/:id/hito
 * Mantiene compatibilidad de endpoint mientras la bitácora avanza secuencialmente en sesión.
 */
export const registrarVisitaHito = asyncHandler(async (req, res) => {
  const { orden_recorrido } = req.body;
  if (!orden_recorrido) throw badRequest('Se requiere orden_recorrido.');
  ok(res, { orden_recorrido: Number(orden_recorrido), fecha_hora_visita: new Date() });
});

/**
 * PUT /api/recorridos/:id/finalizar
 * Body o params: id compuesto `${id_visitante}-${id_estado}-${id_municipio}-${id_ruta}-${timestamp}`
 */
export const finalizarRecorrido = asyncHandler(async (req, res) => {
  const partes = String(req.params.id ?? '').split('-').map(Number);
  if (partes.length !== 5 || partes.some(Number.isNaN)) {
    throw badRequest('El id de recorrido debe tener formato visitante-estado-municipio-ruta-timestamp.');
  }
  const [iv, ie, im, ir, ts] = partes;
  const inicio = new Date(ts);

  // sp_finalizar_recorrido actualiza fecha_hora_fin y lanza error si no hay un recorrido en curso.
  try {
    await query('CALL sp_finalizar_recorrido($1, $2, $3, $4, $5)', [iv, ie, im, ir, inicio]);
  } catch (err) {
    throw traducirErrorPg(err);
  }

  const { rows } = await query(`
    SELECT * FROM completa
     WHERE id_visitante = $1 AND id_estado = $2 AND id_municipio = $3
       AND id_ruta = $4 AND fecha_hora_inicio = $5
  `, [iv, ie, im, ir, inicio]);

  ok(res, rows[0]);
});