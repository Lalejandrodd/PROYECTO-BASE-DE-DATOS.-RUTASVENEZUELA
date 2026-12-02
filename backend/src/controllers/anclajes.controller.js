// backend/src/controllers/anclajes.controller.js
import { query } from '../config/db.js';
import { asyncHandler, ok, created, badRequest, notFoundError, conflict } from '../utils/http.js';

export const getPuntosAnclaje = asyncHandler(async (req, res) => {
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
  ok(res, rows);
});

/**
 * RV-05 — Detección de Realidad Aumentada (sin subconsulta en FROM, usando fn_distancia_3d_metros)
 * Query params: lat, lng, alt, radio (opcional, en metros)
 */
export const getAnclajeCercanos = asyncHandler(async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const alt = parseFloat(req.query.alt ?? 0);
  const radio = req.query.radio !== undefined && req.query.radio !== '' ? parseFloat(req.query.radio) : null;

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    throw badRequest('Se requieren parámetros lat y lng numéricos.');
  }
  if (radio !== null && !(radio > 0)) {
    throw badRequest('radio debe ser un número mayor que 0 (metros).');
  }

  const { rows } = await query(`
    SELECT pa.*,
           h.nombre_hito,
           p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
           fn_distancia_3d_metros($1::numeric, $2::numeric, $3::numeric, pa.latitud, pa.longitud, pa.altitud) AS distancia_m
      FROM punto_de_anclaje pa
      JOIN hito h      USING (id_estado, id_municipio, id_parroquia, id_hito)
      JOIN parroquia p USING (id_estado, id_municipio, id_parroquia)
      JOIN municipio m USING (id_estado, id_municipio)
      JOIN estado e    USING (id_estado)
     WHERE fn_distancia_3d_metros($1::numeric, $2::numeric, $3::numeric, pa.latitud, pa.longitud, pa.altitud)
           <= COALESCE($4::numeric, pa.radio_activacion)
     ORDER BY distancia_m ASC
  `, [lat, lng, alt, radio]);

  ok(res, {
    posicion_visitante: { lat, lng, alt },
    radio_busqueda_m: radio,
    anclajes_activos: rows.map((r) => ({
      ...r,
      dentro_radio_activacion: Number(r.distancia_m) <= Number(r.radio_activacion),
    })),
  });
});

export const createPuntoAnclaje = asyncHandler(async (req, res) => {
  const {
    id_recurso_tridimensional, latitud, longitud, altitud,
    azimut = 0, inclinacion = 0, rotacion = 0,
    radio_activacion = 25, escala = 1,
    id_estado, id_municipio, id_parroquia, id_hito,
  } = req.body;

  if (!id_recurso_tridimensional?.trim() || !id_estado || !id_municipio || !id_parroquia || !id_hito) {
    throw badRequest('Faltan campos obligatorios: id_recurso_tridimensional, id_estado, id_municipio, id_parroquia, id_hito.');
  }

  const { rows: dup } = await query(
    'SELECT 1 FROM punto_de_anclaje WHERE id_recurso_tridimensional = $1',
    [id_recurso_tridimensional.trim()]
  );
  if (dup.length > 0) throw conflict('Ya existe un punto de anclaje con ese identificador 3D.');

  const { rows: [row] } = await query(`
    INSERT INTO punto_de_anclaje (
      id_recurso_tridimensional, latitud, longitud, altitud,
      azimut, inclinacion, rotacion, radio_activacion, escala,
      id_estado, id_municipio, id_parroquia, id_hito
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
    RETURNING *
  `, [
    id_recurso_tridimensional.trim(),
    Number(latitud), Number(longitud), Number(altitud ?? 0),
    Number(azimut), Number(inclinacion), Number(rotacion),
    Number(radio_activacion), Number(escala),
    Number(id_estado), Number(id_municipio), Number(id_parroquia), Number(id_hito),
  ]);

  created(res, row);
});

export const updatePuntoAnclaje = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { latitud, longitud, altitud, azimut, inclinacion, rotacion, radio_activacion, escala } = req.body;

  const { rows: [row] } = await query(`
    UPDATE punto_de_anclaje
       SET latitud          = COALESCE($2, latitud),
           longitud         = COALESCE($3, longitud),
           altitud          = COALESCE($4, altitud),
           azimut           = COALESCE($5, azimut),
           inclinacion      = COALESCE($6, inclinacion),
           rotacion         = COALESCE($7, rotacion),
           radio_activacion = COALESCE($8, radio_activacion),
           escala           = COALESCE($9, escala)
     WHERE id_recurso_tridimensional = $1
     RETURNING *
  `, [
    id,
    latitud !== undefined ? Number(latitud) : null,
    longitud !== undefined ? Number(longitud) : null,
    altitud !== undefined ? Number(altitud) : null,
    azimut !== undefined ? Number(azimut) : null,
    inclinacion !== undefined ? Number(inclinacion) : null,
    rotacion !== undefined ? Number(rotacion) : null,
    radio_activacion !== undefined ? Number(radio_activacion) : null,
    escala !== undefined ? Number(escala) : null,
  ]);

  if (!row) throw notFoundError('Punto de anclaje no encontrado.');
  ok(res, row);
});

export const deletePuntoAnclaje = asyncHandler(async (req, res) => {
  const { rowCount } = await query(
    'DELETE FROM punto_de_anclaje WHERE id_recurso_tridimensional = $1',
    [req.params.id]
  );
  if (rowCount === 0) throw notFoundError('Punto de anclaje no encontrado.');
  ok(res, { eliminado: true, id_recurso_tridimensional: req.params.id });
});
