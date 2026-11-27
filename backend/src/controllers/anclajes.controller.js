// backend/src/controllers/anclajes.controller.js
import { query } from '../config/db.js';

export async function getPuntosAnclaje(req, res, next) {
  try {
    const { id_estado, id_municipio, id_parroquia, id_hito } = req.query;
    const conds = [];
    const params = [];
    if (id_estado)    { params.push(Number(id_estado));    conds.push(`pa.id_estado = $${params.length}`); }
    if (id_municipio) { params.push(Number(id_municipio)); conds.push(`pa.id_municipio = $${params.length}`); }
    if (id_parroquia) { params.push(Number(id_parroquia)); conds.push(`pa.id_parroquia = $${params.length}`); }
    if (id_hito)      { params.push(Number(id_hito));      conds.push(`pa.id_hito = $${params.length}`); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const { rows } = await query(`
      SELECT pa.*,
             h.nombre_hito,
             p.nombre_parroquia, m.nombre_municipio, e.nombre_estado
        FROM punto_de_anclaje pa
        JOIN hito h      USING (id_estado, id_municipio, id_parroquia, id_hito)
        JOIN parroquia p USING (id_estado, id_municipio, id_parroquia)
        JOIN municipio m USING (id_estado, id_municipio)
        JOIN estado e    USING (id_estado)
       ${where}
       ORDER BY e.nombre_estado, h.nombre_hito
    `, params);
    res.json(rows);
  } catch (err) { next(err); }
}

/**
 * RV-05 — Detección de Realidad Aumentada
 * Distancia euclidiana 3D entre la posición del visitante y cada punto de anclaje.
 * Devuelve solo los anclajes cuya distancia ≤ radio_activacion_m.
 *
 * Query params: lat, lng, alt (posición del visitante)
 */
export async function getAnclajeCercanos(req, res, next) {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const alt = parseFloat(req.query.alt ?? 0);

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ error: 'Se requieren parámetros lat y lng numéricos' });
    }

    // Aproximación de grados → metros: 1° lat ≈ 111 320 m, 1° lng ≈ 111 320 × cos(lat)
    const cosLat = Math.cos((lat * Math.PI) / 180);

    const { rows } = await query(`
      SELECT pa.*,
             h.nombre_hito,
             p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
             SQRT(
               POWER(($1::numeric - pa.latitud_punto_anclaje) * 111320, 2) +
               POWER(($2::numeric - pa.longitud_punto_anclaje) * 111320 * $4::numeric, 2) +
               POWER(($3::numeric - pa.altitud_punto_anclaje), 2)
             ) AS distancia_m
        FROM punto_de_anclaje pa
        JOIN hito h      USING (id_estado, id_municipio, id_parroquia, id_hito)
        JOIN parroquia p USING (id_estado, id_municipio, id_parroquia)
        JOIN municipio m USING (id_estado, id_municipio)
        JOIN estado e    USING (id_estado)
       WHERE SQRT(
               POWER(($1::numeric - pa.latitud_punto_anclaje) * 111320, 2) +
               POWER(($2::numeric - pa.longitud_punto_anclaje) * 111320 * $4::numeric, 2) +
               POWER(($3::numeric - pa.altitud_punto_anclaje), 2)
             ) <= pa.radio_activacion_m
       ORDER BY distancia_m
    `, [lat, lng, alt, cosLat]);

    res.json({ posicion_visitante: { lat, lng, alt }, anclajes_activos: rows });
  } catch (err) { next(err); }
}
