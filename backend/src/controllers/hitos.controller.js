// backend/src/controllers/hitos.controller.js
import { query, withTransaction } from '../config/db.js';

export async function getHitos(req, res, next) {
  try {
    const { id_estado, id_municipio, id_parroquia, estado_operativo, categoria } = req.query;
    const conds = [];
    const params = [];
    if (id_estado)        { params.push(Number(id_estado));  conds.push(`h.id_estado = $${params.length}`); }
    if (id_municipio)     { params.push(Number(id_municipio)); conds.push(`h.id_municipio = $${params.length}`); }
    if (id_parroquia)     { params.push(Number(id_parroquia)); conds.push(`h.id_parroquia = $${params.length}`); }
    if (estado_operativo) { params.push(estado_operativo); conds.push(`h.estado_operativo_hito = $${params.length}`); }
    if (categoria)        { params.push(categoria); conds.push(`hc.nombre_categoria_hito = $${params.length}`); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const { rows } = await query(`
      SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
             h.nombre_hito, h.latitud_hito, h.longitud_hito, h.elevacion_hito,
             h.estado_operativo_hito, h.es_libre_acceso,
             h.hora_apertura_hito, h.horario_cierre_hito,
             p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
             COALESCE(
               json_agg(DISTINCT hc.nombre_categoria_hito)
                 FILTER (WHERE hc.nombre_categoria_hito IS NOT NULL),
               '[]'
             ) AS categorias,
             COUNT(DISTINCT pa.id_recurso_tridimensional) AS anclajes_count
        FROM hito h
        JOIN parroquia p USING (id_estado, id_municipio, id_parroquia)
        JOIN municipio m USING (id_estado, id_municipio)
        JOIN estado e    USING (id_estado)
        LEFT JOIN hito_categoria hc USING (id_estado, id_municipio, id_parroquia, id_hito)
        LEFT JOIN punto_de_anclaje pa USING (id_estado, id_municipio, id_parroquia, id_hito)
       ${where}
       GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
                p.nombre_parroquia, m.nombre_municipio, e.nombre_estado
       ORDER BY e.nombre_estado, m.nombre_municipio, h.nombre_hito
    `, params);
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getHitoById(req, res, next) {
  try {
    const { id } = req.params;
    // id compuesto: id_estado-id_municipio-id_parroquia-id_hito
    const [ie, im, ip, ih] = id.split('-').map(Number);
    if ([ie, im, ip, ih].some(isNaN)) return res.status(400).json({ error: 'ID inválido. Formato: estado-municipio-parroquia-hito' });

    const { rows } = await query(`
      SELECT h.*, p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
             COALESCE(
               json_agg(DISTINCT jsonb_build_object(
                 'nombre_categoria_hito', hc.nombre_categoria_hito
               )) FILTER (WHERE hc.nombre_categoria_hito IS NOT NULL),
               '[]'
             ) AS categorias,
             COALESCE(
               json_agg(DISTINCT jsonb_build_object(
                 'id_recurso_tridimensional', pa.id_recurso_tridimensional,
                 'latitud', pa.latitud_punto_anclaje,
                 'longitud', pa.longitud_punto_anclaje,
                 'altitud', pa.altitud_punto_anclaje,
                 'azimut', pa.azimut_punto_anclaje,
                 'inclinacion', pa.inclinacion_punto_anclaje,
                 'rotacion', pa.rotacion_punto_anclaje,
                 'radio_activacion', pa.radio_activacion_m,
                 'escala', pa.escala_modelo
               )) FILTER (WHERE pa.id_recurso_tridimensional IS NOT NULL),
               '[]'
             ) AS anclajes
        FROM hito h
        JOIN parroquia p USING (id_estado, id_municipio, id_parroquia)
        JOIN municipio m USING (id_estado, id_municipio)
        JOIN estado e    USING (id_estado)
        LEFT JOIN hito_categoria hc USING (id_estado, id_municipio, id_parroquia, id_hito)
        LEFT JOIN punto_de_anclaje pa USING (id_estado, id_municipio, id_parroquia, id_hito)
       WHERE h.id_estado = $1 AND h.id_municipio = $2 AND h.id_parroquia = $3 AND h.id_hito = $4
       GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
                p.nombre_parroquia, m.nombre_municipio, e.nombre_estado
    `, [ie, im, ip, ih]);

    if (rows.length === 0) return res.status(404).json({ error: 'Hito no encontrado' });
    res.json(rows[0]);
  } catch (err) { next(err); }
}

export async function createHito(req, res, next) {
  try {
    const {
      id_estado, id_municipio, id_parroquia,
      nombre_hito, latitud_hito, longitud_hito, elevacion_hito,
      estado_operativo_hito, es_libre_acceso,
      hora_apertura_hito, horario_cierre_hito,
      categorias,
    } = req.body;

    const result = await withTransaction(async (client) => {
      // Obtener próximo id_hito para esa parroquia
      const { rows: [{ next_id }] } = await client.query(`
        SELECT COALESCE(MAX(id_hito), 0) + 1 AS next_id
          FROM hito
         WHERE id_estado = $1 AND id_municipio = $2 AND id_parroquia = $3
      `, [id_estado, id_municipio, id_parroquia]);

      await client.query(`
        INSERT INTO hito (id_estado, id_municipio, id_parroquia, id_hito,
                          nombre_hito, latitud_hito, longitud_hito, elevacion_hito,
                          estado_operativo_hito, es_libre_acceso,
                          hora_apertura_hito, horario_cierre_hito)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      `, [id_estado, id_municipio, id_parroquia, next_id,
          nombre_hito, latitud_hito, longitud_hito, elevacion_hito,
          estado_operativo_hito ?? 'disponible', es_libre_acceso ?? true,
          hora_apertura_hito, horario_cierre_hito]);

      // Categorías
      if (Array.isArray(categorias)) {
        for (const cat of categorias) {
          await client.query(`
            INSERT INTO hito_categoria (id_estado, id_municipio, id_parroquia, id_hito, nombre_categoria_hito)
            VALUES ($1,$2,$3,$4,$5)
          `, [id_estado, id_municipio, id_parroquia, next_id, cat]);
        }
      }

      return { id_hito: next_id };
    });

    res.status(201).json({ ...result, message: 'Hito creado' });
  } catch (err) { next(err); }
}
