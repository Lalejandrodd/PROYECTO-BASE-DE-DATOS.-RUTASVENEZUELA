// Servicio del Pasaporte Turístico y pasos por hitos (R32, RV-09, RF-53, RF-55) | Autor: Andrés E. Gil B. (Equipo 9)
import { query } from '../config/db.js';
import { createHttpError } from '../utils/httpError.js';

export async function getPasaporte(filters = {}, user) {
  const idVisitante =
    user.rol === 'visitante' ? user.id_visitante : Number(filters.id_visitante ?? 0);

  if (!Number.isInteger(idVisitante) || idVisitante <= 0) {
    throw createHttpError(400, 'Debes indicar un id_visitante válido para consultar el pasaporte.');
  }

  const recParams = [idVisitante];
  const recDateConds = [];
  if (filters.desde) {
    recParams.push(filters.desde);
    recDateConds.push(`c.fecha_hora_inicio::DATE >= $${recParams.length}::DATE`);
  }
  if (filters.hasta) {
    recParams.push(filters.hasta);
    recDateConds.push(`c.fecha_hora_inicio::DATE <= $${recParams.length}::DATE`);
  }
  const recWhere = recDateConds.length ? `AND ${recDateConds.join(' AND ')}` : '';

  const pasoParams = [idVisitante];
  const pasoDateConds = [];
  if (filters.desde) {
    pasoParams.push(filters.desde);
    pasoDateConds.push(`pp.fecha_hora_paso::DATE >= $${pasoParams.length}::DATE`);
  }
  if (filters.hasta) {
    pasoParams.push(filters.hasta);
    pasoDateConds.push(`pp.fecha_hora_paso::DATE <= $${pasoParams.length}::DATE`);
  }
  const pasoWhere = pasoDateConds.length ? `AND ${pasoDateConds.join(' AND ')}` : '';

  const [recorridosRes, pasosRes] = await Promise.all([
    query(
      `SELECT
         c.id_visitante, c.id_estado, c.id_municipio, c.id_ruta,
         c.fecha_hora_inicio, c.fecha_hora_fin,
         r.nombre_ruta, r.duracion_estimada, r.nivel_dificultad,
         m.nombre_municipio, e.nombre_estado,
         CASE
           WHEN c.fecha_hora_fin IS NOT NULL
           THEN ROUND(EXTRACT(EPOCH FROM (c.fecha_hora_fin - c.fecha_hora_inicio)) / 60.0)::INTEGER
           ELSE NULL
         END AS duracion_real,
         (SELECT COUNT(*)::INTEGER
          FROM incluye i
          WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
         ) AS hitos_total,
         (SELECT COUNT(DISTINCT (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito))::INTEGER
          FROM pasa_por pp
          JOIN incluye i
            ON (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
             = (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito)
          WHERE pp.id_visitante = c.id_visitante
            AND (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
            AND pp.fecha_hora_paso >= c.fecha_hora_inicio
            AND (c.fecha_hora_fin IS NULL OR pp.fecha_hora_paso <= c.fecha_hora_fin)
         ) AS hitos_visitados,
         EXISTS (
           SELECT 1
           FROM evaluacion ev
           WHERE ev.id_visitante = c.id_visitante
             AND (ev.id_estado_ruta, ev.id_municipio_ruta, ev.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
         ) AS evaluada
       FROM completa c
       JOIN ruta r ON (r.id_estado, r.id_municipio, r.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
       JOIN municipio m ON (m.id_estado, m.id_municipio) = (r.id_estado, r.id_municipio)
       JOIN estado e ON e.id_estado = m.id_estado
       WHERE c.id_visitante = $1 ${recWhere}
       ORDER BY c.fecha_hora_inicio DESC`,
      recParams
    ),
    query(
      `SELECT
         pp.id_visitante, pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito, pp.fecha_hora_paso,
         h.nombre_hito, p.nombre_parroquia, m.nombre_municipio, e.nombre_estado
       FROM pasa_por pp
       JOIN hito h
         ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
          = (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito)
       JOIN parroquia p
         ON (p.id_estado, p.id_municipio, p.id_parroquia) = (h.id_estado, h.id_municipio, h.id_parroquia)
       JOIN municipio m ON (m.id_estado, m.id_municipio) = (p.id_estado, p.id_municipio)
       JOIN estado e ON e.id_estado = m.id_estado
       WHERE pp.id_visitante = $1 ${pasoWhere}
       ORDER BY pp.fecha_hora_paso DESC`,
      pasoParams
    ),
  ]);

  const recorridos = recorridosRes.rows;
  const pasos = pasosRes.rows;
  const rutasCompletadas = recorridos.filter((r) => r.fecha_hora_fin !== null).length;
  const estadosVisitados = new Set([
    ...recorridos.map((r) => r.id_estado),
    ...pasos.map((p) => p.id_estado),
  ]).size;

  return {
    kpis: {
      rutasCompletadas,
      hitosVisitados: pasos.length,
      estadosVisitados,
    },
    recorridos,
    pasos,
  };
}

export async function registrarPaso(payload = {}, user) {
  const idEstado = Number(payload.id_estado);
  const idMunicipio = Number(payload.id_municipio);
  const idParroquia = Number(payload.id_parroquia);
  const idHito = Number(payload.id_hito);

  if (
    !Number.isInteger(idEstado) ||
    !Number.isInteger(idMunicipio) ||
    !Number.isInteger(idParroquia) ||
    !Number.isInteger(idHito)
  ) {
    throw createHttpError(
      400,
      'Debes indicar id_estado, id_municipio, id_parroquia e id_hito para registrar el paso (RF-53).'
    );
  }

  const fechaPaso = payload.fecha_hora_paso ?? new Date().toISOString();
  const { rows } = await query(
    `INSERT INTO pasa_por (id_visitante, id_estado, id_municipio, id_parroquia, id_hito, fecha_hora_paso)
     VALUES ($1, $2, $3, $4, $5, $6::TIMESTAMP)
     RETURNING *`,
    [user.id_visitante, idEstado, idMunicipio, idParroquia, idHito, fechaPaso]
  );

  return rows[0];
}
