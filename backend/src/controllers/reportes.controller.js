// backend/src/controllers/reportes.controller.js
import { query } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * Helper: si jsreport está disponible, renderiza el template; si no, devuelve JSON.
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
    // Fallback: devolver datos JSON para que el front los use directamente
    res.json({ template: templateName, data, nota: 'jsreport no disponible; datos en crudo.' });
  }
}

/**
 * RV-01 — Ficha integral del hito y cobertura en rutas
 * GET /api/reportes/rv01?id_estado=1&id_municipio=1&id_parroquia=1&id_hito=1
 */
export async function rv01(req, res, next) {
  try {
    const { id_estado, id_municipio, id_parroquia, id_hito } = req.query;
    const { rows } = await query(`
      SELECT h.*, p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
             COALESCE(json_agg(DISTINCT hc.nombre_categoria_hito) FILTER (WHERE hc.nombre_categoria_hito IS NOT NULL), '[]') AS categorias,
             COALESCE(json_agg(DISTINCT jsonb_build_object(
               'id_recurso_tridimensional', pa.id_recurso_tridimensional,
               'radio_activacion', pa.radio_activacion_m
             )) FILTER (WHERE pa.id_recurso_tridimensional IS NOT NULL), '[]') AS anclajes
        FROM hito h
        JOIN parroquia p USING (id_estado, id_municipio, id_parroquia)
        JOIN municipio m USING (id_estado, id_municipio)
        JOIN estado e    USING (id_estado)
        LEFT JOIN hito_categoria hc USING (id_estado, id_municipio, id_parroquia, id_hito)
        LEFT JOIN punto_de_anclaje pa USING (id_estado, id_municipio, id_parroquia, id_hito)
       WHERE h.id_estado=$1 AND h.id_municipio=$2 AND h.id_parroquia=$3 AND h.id_hito=$4
       GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
                p.nombre_parroquia, m.nombre_municipio, e.nombre_estado
    `, [id_estado, id_municipio, id_parroquia, id_hito]);

    // Rutas que incluyen este hito
    const { rows: rutas } = await query(`
      SELECT r.nombre_ruta, r.nivel_dificultad, r.duracion_estimada, i.orden_recorrido
        FROM incluye i
        JOIN ruta r USING (id_estado, id_municipio, id_ruta)
       WHERE i.id_estado_hito=$1 AND i.id_municipio_hito=$2 AND i.id_parroquia_hito=$3 AND i.id_hito=$4
       ORDER BY r.nombre_ruta
    `, [id_estado, id_municipio, id_parroquia, id_hito]);

    await renderReport(res, 'rv-01-ficha-hito', { hito: rows[0], rutas });
  } catch (err) { next(err); }
}

/**
 * RV-02 — Rutas por categoría y territorio
 * GET /api/reportes/rv02?id_estado=1&categoria=monumento+histórico
 */
export async function rv02(req, res, next) {
  try {
    const { id_estado, id_municipio, categoria } = req.query;
    const conds = []; const params = [];
    if (id_estado)    { params.push(Number(id_estado));    conds.push(`r.id_estado = $${params.length}`); }
    if (id_municipio) { params.push(Number(id_municipio)); conds.push(`r.id_municipio = $${params.length}`); }
    if (categoria)    { params.push(categoria);            conds.push(`hc.nombre_categoria_hito = $${params.length}`); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const { rows } = await query(`
      SELECT DISTINCT r.id_estado, r.id_municipio, r.id_ruta,
             r.nombre_ruta, r.duracion_estimada, r.nivel_dificultad,
             e.nombre_estado, m.nombre_municipio,
             COUNT(DISTINCT i.id_hito) AS total_hitos
        FROM ruta r
        JOIN estado e    USING (id_estado)
        JOIN municipio m USING (id_estado, id_municipio)
        LEFT JOIN incluye i USING (id_estado, id_municipio, id_ruta)
        LEFT JOIN hito h ON i.id_estado_hito=h.id_estado AND i.id_municipio_hito=h.id_municipio
                        AND i.id_parroquia_hito=h.id_parroquia AND i.id_hito=h.id_hito
        LEFT JOIN hito_categoria hc ON h.id_estado=hc.id_estado AND h.id_municipio=hc.id_municipio
                                   AND h.id_parroquia=hc.id_parroquia AND h.id_hito=hc.id_hito
       ${where}
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta, e.nombre_estado, m.nombre_municipio
       ORDER BY r.nombre_ruta
    `, params);

    await renderReport(res, 'rv-02-rutas-categoria', { filtros: req.query, rutas: rows });
  } catch (err) { next(err); }
}

/**
 * RV-03 — Hoja de ruta fija y secuencia de hitos
 */
export async function rv03(req, res, next) {
  try {
    const { id_estado, id_municipio, id_ruta } = req.query;
    const { rows } = await query(`
      SELECT r.*, e.nombre_estado, m.nombre_municipio,
             COALESCE(json_agg(json_build_object(
               'orden', i.orden_recorrido,
               'nombre_hito', h.nombre_hito,
               'parroquia', p.nombre_parroquia,
               'acceso', CASE WHEN h.es_libre_acceso THEN 'Libre acceso'
                              ELSE h.hora_apertura_hito || ' – ' || h.horario_cierre_hito END
             ) ORDER BY i.orden_recorrido) FILTER (WHERE i.orden_recorrido IS NOT NULL), '[]') AS itinerario
        FROM ruta r
        JOIN estado e    USING (id_estado)
        JOIN municipio m USING (id_estado, id_municipio)
        LEFT JOIN incluye i USING (id_estado, id_municipio, id_ruta)
        LEFT JOIN hito h ON i.id_estado_hito=h.id_estado AND i.id_municipio_hito=h.id_municipio
                        AND i.id_parroquia_hito=h.id_parroquia AND i.id_hito=h.id_hito
        LEFT JOIN parroquia p ON h.id_estado=p.id_estado AND h.id_municipio=p.id_municipio
                              AND h.id_parroquia=p.id_parroquia
       WHERE r.id_estado=$1 AND r.id_municipio=$2 AND r.id_ruta=$3
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta, e.nombre_estado, m.nombre_municipio
    `, [id_estado, id_municipio, id_ruta]);

    await renderReport(res, 'rv-03-hoja-ruta', { ruta: rows[0] });
  } catch (err) { next(err); }
}

/** RV-04 — Itinerario personalizado de ruta dinámica */
export async function rv04(req, res, next) {
  try {
    const { id_estado, id_municipio, id_ruta } = req.query;
    const { rows: [ruta] } = await query(`
      SELECT r.*, e.nombre_estado, m.nombre_municipio,
             COALESCE(array_agg(DISTINCT rdp.preferencia_de_transporte) FILTER (WHERE rdp.preferencia_de_transporte IS NOT NULL), '{}') AS preferencias
        FROM ruta r
        JOIN estado e    USING (id_estado)
        JOIN municipio m USING (id_estado, id_municipio)
        LEFT JOIN ruta_dinamica_preferencias rdp USING (id_estado, id_municipio, id_ruta)
       WHERE r.id_estado=$1 AND r.id_municipio=$2 AND r.id_ruta=$3
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta, e.nombre_estado, m.nombre_municipio
    `, [id_estado, id_municipio, id_ruta]);

    await renderReport(res, 'rv-04-itinerario-dinamico', { ruta });
  } catch (err) { next(err); }
}

/** RV-05 — Recursos de realidad aumentada cercanos (delegado al controller de anclajes) */
// Se sirve desde GET /api/puntos-anclaje/cercanos

/** RV-06 — Paradas de trasbordo y operatividad de vías */
export async function rv06(req, res, next) {
  try {
    const { id_estado, id_municipio, id_ruta } = req.query;
    const { rows } = await query(`
      SELECT r.nombre_ruta, e.nombre_estado, m.nombre_municipio
        FROM ruta r
        JOIN estado e    USING (id_estado)
        JOIN municipio m USING (id_estado, id_municipio)
       WHERE r.id_estado=$1 AND r.id_municipio=$2 AND r.id_ruta=$3
    `, [id_estado, id_municipio, id_ruta]);
    // Las paradas y vías pertenecen al módulo de Lilian; se consultan por separado
    await renderReport(res, 'rv-06-paradas-vias', { ruta: rows[0], nota: 'Datos de paradas y vías desde el módulo de transporte.' });
  } catch (err) { next(err); }
}

/** RV-07 — Experiencias promocionales vigentes */
export async function rv07(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT * FROM experiencia_promocional
       WHERE fecha_vencimiento >= CURRENT_DATE
       ORDER BY fecha_activacion
    `);
    await renderReport(res, 'rv-07-experiencias', { experiencias: rows });
  } catch (err) { next(err); }
}

/** RV-08 — Recomendación inteligente (delegado al controller de recomendador) */
// Se sirve desde GET /api/recomendador

/** RV-09 — Certificado de recorrido patrimonial culminado */
export async function rv09(req, res, next) {
  try {
    const { id_recorrido } = req.query;
    const { rows: [rec] } = await query(`
      SELECT enc.*, r.nombre_ruta, e.nombre_estado, m.nombre_municipio,
             COALESCE(json_agg(json_build_object(
               'orden', c.orden_recorrido,
               'nombre_hito', h.nombre_hito,
               'fecha_hora_visita', c.fecha_hora_visita
             ) ORDER BY c.orden_recorrido) FILTER (WHERE c.orden_recorrido IS NOT NULL), '[]') AS hitos_visitados
        FROM encabeza enc
        JOIN ruta r      USING (id_estado, id_municipio, id_ruta)
        JOIN estado e    ON enc.id_estado = e.id_estado
        JOIN municipio m ON enc.id_estado = m.id_estado AND enc.id_municipio = m.id_municipio
        LEFT JOIN completa c ON enc.id_recorrido = c.id_recorrido
        LEFT JOIN hito h ON c.id_estado_hito=h.id_estado AND c.id_municipio_hito=h.id_municipio
                        AND c.id_parroquia_hito=h.id_parroquia AND c.id_hito=h.id_hito
       WHERE enc.id_recorrido = $1 AND enc.finaliza_a_las IS NOT NULL
       GROUP BY enc.id_recorrido, r.nombre_ruta, e.nombre_estado, m.nombre_municipio
    `, [id_recorrido]);

    if (!rec) return res.status(404).json({ error: 'Recorrido no encontrado o no finalizado.' });

    await renderReport(res, 'rv-09-certificado', { recorrido: rec });
  } catch (err) { next(err); }
}
