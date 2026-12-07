// Servicio de Incidencias (R33, RI1..RI7, RF-68..RF-74) | Autor: Andrés E. Gil B. (Equipo 9)
import { query, withTransaction } from '../config/db.js';
import { createHttpError, parsePagination } from '../utils/httpError.js';

const SEVERIDADES = ['bajo', 'medio', 'crítico'];
const ESTADOS_INCIDENCIA = ['preliminar', 'activo', 'vencido', 'resuelto', 'rechazado'];

const SORT_MAP = {
  default: 'inc.fecha_deteccion',
  nro_de_reporte: 'inc.nro_de_reporte',
  fecha_deteccion: 'inc.fecha_deteccion',
  fecha_estimada_resolucion: 'inc.fecha_estimada_resolucion',
  estado_incidencia: 'inc.estado_incidencia',
  nivel_de_severidad: 'inc.nivel_de_severidad',
};

const BASE_SELECT = `
  SELECT
    inc.*,
    h.nombre_hito,
    p.nombre_parroquia,
    m.nombre_municipio,
    e.nombre_estado,
    vi.nombre_via,
    CASE
      WHEN inc.id_hito IS NOT NULL THEN 'hito'
      ELSE 'via'
    END AS tipo_afectado,
    COALESCE(h.nombre_hito, vi.nombre_via) AS nombre_afectado,
    iv.denominacion_oficial AS institucion_verifica_nombre,
    ic.denominacion_oficial AS institucion_cierra_nombre,
    CASE
      WHEN rv.id_visitante IS NOT NULL THEN 'visitante'
      WHEN rg.id_guia IS NOT NULL THEN 'guia'
      WHEN ri.rif_institucion IS NOT NULL THEN 'institucion'
      ELSE 'desconocido'
    END AS tipo_reportante,
    COALESCE(
      rv.nombres_visitante || ' ' || rv.apellidos_visitante,
      rg.acreditacion,
      ri.denominacion_oficial
    ) AS nombre_reportante
  FROM incidencia inc
  LEFT JOIN hito h
    ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
     = (inc.id_estado, inc.id_municipio, inc.id_parroquia, inc.id_hito)
  LEFT JOIN parroquia p
    ON (p.id_estado, p.id_municipio, p.id_parroquia)
     = (h.id_estado, h.id_municipio, h.id_parroquia)
  LEFT JOIN municipio m
    ON (m.id_estado, m.id_municipio) = (p.id_estado, p.id_municipio)
  LEFT JOIN estado e ON e.id_estado = m.id_estado
  LEFT JOIN via vi ON vi.id_via = inc.id_via
  LEFT JOIN institucion iv ON iv.rif_institucion = inc.rif_institucion_verifica
  LEFT JOIN institucion ic ON ic.rif_institucion = inc.rif_institucion_cierra
  LEFT JOIN visitante rv ON rv.id_reportante = inc.id_reportante
  LEFT JOIN guia rg ON rg.id_reportante = inc.id_reportante
  LEFT JOIN institucion ri ON ri.id_reportante = inc.id_reportante
`;

async function resolveActorReportanteSubquery(user) {
  if (!user || user.rol === 'invitado' || user.rol === 'administrador' || user.rol === 'comercio_aliado') {
    return null;
  }
  if (user.rol === 'visitante') {
    const { rows } = await query('SELECT id_reportante FROM visitante WHERE id_visitante = $1', [
      user.id_visitante,
    ]);
    return rows[0]?.id_reportante ?? null;
  }
  if (user.rol === 'guia') {
    const { rows } = await query('SELECT id_reportante FROM guia WHERE id_guia = $1', [user.id_guia]);
    return rows[0]?.id_reportante ?? null;
  }
  if (user.rol === 'institucion') {
    const { rows } = await query('SELECT id_reportante FROM institucion WHERE rif_institucion = $1', [
      user.rif_institucion,
    ]);
    return rows[0]?.id_reportante ?? null;
  }
  return null;
}

async function ensureReportanteId(client, user) {
  if (user.rol === 'visitante') {
    const { rows } = await client.query(
      'SELECT id_reportante FROM visitante WHERE id_visitante = $1 FOR UPDATE',
      [user.id_visitante]
    );
    if (!rows.length) throw createHttpError(404, 'Visitante no encontrado.');
    if (rows[0].id_reportante) return rows[0].id_reportante;

    const rep = await client.query('INSERT INTO reportante DEFAULT VALUES RETURNING id_reportante');
    const idReportante = rep.rows[0].id_reportante;
    await client.query('UPDATE visitante SET id_reportante = $1 WHERE id_visitante = $2', [
      idReportante,
      user.id_visitante,
    ]);
    return idReportante;
  }

  if (user.rol === 'guia') {
    const { rows } = await client.query(
      'SELECT id_reportante FROM guia WHERE id_guia = $1 FOR UPDATE',
      [user.id_guia]
    );
    if (!rows.length) throw createHttpError(404, 'Guía turístico no encontrado.');
    if (rows[0].id_reportante) return rows[0].id_reportante;

    const rep = await client.query('INSERT INTO reportante DEFAULT VALUES RETURNING id_reportante');
    const idReportante = rep.rows[0].id_reportante;
    await client.query('UPDATE guia SET id_reportante = $1 WHERE id_guia = $2', [
      idReportante,
      user.id_guia,
    ]);
    return idReportante;
  }

  if (user.rol === 'institucion') {
    const { rows } = await client.query(
      'SELECT id_reportante FROM institucion WHERE rif_institucion = $1 FOR UPDATE',
      [user.rif_institucion]
    );
    if (!rows.length) throw createHttpError(404, 'Institución no encontrada.');
    if (rows[0].id_reportante) return rows[0].id_reportante;

    const rep = await client.query('INSERT INTO reportante DEFAULT VALUES RETURNING id_reportante');
    const idReportante = rep.rows[0].id_reportante;
    await client.query('UPDATE institucion SET id_reportante = $1 WHERE rif_institucion = $2', [
      idReportante,
      user.rif_institucion,
    ]);
    return idReportante;
  }

  throw createHttpError(403, 'Solo visitantes, guías o instituciones pueden reportar incidencias.');
}

function validateTargetXor(payload) {
  const hasVia = payload.id_via !== undefined && payload.id_via !== null;
  const hitoKeys = ['id_estado', 'id_municipio', 'id_parroquia', 'id_hito'];
  const presentHito = hitoKeys.filter((k) => payload[k] !== undefined && payload[k] !== null);
  const hasHito = presentHito.length > 0;

  if (hasHito === hasVia) {
    throw createHttpError(
      400,
      'R33.11: Debes indicar exactamente un hito (4 claves) o una vía (id_via), pero no ambos.'
    );
  }

  if (hasHito && presentHito.length !== 4) {
    throw createHttpError(
      400,
      'R33: Para asociar una incidencia a un hito debes indicar id_estado, id_municipio, id_parroquia e id_hito.'
    );
  }

  return hasHito
    ? {
        id_estado: Number(payload.id_estado),
        id_municipio: Number(payload.id_municipio),
        id_parroquia: Number(payload.id_parroquia),
        id_hito: Number(payload.id_hito),
        id_via: null,
      }
    : {
        id_estado: null,
        id_municipio: null,
        id_parroquia: null,
        id_hito: null,
        id_via: Number(payload.id_via),
      };
}

export async function listIncidencias(filters = {}, user = null) {
  const conditions = [];
  const params = [];

  if (filters.estado) {
    if (!ESTADOS_INCIDENCIA.includes(filters.estado)) {
      throw createHttpError(400, 'Estado de incidencia inválido.');
    }
    params.push(filters.estado);
    conditions.push(`inc.estado_incidencia = $${params.length}`);
  }

  if (filters.severidad) {
    if (!SEVERIDADES.includes(filters.severidad)) {
      throw createHttpError(400, 'Nivel de severidad inválido.');
    }
    params.push(filters.severidad);
    conditions.push(`inc.nivel_de_severidad = $${params.length}`);
  }

  if (filters.tipo === 'hito') {
    conditions.push('inc.id_hito IS NOT NULL');
  } else if (filters.tipo === 'via') {
    conditions.push('inc.id_via IS NOT NULL');
  }

  if (filters.id_estado) {
    params.push(Number(filters.id_estado));
    conditions.push(`inc.id_estado = $${params.length}`);
  }

  if (filters.desde) {
    params.push(filters.desde);
    conditions.push(`inc.fecha_deteccion >= $${params.length}::DATE`);
  }

  if (filters.hasta) {
    params.push(filters.hasta);
    conditions.push(`inc.fecha_deteccion <= $${params.length}::DATE`);
  }

  if (filters.q) {
    params.push(`%${String(filters.q).trim()}%`);
    const idx = params.length;
    conditions.push(
      `(inc.narrativa ILIKE $${idx} OR COALESCE(h.nombre_hito, '') ILIKE $${idx} OR COALESCE(vi.nombre_via, '') ILIKE $${idx})`
    );
  }

  if (filters.solo_mias === 'true') {
    const idRep = await resolveActorReportanteSubquery(user);
    if (!idRep) {
      return {
        data: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      };
    }
    params.push(idRep);
    conditions.push(`inc.id_reportante = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { page, limit, offset, sortCol, sortDir } = parsePagination(filters, SORT_MAP, 'default');

  const countSql = `
    SELECT COUNT(*)::INTEGER AS total
    FROM incidencia inc
    LEFT JOIN hito h
      ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
       = (inc.id_estado, inc.id_municipio, inc.id_parroquia, inc.id_hito)
    LEFT JOIN via vi ON vi.id_via = inc.id_via
    ${whereClause}
  `;
  const countRes = await query(countSql, params);
  const total = countRes.rows[0]?.total ?? 0;

  const listParams = [...params, limit, offset];
  const dataSql = `
    ${BASE_SELECT}
    ${whereClause}
    ORDER BY ${sortCol} ${sortDir}, inc.nro_de_reporte DESC
    LIMIT $${listParams.length - 1} OFFSET $${listParams.length}
  `;
  const { rows } = await query(dataSql, listParams);

  return {
    data: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getIncidenciaById(nroReporte) {
  const id = Number.parseInt(nroReporte, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'Número de reporte inválido.');
  }

  const { rows } = await query(`${BASE_SELECT} WHERE inc.nro_de_reporte = $1`, [id]);
  if (!rows.length) throw createHttpError(404, `No existe la incidencia N.º ${id}.`);
  return rows[0];
}

export async function createIncidencia(payload = {}, user) {
  if (!SEVERIDADES.includes(payload.nivel_de_severidad)) {
    throw createHttpError(400, 'RD8: nivel_de_severidad debe ser bajo, medio o crítico.');
  }
  if (!payload.narrativa || !String(payload.narrativa).trim()) {
    throw createHttpError(400, 'La narrativa descriptiva es obligatoria.');
  }
  if (!payload.fecha_deteccion || !payload.hora_deteccion || !payload.fecha_estimada_resolucion) {
    throw createHttpError(
      400,
      'Debes indicar fecha_deteccion, hora_deteccion y fecha_estimada_resolucion.'
    );
  }
  const hoyLocal = new Date().toLocaleDateString('en-CA');
  if (payload.fecha_deteccion > hoyLocal) {
    throw createHttpError(
      400,
      'RI1: fecha_deteccion no puede ser superior a la fecha actual.'
    );
  }
  if (payload.fecha_estimada_resolucion < payload.fecha_deteccion) {
    throw createHttpError(
      400,
      'RI3: fecha_estimada_resolucion no puede ser anterior a fecha_deteccion.'
    );
  }

  const target = validateTargetXor(payload);
  const estadoInicial = user.rol === 'institucion' ? 'activo' : 'preliminar';
  const rifVerifica = user.rol === 'institucion' ? user.rif_institucion : null;
  const fechaVerificacion = user.rol === 'institucion' ? payload.fecha_deteccion : null;

  const createdId = await withTransaction(async (client) => {
    const idReportante = await ensureReportanteId(client, user);
    const { rows } = await client.query(
      `INSERT INTO incidencia (
        fecha_deteccion, hora_deteccion, fecha_estimada_resolucion, narrativa,
        estado_incidencia, nivel_de_severidad, id_reportante,
        id_estado, id_municipio, id_parroquia, id_hito, id_via,
        rif_institucion_verifica, fecha_de_verificacion
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING nro_de_reporte`,
      [
        payload.fecha_deteccion,
        payload.hora_deteccion,
        payload.fecha_estimada_resolucion,
        String(payload.narrativa).trim(),
        estadoInicial,
        payload.nivel_de_severidad,
        idReportante,
        target.id_estado,
        target.id_municipio,
        target.id_parroquia,
        target.id_hito,
        target.id_via,
        rifVerifica,
        fechaVerificacion,
      ]
    );
    return rows[0].nro_de_reporte;
  });

  return getIncidenciaById(createdId);
}

export async function updateIncidenciaPreliminar(nroReporte, payload = {}, user) {
  const existente = await getIncidenciaById(nroReporte);
  const idRepUsuario = await resolveActorReportanteSubquery(user);

  if (!idRepUsuario || existente.id_reportante !== idRepUsuario) {
    throw createHttpError(403, 'RF-70: Solo el autor del reporte puede modificar esta incidencia.');
  }
  if (existente.estado_incidencia !== 'preliminar') {
    throw createHttpError(
      400,
      'RF-70: Solo se pueden corregir incidencias mientras estén en estado preliminar.'
    );
  }
  if (payload.nivel_de_severidad && !SEVERIDADES.includes(payload.nivel_de_severidad)) {
    throw createHttpError(400, 'RD8: nivel_de_severidad inválido.');
  }

  let target = {
    id_estado: existente.id_estado,
    id_municipio: existente.id_municipio,
    id_parroquia: existente.id_parroquia,
    id_hito: existente.id_hito,
    id_via: existente.id_via,
  };
  if (payload.id_via !== undefined || payload.id_hito !== undefined) {
    target = validateTargetXor(payload);
  }

  await query(
    `UPDATE incidencia
     SET narrativa                 = COALESCE($1, narrativa),
         nivel_de_severidad        = COALESCE($2, nivel_de_severidad),
         fecha_estimada_resolucion = COALESCE($3, fecha_estimada_resolucion),
         id_estado                 = $4,
         id_municipio              = $5,
         id_parroquia              = $6,
         id_hito                   = $7,
         id_via                    = $8
     WHERE nro_de_reporte = $9`,
    [
      payload.narrativa?.trim() ?? null,
      payload.nivel_de_severidad ?? null,
      payload.fecha_estimada_resolucion ?? null,
      target.id_estado,
      target.id_municipio,
      target.id_parroquia,
      target.id_hito,
      target.id_via,
      existente.nro_de_reporte,
    ]
  );

  return getIncidenciaById(existente.nro_de_reporte);
}

export async function deleteIncidenciaPreliminar(nroReporte, user) {
  const existente = await getIncidenciaById(nroReporte);
  const idRepUsuario = await resolveActorReportanteSubquery(user);

  if (!idRepUsuario || existente.id_reportante !== idRepUsuario) {
    throw createHttpError(403, 'RF-74: Solo el reportante autor puede retirar esta incidencia.');
  }
  if (existente.estado_incidencia !== 'preliminar') {
    throw createHttpError(
      400,
      'RF-74: Solo se pueden retirar incidencias mientras sigan en estado preliminar.'
    );
  }

  await query('DELETE FROM incidencia WHERE nro_de_reporte = $1', [existente.nro_de_reporte]);
  return { deleted: true, nro_de_reporte: existente.nro_de_reporte };
}

export async function verificarIncidencia(nroReporte, payload = {}, user) {
  const id = Number.parseInt(nroReporte, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'Número de reporte inválido.');
  }
  if (typeof payload.aprobar !== 'boolean') {
    throw createHttpError(400, 'RF-71: Debes indicar aprobar: true o false.');
  }
  if (payload.nivel_de_severidad && !SEVERIDADES.includes(payload.nivel_de_severidad)) {
    throw createHttpError(400, 'RD8: nivel_de_severidad inválido.');
  }

  await query('CALL sp_andres_verificar_incidencia($1::INTEGER, $2::VARCHAR, $3::BOOLEAN, $4::VARCHAR, $5::DATE)', [
    id,
    user.rif_institucion,
    payload.aprobar,
    payload.nivel_de_severidad ?? null,
    payload.fecha_de_verificacion ?? null,
  ]);

  return getIncidenciaById(id);
}

export async function prorrogarIncidencia(nroReporte, payload = {}) {
  const id = Number.parseInt(nroReporte, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'Número de reporte inválido.');
  }
  if (!payload.fecha_prorroga || !payload.justificacion_prorroga) {
    throw createHttpError(400, 'RI7/RF-72: Debes indicar fecha_prorroga y justificacion_prorroga.');
  }

  await query('CALL sp_andres_prorrogar_incidencia($1::INTEGER, $2::DATE, $3::VARCHAR)', [
    id,
    payload.fecha_prorroga,
    String(payload.justificacion_prorroga).trim(),
  ]);

  return getIncidenciaById(id);
}

export async function cerrarIncidencia(nroReporte, payload = {}, user) {
  const id = Number.parseInt(nroReporte, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'Número de reporte inválido.');
  }

  await query('CALL sp_andres_cerrar_incidencia($1::INTEGER, $2::VARCHAR, $3::DATE)', [
    id,
    user.rif_institucion,
    payload.fecha_cierre ?? null,
  ]);

  return getIncidenciaById(id);
}

export async function vencerIncidencias() {
  const { rows } = await query('SELECT fn_andres_vencer_incidencias() AS actualizadas');
  return { actualizadas: rows[0]?.actualizadas ?? 0 };
}
