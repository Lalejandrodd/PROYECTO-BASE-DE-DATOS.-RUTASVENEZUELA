// Servicio de Evaluaciones / Reseñas (R34, RD9, RV1..RV3, RF-75..RF-79) | Autor: Andrés E. Gil B. (Equipo 9)
import { randomBytes } from 'node:crypto';
import { query } from '../config/db.js';
import { createHttpError, parsePagination } from '../utils/httpError.js';

const SORT_MAP = {
  default: 'ev.fecha_emision',
  fecha_emision: 'ev.fecha_emision',
  calificacion: 'ev.calificacion',
  seguridad_percibida: 'ev.seguridad_percibida',
  codigo_resena: 'ev.codigo_resena',
};

const BASE_SELECT = `
  SELECT
    ev.*,
    vt.nombres_visitante || ' ' || vt.apellidos_visitante AS autor_nombre,
    vt.pais_de_origen AS autor_pais,
    CASE WHEN ev.id_ruta IS NOT NULL THEN 'ruta' ELSE 'hito' END AS tipo_objetivo,
    COALESCE(r.nombre_ruta, h.nombre_hito) AS nombre_objetivo,
    r.nombre_ruta,
    er.nombre_estado AS ruta_estado,
    mr.nombre_municipio AS ruta_municipio,
    h.nombre_hito,
    eh.nombre_estado AS hito_estado,
    mh.nombre_municipio AS hito_municipio,
    ph.nombre_parroquia AS hito_parroquia
  FROM evaluacion ev
  JOIN visitante vt ON vt.id_visitante = ev.id_visitante
  LEFT JOIN ruta r
    ON (r.id_estado, r.id_municipio, r.id_ruta)
     = (ev.id_estado_ruta, ev.id_municipio_ruta, ev.id_ruta)
  LEFT JOIN municipio mr
    ON (mr.id_estado, mr.id_municipio) = (r.id_estado, r.id_municipio)
  LEFT JOIN estado er ON er.id_estado = mr.id_estado
  LEFT JOIN hito h
    ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
     = (ev.id_estado_hito, ev.id_municipio_hito, ev.id_parroquia, ev.id_hito)
  LEFT JOIN parroquia ph
    ON (ph.id_estado, ph.id_municipio, ph.id_parroquia)
     = (h.id_estado, h.id_municipio, h.id_parroquia)
  LEFT JOIN municipio mh
    ON (mh.id_estado, mh.id_municipio) = (ph.id_estado, ph.id_municipio)
  LEFT JOIN estado eh ON eh.id_estado = mh.id_estado
`;

function assertScore(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    throw createHttpError(400, `RD9: ${fieldName} debe ser un entero entre 1 y 5.`);
  }
  return num;
}

function validateObjetivoXor(payload) {
  const rutaKeys = ['id_estado_ruta', 'id_municipio_ruta', 'id_ruta'];
  const hitoKeys = ['id_estado_hito', 'id_municipio_hito', 'id_parroquia', 'id_hito'];

  const rutaPresent = rutaKeys.filter((k) => payload[k] !== undefined && payload[k] !== null);
  const hitoPresent = hitoKeys.filter((k) => payload[k] !== undefined && payload[k] !== null);

  const hasRuta = rutaPresent.length > 0;
  const hasHito = hitoPresent.length > 0;

  if (hasRuta === hasHito) {
    throw createHttpError(
      400,
      'RV1: Una evaluación debe referirse exactamente a una ruta o a un hito, no a ambos.'
    );
  }
  if (hasRuta && rutaPresent.length !== 3) {
    throw createHttpError(
      400,
      'RV1: Para evaluar una ruta debes indicar id_estado_ruta, id_municipio_ruta e id_ruta.'
    );
  }
  if (hasHito && hitoPresent.length !== 4) {
    throw createHttpError(
      400,
      'RV1: Para evaluar un hito debes indicar id_estado_hito, id_municipio_hito, id_parroquia e id_hito.'
    );
  }

  return hasRuta
    ? {
        id_estado_ruta: Number(payload.id_estado_ruta),
        id_municipio_ruta: Number(payload.id_municipio_ruta),
        id_ruta: Number(payload.id_ruta),
        id_estado_hito: null,
        id_municipio_hito: null,
        id_parroquia: null,
        id_hito: null,
      }
    : {
        id_estado_ruta: null,
        id_municipio_ruta: null,
        id_ruta: null,
        id_estado_hito: Number(payload.id_estado_hito),
        id_municipio_hito: Number(payload.id_municipio_hito),
        id_parroquia: Number(payload.id_parroquia),
        id_hito: Number(payload.id_hito),
      };
}

export async function listEvaluaciones(filters = {}, user = null) {
  const conditions = [];
  const params = [];

  if (filters.tipo === 'ruta') {
    conditions.push('ev.id_ruta IS NOT NULL');
  } else if (filters.tipo === 'hito') {
    conditions.push('ev.id_hito IS NOT NULL');
  }

  if (filters.id_ruta) {
    params.push(Number(filters.id_ruta));
    conditions.push(`ev.id_ruta = $${params.length}`);
  }

  if (filters.id_hito) {
    params.push(Number(filters.id_hito));
    conditions.push(`ev.id_hito = $${params.length}`);
  }

  if (filters.calificacion_min) {
    params.push(Number(filters.calificacion_min));
    conditions.push(`ev.calificacion >= $${params.length}`);
  }

  if (filters.q) {
    params.push(`%${String(filters.q).trim()}%`);
    const idx = params.length;
    conditions.push(
      `(ev.opinion ILIKE $${idx} OR COALESCE(r.nombre_ruta, '') ILIKE $${idx} OR COALESCE(h.nombre_hito, '') ILIKE $${idx})`
    );
  }

  if (filters.solo_mias === 'true') {
    if (!user?.id_visitante) {
      return {
        data: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      };
    }
    params.push(user.id_visitante);
    conditions.push(`ev.id_visitante = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { page, limit, offset, sortCol, sortDir } = parsePagination(filters, SORT_MAP, 'default');

  const countSql = `
    SELECT COUNT(*)::INTEGER AS total
    FROM evaluacion ev
    LEFT JOIN ruta r
      ON (r.id_estado, r.id_municipio, r.id_ruta)
       = (ev.id_estado_ruta, ev.id_municipio_ruta, ev.id_ruta)
    LEFT JOIN hito h
      ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
       = (ev.id_estado_hito, ev.id_municipio_hito, ev.id_parroquia, ev.id_hito)
    ${whereClause}
  `;
  const countRes = await query(countSql, params);
  const total = countRes.rows[0]?.total ?? 0;

  const listParams = [...params, limit, offset];
  const dataSql = `
    ${BASE_SELECT}
    ${whereClause}
    ORDER BY ${sortCol} ${sortDir}, ev.codigo_resena DESC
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

export async function listElegibles(user) {
  const [rutasRes, hitosRes] = await Promise.all([
    query(
      `SELECT
         r.id_estado, r.id_municipio, r.id_ruta, r.nombre_ruta,
         e.nombre_estado, m.nombre_municipio,
         MAX(c.fecha_hora_fin) AS ultima_finalizacion
       FROM completa c
       JOIN ruta r
         ON (r.id_estado, r.id_municipio, r.id_ruta)
          = (c.id_estado, c.id_municipio, c.id_ruta)
       JOIN municipio m ON (m.id_estado, m.id_municipio) = (r.id_estado, r.id_municipio)
       JOIN estado e ON e.id_estado = m.id_estado
       WHERE c.id_visitante = $1 AND c.fecha_hora_fin IS NOT NULL
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta, r.nombre_ruta, e.nombre_estado, m.nombre_municipio
       ORDER BY ultima_finalizacion DESC`,
      [user.id_visitante]
    ),
    query(
      `SELECT
         h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito,
         p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
         MAX(pp.fecha_hora_paso) AS ultimo_paso
       FROM pasa_por pp
       JOIN hito h
         ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
          = (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito)
       JOIN parroquia p ON (p.id_estado, p.id_municipio, p.id_parroquia) = (h.id_estado, h.id_municipio, h.id_parroquia)
       JOIN municipio m ON (m.id_estado, m.id_municipio) = (p.id_estado, p.id_municipio)
       JOIN estado e ON e.id_estado = m.id_estado
       WHERE pp.id_visitante = $1
       GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito,
                p.nombre_parroquia, m.nombre_municipio, e.nombre_estado
       ORDER BY ultimo_paso DESC`,
      [user.id_visitante]
    ),
  ]);

  return {
    rutas: rutasRes.rows,
    hitos: hitosRes.rows,
  };
}

export async function createEvaluacion(payload = {}, user) {
  const calificacion = assertScore(payload.calificacion, 'calificacion');
  const seguridad = assertScore(payload.seguridad_percibida, 'seguridad_percibida');

  if (!payload.opinion || !String(payload.opinion).trim()) {
    throw createHttpError(400, 'La opinión escrita es obligatoria (RF-75).');
  }

  const objetivo = validateObjetivoXor(payload);
  const codigoResena =
    String(payload.codigo_resena ?? '').trim() || `RES-${randomBytes(3).toString('hex').toUpperCase()}`;
  const fechaEmision = payload.fecha_emision ?? new Date().toISOString().slice(0, 10);

  await query(
    `INSERT INTO evaluacion (
      codigo_resena, calificacion, seguridad_percibida, fecha_emision,
      opinion, marca_verificada_recorr, id_visitante,
      id_estado_ruta, id_municipio_ruta, id_ruta,
      id_estado_hito, id_municipio_hito, id_parroquia, id_hito
    ) VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      codigoResena,
      calificacion,
      seguridad,
      fechaEmision,
      String(payload.opinion).trim(),
      user.id_visitante,
      objetivo.id_estado_ruta,
      objetivo.id_municipio_ruta,
      objetivo.id_ruta,
      objetivo.id_estado_hito,
      objetivo.id_municipio_hito,
      objetivo.id_parroquia,
      objetivo.id_hito,
    ]
  );

  const { rows } = await query(`${BASE_SELECT} WHERE ev.codigo_resena = $1`, [codigoResena]);
  return rows[0];
}

export async function updateEvaluacion(codigoResena, payload = {}, user) {
  const existingRes = await query('SELECT * FROM evaluacion WHERE codigo_resena = $1', [codigoResena]);
  if (!existingRes.rows.length) {
    throw createHttpError(404, `No existe la evaluación ${codigoResena}.`);
  }
  const existing = existingRes.rows[0];
  if (existing.id_visitante !== user.id_visitante) {
    throw createHttpError(403, 'RF-77: Solo el autor puede editar su propia evaluación.');
  }

  const calificacion =
    payload.calificacion !== undefined
      ? assertScore(payload.calificacion, 'calificacion')
      : existing.calificacion;
  const seguridad =
    payload.seguridad_percibida !== undefined
      ? assertScore(payload.seguridad_percibida, 'seguridad_percibida')
      : existing.seguridad_percibida;
  const opinion =
    payload.opinion !== undefined ? String(payload.opinion).trim() : existing.opinion;

  if (!opinion) {
    throw createHttpError(400, 'La opinión no puede quedar vacía.');
  }

  await query(
    `UPDATE evaluacion
     SET calificacion        = $1,
         seguridad_percibida = $2,
         opinion             = $3
     WHERE codigo_resena = $4`,
    [calificacion, seguridad, opinion, codigoResena]
  );

  const { rows } = await query(`${BASE_SELECT} WHERE ev.codigo_resena = $1`, [codigoResena]);
  return rows[0];
}

export async function deleteEvaluacion(codigoResena, user) {
  const existingRes = await query('SELECT id_visitante FROM evaluacion WHERE codigo_resena = $1', [
    codigoResena,
  ]);
  if (!existingRes.rows.length) {
    throw createHttpError(404, `No existe la evaluación ${codigoResena}.`);
  }

  const esAdmin = user.rol === 'administrador';
  const esAutor = existingRes.rows[0].id_visitante === user.id_visitante;
  if (!esAdmin && !esAutor) {
    throw createHttpError(
      403,
      'RF-78/RF-79: Solo el visitante autor o un administrador puede eliminar esta evaluación.'
    );
  }

  await query('DELETE FROM evaluacion WHERE codigo_resena = $1', [codigoResena]);
  return { deleted: true, codigo_resena: codigoResena };
}
