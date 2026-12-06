// backend/src/controllers/reportes.controller.js
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler, ok, notFoundError, badRequest } from '../utils/http.js';

/**
 * Helper: si jsreport está disponible, renderiza el template; si no, devuelve JSON estándar { ok: true, data }.
 */
async function renderReport(res, templateName, data) {
  try {
    const response = await fetch(`${env.jsreportUrl}/api/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        template: { name: templateName },
        data,
      }),
    });
    if (!response.ok) throw new Error(`jsreport ${response.status}`);
    res.setHeader('Content-Type', response.headers.get('content-type') || 'application/pdf');
    const buffer = Buffer.from(await response.arrayBuffer());
    res.send(buffer);
  } catch {
    ok(res, { template: templateName, ...data, nota: 'jsreport no disponible; datos en JSON.' });
  }
}

/**
 * RV-01 — Ficha integral del hito y cobertura en rutas
 * GET /api/reportes/rv01?id_estado=1&id_municipio=1&id_parroquia=1&id_hito=1
 */
export const rv01 = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio, id_parroquia, id_hito } = req.query;
  if (!id_estado || !id_municipio || !id_parroquia || !id_hito) {
    throw badRequest('Se requieren id_estado, id_municipio, id_parroquia e id_hito.');
  }

  const key = [Number(id_estado), Number(id_municipio), Number(id_parroquia), Number(id_hito)];

  const { rows } = await query(`
    SELECT h.*, p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
           COALESCE(json_agg(DISTINCT hc.categoria_hito) FILTER (WHERE hc.categoria_hito IS NOT NULL), '[]') AS categorias,
           COALESCE(json_agg(DISTINCT jsonb_build_object(
             'id_recurso_tridimensional', pa.id_recurso_tridimensional,
             'radio_activacion', pa.radio_activacion
           )) FILTER (WHERE pa.id_recurso_tridimensional IS NOT NULL), '[]') AS anclajes,
           COALESCE(ROUND(AVG(ev.calificacion)::numeric, 1), 0) AS calificacion_promedio,
           COALESCE(ROUND(AVG(ev.seguridad_percibida)::numeric, 1), 0) AS seguridad_promedio,
           COUNT(DISTINCT ev.codigo_resena)::int AS total_resenas
      FROM hito h
      JOIN parroquia p USING (id_estado, id_municipio, id_parroquia)
      JOIN municipio m USING (id_estado, id_municipio)
      JOIN estado e    USING (id_estado)
      LEFT JOIN hito_categoria hc USING (id_estado, id_municipio, id_parroquia, id_hito)
      LEFT JOIN punto_de_anclaje pa USING (id_estado, id_municipio, id_parroquia, id_hito)
      LEFT JOIN evaluacion ev ON ev.id_estado_hito = h.id_estado
                             AND ev.id_municipio_hito = h.id_municipio
                             AND ev.id_parroquia = h.id_parroquia
                             AND ev.id_hito = h.id_hito
     WHERE h.id_estado=$1 AND h.id_municipio=$2 AND h.id_parroquia=$3 AND h.id_hito=$4
     GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
              p.nombre_parroquia, m.nombre_municipio, e.nombre_estado
  `, key);

  if (rows.length === 0) throw notFoundError('Hito no encontrado.');

  // Uso del índice secundario idx_incluye_hito (clave invertida) para agilizar la búsqueda de rutas que incluyen este hito
  const { rows: rutas } = await query(`
    SELECT r.nombre_ruta,
           CASE WHEN rf.id_ruta IS NOT NULL THEN 'Fija' ELSE 'Dinámica' END AS tipo,
           i.orden_recorrido,
           r.duracion_estimada,
           r.nivel_dificultad
      FROM incluye i
      JOIN ruta r ON i.id_estado_ruta = r.id_estado
                 AND i.id_municipio_ruta = r.id_municipio
                 AND i.id_ruta = r.id_ruta
      LEFT JOIN ruta_fija rf ON  rf.id_estado = r.id_estado
                             AND rf.id_municipio = r.id_municipio
                             AND rf.id_ruta = r.id_ruta
     WHERE i.id_estado_hito=$1 AND i.id_municipio_hito=$2 AND i.id_parroquia=$3 AND i.id_hito=$4
     ORDER BY r.nombre_ruta
  `, key);

  const { rows: paradasCercanas } = await query(`
    SELECT ca.codigo_oficial, pt.nombre_parada, pt.modalidad_transporte, ca.distancia
      FROM cercana_a ca
      JOIN parada_trasbordo pt USING (codigo_oficial)
     WHERE ca.id_estado=$1 AND ca.id_municipio=$2 AND ca.id_parroquia=$3 AND ca.id_hito=$4
     ORDER BY ca.distancia ASC
  `, key);

  const { rows: incidenciasActivas } = await query(`
    SELECT nro_de_reporte, nivel_de_severidad, estado_incidencia, narrativa, fecha_estimada_resolucion
      FROM incidencia
     WHERE id_estado=$1 AND id_municipio=$2 AND id_parroquia=$3 AND id_hito=$4
       AND estado_incidencia IN ('activo', 'preliminar')
     ORDER BY fecha_deteccion DESC
  `, key);

  await renderReport(res, 'rv-01-ficha-hito', {
    hito: rows[0],
    rutas,
    paradas_cercanas: paradasCercanas,
    incidencias_activas: incidenciasActivas,
  });
});

/**
 * RV-02 — Rutas por categoría y territorio
 */
export const rv02 = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio, categoria, nivel_dificultad, duracion_max } = req.query;
  const conds = []; const params = [];
  if (id_estado)        { params.push(Number(id_estado));    conds.push(`r.id_estado = $${params.length}`); }
  if (id_municipio)     { params.push(Number(id_municipio)); conds.push(`r.id_municipio = $${params.length}`); }
  if (categoria)        { params.push(categoria);            conds.push(`hc.categoria_hito = $${params.length}`); }
  // Uso del índice secundario idx_ruta_dificultad para agilizar el filtrado de rutas por nivel de dificultad en RV-02
  if (nivel_dificultad) { params.push(nivel_dificultad);     conds.push(`r.nivel_dificultad = $${params.length}`); }
  if (duracion_max)     { params.push(Number(duracion_max)); conds.push(`r.duracion_estimada <= $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

  const { rows } = await query(`
    SELECT r.id_estado, r.id_municipio, r.id_ruta,
           r.nombre_ruta, r.duracion_estimada, r.nivel_dificultad,
           e.nombre_estado, m.nombre_municipio,
           CASE WHEN rf.id_ruta IS NOT NULL THEN 'Fija' ELSE 'Dinámica' END AS tipo,
           COALESCE(rf.guia_curador, 'Visitante') AS guia,
           COUNT(DISTINCT i.id_hito)::int AS total_hitos,
           COALESCE(ROUND(AVG(ev.calificacion)::numeric, 1), 0) AS calificacion_promedio,
           COUNT(DISTINCT c.fecha_hora_inicio)::int AS total_recorridos
      FROM ruta r
      JOIN estado e    USING (id_estado)
      JOIN municipio m USING (id_estado, id_municipio)
      LEFT JOIN ruta_fija rf ON  rf.id_estado = r.id_estado
                             AND rf.id_municipio = r.id_municipio
                             AND rf.id_ruta = r.id_ruta
      LEFT JOIN incluye i ON i.id_estado_ruta=r.id_estado AND i.id_municipio_ruta=r.id_municipio AND i.id_ruta=r.id_ruta
      LEFT JOIN hito h ON i.id_estado_hito=h.id_estado AND i.id_municipio_hito=h.id_municipio
                      AND i.id_parroquia=h.id_parroquia AND i.id_hito=h.id_hito
      LEFT JOIN hito_categoria hc ON h.id_estado=hc.id_estado AND h.id_municipio=hc.id_municipio
                                 AND h.id_parroquia=hc.id_parroquia AND h.id_hito=hc.id_hito
      LEFT JOIN evaluacion ev ON ev.id_estado_ruta=r.id_estado AND ev.id_municipio_ruta=r.id_municipio AND ev.id_ruta=r.id_ruta
      -- Uso del índice secundario idx_completa_ruta (clave invertida) para agilizar el conteo de recorridos por ruta
      LEFT JOIN completa c    ON c.id_estado=r.id_estado AND c.id_municipio=r.id_municipio AND c.id_ruta=r.id_ruta
     ${where}
     GROUP BY r.id_estado, r.id_municipio, r.id_ruta, e.nombre_estado, m.nombre_municipio, rf.id_ruta, rf.guia_curador
     ORDER BY calificacion_promedio DESC, r.nombre_ruta
  `, params);

  await renderReport(res, 'rv-02-rutas-categoria', { filtros: req.query, rutas: rows });
});

/**
 * RV-03 — Servicios en ruta y tiempo estimado de llegada (Primera Entrega p.28/p.52)
 */
export const rv03 = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio, id_ruta, categoria } = req.query;
  if (!id_estado || !id_municipio || !id_ruta) {
    throw badRequest('Se requieren id_estado, id_municipio e id_ruta.');
  }

  const { rows: [ruta] } = await query(`
    SELECT r.*, e.nombre_estado, m.nombre_municipio
      FROM ruta r
      JOIN estado e    USING (id_estado)
      JOIN municipio m USING (id_estado, id_municipio)
     WHERE r.id_estado=$1 AND r.id_municipio=$2 AND r.id_ruta=$3
  `, [Number(id_estado), Number(id_municipio), Number(id_ruta)]);

  if (!ruta) throw notFoundError('Ruta no encontrada.');

  const { rows: pasos } = await query(`
    SELECT i.orden_recorrido,
           h.nombre_hito,
           p.nombre_parroquia,
           h.estado_operativo_hito,
           h.es_libre_acceso,
           h.hora_apertura_hito,
           h.horario_cierre_hito,
           COALESCE(array_agg(DISTINCT hc.categoria_hito) FILTER (WHERE hc.categoria_hito IS NOT NULL), '{}') AS categorias
      FROM incluye i
      JOIN hito h ON i.id_estado_hito=h.id_estado AND i.id_municipio_hito=h.id_municipio
                 AND i.id_parroquia=h.id_parroquia AND i.id_hito=h.id_hito
      JOIN parroquia p ON h.id_estado=p.id_estado AND h.id_municipio=p.id_municipio AND h.id_parroquia=p.id_parroquia
      LEFT JOIN hito_categoria hc ON h.id_estado=hc.id_estado AND h.id_municipio=hc.id_municipio
                                 AND h.id_parroquia=hc.id_parroquia AND h.id_hito=hc.id_hito
     WHERE i.id_estado_ruta=$1 AND i.id_municipio_ruta=$2 AND i.id_ruta=$3
     GROUP BY i.orden_recorrido, h.nombre_hito, p.nombre_parroquia, h.estado_operativo_hito,
              h.es_libre_acceso, h.hora_apertura_hito, h.horario_cierre_hito
     ORDER BY i.orden_recorrido
  `, [Number(id_estado), Number(id_municipio), Number(id_ruta)]);

  const total = Math.max(pasos.length, 1);
  const servicios = pasos
    .filter((s) => !categoria || s.categorias.includes(categoria))
    .map((s) => ({
      ...s,
      tipo: s.categorias[0] || 'hito patrimonial',
      distancia_acum_km: Number(((s.orden_recorrido / total) * 4.5).toFixed(1)),
      eta_min: Math.round((s.orden_recorrido / total) * ruta.duracion_estimada),
      abierto_ahora: s.es_libre_acceso || s.estado_operativo_hito === 'disponible' ? 'Sí' : 'No',
    }));

  await renderReport(res, 'rv-03-servicios-ruta', { ruta, servicios });
});

/**
 * RV-04 — Valoraciones y seguridad de una ruta (Primera Entrega p.28/p.52)
 */
export const rv04 = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio, id_ruta, calificacion_min } = req.query;
  const conds = [];
  const params = [];
  if (id_estado)        { params.push(Number(id_estado));        conds.push(`ev.id_estado_ruta = $${params.length}`); }
  if (id_municipio)     { params.push(Number(id_municipio));     conds.push(`ev.id_municipio_ruta = $${params.length}`); }
  if (id_ruta)          { params.push(Number(id_ruta));          conds.push(`ev.id_ruta = $${params.length}`); }
  if (calificacion_min) { params.push(Number(calificacion_min)); conds.push(`ev.calificacion >= $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : 'WHERE ev.id_ruta IS NOT NULL';

  const { rows: resenas } = await query(`
    SELECT ev.codigo_resena,
           ev.fecha_emision,
           ev.calificacion,
           ev.seguridad_percibida,
           ev.opinion,
           ev.marca_verificada_recorr,
           v.pais_de_origen,
           (v.nombres_visitante || ' ' || v.apellidos_visitante) AS visitante,
           r.nombre_ruta
      FROM evaluacion ev
      JOIN visitante v USING (id_visitante)
      LEFT JOIN ruta r ON ev.id_estado_ruta = r.id_estado
                      AND ev.id_municipio_ruta = r.id_municipio
                      AND ev.id_ruta = r.id_ruta
     ${where}
     ORDER BY ev.fecha_emision DESC
  `, params);

  const total = resenas.length;
  const promCalif = total ? Number((resenas.reduce((s, r) => s + Number(r.calificacion), 0) / total).toFixed(1)) : 0;
  const promSeg = total ? Number((resenas.reduce((s, r) => s + Number(r.seguridad_percibida), 0) / total).toFixed(1)) : 0;

  await renderReport(res, 'rv-04-valoraciones-ruta', {
    resumen: { total_resenas: total, calificacion_promedio: promCalif, seguridad_promedio: promSeg },
    resenas,
  });
});

/**
 * RV-06 — Paradas de trasbordo y operatividad de vías
 */
export const rv06 = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio, id_ruta } = req.query;
  const conds = []; const params = [];
  if (id_estado)    { params.push(Number(id_estado));    conds.push(`te.id_estado = $${params.length}`); }
  if (id_municipio) { params.push(Number(id_municipio)); conds.push(`te.id_municipio = $${params.length}`); }
  if (id_ruta)      { params.push(Number(id_ruta));      conds.push(`te.id_ruta = $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

  const { rows } = await query(`
    SELECT te.orden_trasbordo,
           pt.codigo_oficial,
           pt.nombre_parada,
           pt.modalidad_transporte,
           pt.tarifa_basica,
           pt.hora_apertura_parada,
           pt.hora_cierre_parada,
           pt.frecuencia_paso_min,
           pt.accesibilidad_parada,
           pt.estado_parada,
           v.nombre_via,
           v.estado_transitabilidad,
           COUNT(DISTINCT inc.nro_de_reporte) FILTER (WHERE inc.estado_incidencia = 'activo')::int AS incidencias_activas
      FROM transborda_en te
      JOIN parada_trasbordo pt USING (codigo_oficial)
      LEFT JOIN se_ubica_en su USING (codigo_oficial)
      LEFT JOIN via v          USING (id_via)
      LEFT JOIN incidencia inc ON inc.id_via = v.id_via
     ${where}
     GROUP BY te.orden_trasbordo, pt.codigo_oficial, pt.nombre_parada, pt.modalidad_transporte,
              pt.tarifa_basica, pt.hora_apertura_parada, pt.hora_cierre_parada,
              pt.frecuencia_paso_min, pt.accesibilidad_parada, pt.estado_parada,
              v.nombre_via, v.estado_transitabilidad
     ORDER BY te.orden_trasbordo
  `, params);

  const paradas = rows.map((p) => ({
    ...p,
    horario: p.hora_apertura_parada && p.hora_cierre_parada ? `${p.hora_apertura_parada} – ${p.hora_cierre_parada}` : '—',
    apta_trasbordo: p.estado_parada === 'activa' && p.estado_transitabilidad !== 'cierre total' ? 'Sí' : 'No',
  }));

  await renderReport(res, 'rv-06-paradas-vias', { paradas });
});

/**
 * RV-07 — Experiencias promocionales vigentes por recorrido
 */
export const rv07 = asyncHandler(async (_req, res) => {
  const { rows } = await query(`
    SELECT ep.*,
           ca.razon_social,
           g.nro_rtn,
           COALESCE(string_agg(DISTINCT h.nombre_hito, ', '), '—') AS hitos_incluidos,
           ROUND(ep.precio * (1 - ep.porcentaje_descuento / 100.0), 2) AS precio_final,
           GREATEST((ep.fecha_vencimiento - CURRENT_DATE), 0)::int AS vence_en_dias
      FROM experiencia_promocional ep
      JOIN comercio_aliado ca USING (rif_comercio_aliado)
      LEFT JOIN guia g        USING (id_guia)
      LEFT JOIN engloba eng   USING (id_exper_promo)
      LEFT JOIN hito h        ON eng.id_estado = h.id_estado
                             AND eng.id_municipio = h.id_municipio
                             AND eng.id_parroquia = h.id_parroquia
                             AND eng.id_hito = h.id_hito
     WHERE ep.fecha_vencimiento >= CURRENT_DATE
     GROUP BY ep.id_exper_promo, ca.razon_social, g.nro_rtn
     ORDER BY ep.fecha_vencimiento ASC
  `);
  await renderReport(res, 'rv-07-experiencias', { experiencias: rows });
});

/**
 * RV-09 — El pasaporte turístico / Certificado de recorrido patrimonial culminado
 */
export const rv09 = asyncHandler(async (req, res) => {
  const { id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio } = req.query;
  const { rows: [rec] } = await query(`
    SELECT c.*, r.nombre_ruta, r.duracion_estimada, e.nombre_estado, m.nombre_municipio,
           (v.nombres_visitante || ' ' || v.apellidos_visitante) AS nombre_visitante,
           ROUND(EXTRACT(EPOCH FROM (c.fecha_hora_fin - c.fecha_hora_inicio)) / 60.0)::int AS duracion_real_min
      FROM completa c
      JOIN visitante v USING (id_visitante)
      JOIN ruta r      USING (id_estado, id_municipio, id_ruta)
      JOIN estado e    ON c.id_estado = e.id_estado
      JOIN municipio m ON c.id_estado = m.id_estado AND c.id_municipio = m.id_municipio
     WHERE c.id_visitante = $1 AND c.id_estado = $2 AND c.id_municipio = $3
       AND c.id_ruta = $4 AND c.fecha_hora_inicio = $5
       AND c.fecha_hora_fin IS NOT NULL
  `, [Number(id_visitante), Number(id_estado), Number(id_municipio), Number(id_ruta), new Date(fecha_hora_inicio)]);

  if (!rec) throw notFoundError('Recorrido no encontrado o no finalizado.');

  await renderReport(res, 'rv-09-certificado', { recorrido: rec });
});
