// Servicio de Credenciales de Acceso (R35-R36, RX5, RC1..RC4, RF-61..RF-67) | Autor: Andrés E. Gil B. (Equipo 9)
import { randomBytes } from 'node:crypto';
import { query, withTransaction } from '../config/db.js';
import { createHttpError, parsePagination } from '../utils/httpError.js';

const ESTADOS_CREDENCIAL = ['emitido', 'canjeado', 'cancelado', 'vencido'];

const SORT_MAP = {
  default: 'ca.fecha_hora_visita',
  codigo_verificacion: 'ca.codigo_verificacion',
  fecha_hora_visita: 'ca.fecha_hora_visita',
  estado_credencial: 'ca.estado_credencial',
  monto_abonado: 'ca.monto_abonado',
};

const BASE_SELECT = `
  SELECT
    ca.*,
    vt.tipo_doc_visitante,
    vt.nro_doc_visitante,
    vt.nombres_visitante || ' ' || vt.apellidos_visitante AS visitante_nombre,
    g.nro_rtn AS guia_rtn,
    g.licencia AS guia_licencia,
    g.acreditacion AS guia_nombre,
    co.razon_social AS comercio_nombre,
    co.hora_apertura_comercio_aliado,
    co.hora_cierre_comercio_aliado,
    ex.titulo_exper_promo AS experiencia_titulo,
    ex.codigo_promocional,
    ex.porcentaje_descuento,
    COALESCE((
      SELECT json_agg(json_build_object(
        'id_estado', a.id_estado,
        'id_municipio', a.id_municipio,
        'id_parroquia', a.id_parroquia,
        'id_hito', a.id_hito,
        'nombre_hito', h.nombre_hito,
        'es_libre_acceso', h.es_libre_acceso,
        'hora_apertura_hito', h.hora_apertura_hito,
        'horario_cierre_hito', h.horario_cierre_hito
      ) ORDER BY h.nombre_hito)
      FROM accede_a a
      JOIN hito h
        ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
         = (a.id_estado, a.id_municipio, a.id_parroquia, a.id_hito)
      WHERE a.codigo_verificacion = ca.codigo_verificacion
    ), '[]'::json) AS hitos
  FROM credencial_de_acceso ca
  JOIN visitante vt ON vt.id_visitante = ca.id_visitante
  LEFT JOIN guia g ON g.id_guia = ca.id_guia
  LEFT JOIN comercio_aliado co ON co.rif_comercio_aliado = ca.rif_comercio_aliado
  LEFT JOIN experiencia_promocional ex ON ex.id_exper_promo = ca.id_exper_promo
`;

function formatTimePart(dateObj) {
  return dateObj.toTimeString().slice(0, 8);
}

function formatDatePart(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function getCredencialByCodigo(codigo) {
  const { rows } = await query(`${BASE_SELECT} WHERE ca.codigo_verificacion = $1`, [codigo]);
  if (!rows.length) throw createHttpError(404, `No existe la credencial ${codigo}.`);
  return rows[0];
}

export async function listCredenciales(filters = {}, user) {
  const conditions = [];
  const params = [];

  if (user.rol === 'visitante') {
    params.push(user.id_visitante);
    conditions.push(`ca.id_visitante = $${params.length}`);
  } else if (user.rol === 'guia') {
    params.push(user.id_guia);
    conditions.push(`ca.id_guia = $${params.length}`);
  } else if (user.rol === 'comercio_aliado') {
    params.push(user.rif_comercio_aliado);
    conditions.push(`ca.rif_comercio_aliado = $${params.length}`);
  }

  if (filters.estado) {
    if (!ESTADOS_CREDENCIAL.includes(filters.estado)) {
      throw createHttpError(400, 'Estado de credencial inválido.');
    }
    params.push(filters.estado);
    conditions.push(`ca.estado_credencial = $${params.length}`);
  }

  if (filters.q) {
    params.push(`%${String(filters.q).trim()}%`);
    const idx = params.length;
    conditions.push(
      `(ca.codigo_verificacion ILIKE $${idx} OR COALESCE(ex.titulo_exper_promo, '') ILIKE $${idx} OR vt.nombres_visitante ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { page, limit, offset, sortCol, sortDir } = parsePagination(filters, SORT_MAP, 'default');

  const countSql = `
    SELECT COUNT(*)::INTEGER AS total
    FROM credencial_de_acceso ca
    JOIN visitante vt ON vt.id_visitante = ca.id_visitante
    LEFT JOIN experiencia_promocional ex ON ex.id_exper_promo = ca.id_exper_promo
    ${whereClause}
  `;
  const countRes = await query(countSql, params);
  const total = countRes.rows[0]?.total ?? 0;

  const listParams = [...params, limit, offset];
  const dataSql = `
    ${BASE_SELECT}
    ${whereClause}
    ORDER BY ${sortCol} ${sortDir}, ca.codigo_verificacion DESC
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

export async function createCredencial(payload = {}, user) {
  const nroBeneficiarios = Number(payload.nro_beneficiarios);
  const montoAbonado = Number(payload.monto_abonado);

  if (!Number.isInteger(nroBeneficiarios) || nroBeneficiarios < 1) {
    throw createHttpError(400, 'RD10b: nro_beneficiarios debe ser un entero mayor o igual a 1.');
  }
  if (!Number.isFinite(montoAbonado) || montoAbonado < 0) {
    throw createHttpError(400, 'RD10: monto_abonado debe ser un número mayor o igual a 0.');
  }
  if (!payload.fecha_hora_visita) {
    throw createHttpError(400, 'Debes indicar fecha_hora_visita.');
  }

  const hasGuia = payload.id_guia !== undefined && payload.id_guia !== null;
  const hasComercio =
    payload.rif_comercio_aliado !== undefined &&
    payload.rif_comercio_aliado !== null &&
    String(payload.rif_comercio_aliado).trim() !== '';

  if (hasGuia === hasComercio) {
    throw createHttpError(
      400,
      'RC1: La credencial debe asignar exactamente un validador (id_guia o rif_comercio_aliado).'
    );
  }

  if (!Array.isArray(payload.hitos) || payload.hitos.length === 0) {
    throw createHttpError(
      400,
      'R35/R36: La credencial debe dar acceso al menos a un hito en accede_a.'
    );
  }

  for (const h of payload.hitos) {
    if (!h?.id_estado || !h?.id_municipio || !h?.id_parroquia || !h?.id_hito) {
      throw createHttpError(
        400,
        'Cada hito en ACCEDE_A debe incluir id_estado, id_municipio, id_parroquia e id_hito.'
      );
    }
  }

  const codigo =
    String(payload.codigo_verificacion ?? '').trim() ||
    `CRD-${randomBytes(3).toString('hex').toUpperCase()}`;

  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO credencial_de_acceso (
        codigo_verificacion, fecha_hora_visita, estado_credencial, fecha_hora_canje,
        monto_abonado, nro_beneficiarios, id_visitante, id_guia, rif_comercio_aliado, id_exper_promo
      ) VALUES ($1, $2::TIMESTAMP, 'emitido', NULL, $3, $4, $5, $6, $7, $8)`,
      [
        codigo,
        payload.fecha_hora_visita,
        montoAbonado,
        nroBeneficiarios,
        user.id_visitante,
        hasGuia ? Number(payload.id_guia) : null,
        hasComercio ? String(payload.rif_comercio_aliado).trim() : null,
        payload.id_exper_promo ?? null,
      ]
    );

    for (const h of payload.hitos) {
      await client.query(
        `INSERT INTO accede_a (codigo_verificacion, id_estado, id_municipio, id_parroquia, id_hito)
         VALUES ($1, $2, $3, $4, $5)`,
        [codigo, Number(h.id_estado), Number(h.id_municipio), Number(h.id_parroquia), Number(h.id_hito)]
      );
    }
  });

  return getCredencialByCodigo(codigo);
}

export async function validarCredencial(codigoVerificacion, user) {
  const credencial = await getCredencialByCodigo(codigoVerificacion);

  const asignadaAValidador =
    user.rol === 'administrador' ||
    (user.rol === 'guia' && credencial.id_guia === user.id_guia) ||
    (user.rol === 'comercio_aliado' && credencial.rif_comercio_aliado === user.rif_comercio_aliado);

  if (!asignadaAValidador) {
    return {
      valido: false,
      motivo: 'No asignada a este validador',
      credencial,
    };
  }

  if (credencial.estado_credencial === 'canjeado') {
    return { valido: false, motivo: 'Canjeado', credencial };
  }
  if (credencial.estado_credencial === 'cancelado') {
    return { valido: false, motivo: 'Cancelado', credencial };
  }
  if (credencial.estado_credencial === 'vencido') {
    return { valido: false, motivo: 'Vencido', credencial };
  }

  const now = new Date();
  const visita = new Date(credencial.fecha_hora_visita);
  const mismaFecha = formatDatePart(now) === formatDatePart(visita);
  const horaActual = formatTimePart(now);

  let enHorario = mismaFecha;
  if (enHorario && credencial.rif_comercio_aliado) {
    enHorario =
      horaActual >= credencial.hora_apertura_comercio_aliado &&
      horaActual <= credencial.hora_cierre_comercio_aliado;
  }
  if (enHorario && Array.isArray(credencial.hitos)) {
    for (const h of credencial.hitos) {
      if (!h.es_libre_acceso) {
        if (horaActual < h.hora_apertura_hito || horaActual > h.horario_cierre_hito) {
          enHorario = false;
          break;
        }
      }
    }
  }

  return {
    valido: enHorario,
    motivo: enHorario ? 'Válida' : 'Fuera de fecha u horario',
    credencial,
  };
}

export async function canjearCredencial(codigoVerificacion, payload = {}, user) {
  const idGuia = user.rol === 'guia' ? user.id_guia : null;
  const rifComercio = user.rol === 'comercio_aliado' ? user.rif_comercio_aliado : null;

  await query(
    'CALL sp_andres_canjear_credencial($1::VARCHAR, $2::INTEGER, $3::VARCHAR, $4::TIMESTAMP)',
    [codigoVerificacion, idGuia, rifComercio, payload.fecha_hora_canje ?? null]
  );

  return getCredencialByCodigo(codigoVerificacion);
}

export async function cancelarCredencial(codigoVerificacion, user) {
  await query('CALL sp_andres_cancelar_credencial($1::VARCHAR, $2::INTEGER)', [
    codigoVerificacion,
    user.id_visitante,
  ]);
  return getCredencialByCodigo(codigoVerificacion);
}

export async function vencerCredenciales() {
  const { rows } = await query('SELECT fn_andres_vencer_credenciales() AS actualizadas');
  return { actualizadas: rows[0]?.actualizadas ?? 0 };
}
