// backend/src/controllers/hitos.controller.js
import { query, withTransaction } from '../config/db.js';
import { asyncHandler, ok, created, notFoundError, idCompuesto, badRequest } from '../utils/http.js';
import { enriquecerHitos, enriquecerHito } from '../utils/imagenes.js';

export const getHitos = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio, id_parroquia, estado_operativo, categoria } = req.query;
  const conds = [];
  const params = [];
  if (id_estado)        { params.push(Number(id_estado));    conds.push(`h.id_estado = $${params.length}`); }
  if (id_municipio)     { params.push(Number(id_municipio)); conds.push(`h.id_municipio = $${params.length}`); }
  if (id_parroquia)     { params.push(Number(id_parroquia)); conds.push(`h.id_parroquia = $${params.length}`); }
  if (estado_operativo) { params.push(estado_operativo);     conds.push(`h.estado_operativo_hito = $${params.length}`); }
  if (categoria)        { params.push(categoria);            conds.push(`hc.categoria_hito = $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

  const { rows } = await query(`
    SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
           h.nombre_hito, h.latitud_hito, h.longitud_hito, h.elevacion_hito,
           h.estado_operativo_hito, h.es_libre_acceso,
           h.hora_apertura_hito, h.horario_cierre_hito,
           p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
           COALESCE(
             json_agg(DISTINCT hc.categoria_hito)
               FILTER (WHERE hc.categoria_hito IS NOT NULL),
             '[]'
           ) AS categorias,
           COUNT(DISTINCT pa.id_recurso_tridimensional)::int AS anclajes_count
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
  ok(res, enriquecerHitos(rows));
});

export const getHitoById = asyncHandler(async (req, res) => {
  const [ie, im, ip, ih] = idCompuesto(req.params.id, 4, 'id de hito');

  const { rows } = await query(`
    SELECT h.*, p.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
           COALESCE(
             json_agg(DISTINCT hc.categoria_hito)
               FILTER (WHERE hc.categoria_hito IS NOT NULL),
             '[]'
           ) AS categorias,
           COALESCE(
             json_agg(DISTINCT jsonb_build_object(
               'id_recurso_tridimensional', pa.id_recurso_tridimensional,
               'latitud', pa.latitud,
               'longitud', pa.longitud,
               'altitud', pa.altitud,
               'azimut', pa.azimut,
               'inclinacion', pa.inclinacion,
               'rotacion', pa.rotacion,
               'radio_activacion', pa.radio_activacion,
               'escala', pa.escala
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

  if (rows.length === 0) throw notFoundError('Hito no encontrado');
  ok(res, enriquecerHito(rows[0]));
});

export const createHito = asyncHandler(async (req, res) => {
  const {
    id_estado, id_municipio, id_parroquia,
    nombre_hito, latitud_hito, longitud_hito, elevacion_hito,
    estado_operativo_hito, es_libre_acceso,
    hora_apertura_hito, horario_cierre_hito,
    categorias,
  } = req.body;

  if (!id_estado || !id_municipio || !id_parroquia || !nombre_hito) {
    throw badRequest('Faltan campos obligatorios: id_estado, id_municipio, id_parroquia, nombre_hito.');
  }

  const result = await withTransaction(async (client) => {
    const { rows: [hitoRow] } = await client.query(`
      INSERT INTO hito (id_estado, id_municipio, id_parroquia,
                        nombre_hito, latitud_hito, longitud_hito, elevacion_hito,
                        estado_operativo_hito, es_libre_acceso,
                        hora_apertura_hito, horario_cierre_hito)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *
    `, [
      Number(id_estado), Number(id_municipio), Number(id_parroquia),
      nombre_hito, Number(latitud_hito), Number(longitud_hito), Number(elevacion_hito ?? 0),
      estado_operativo_hito ?? 'disponible', es_libre_acceso ?? true,
      es_libre_acceso === false ? hora_apertura_hito : null,
      es_libre_acceso === false ? horario_cierre_hito : null,
    ]);

    if (Array.isArray(categorias)) {
      for (const cat of categorias) {
        await client.query(`
          INSERT INTO hito_categoria (id_estado, id_municipio, id_parroquia, id_hito, categoria_hito)
          VALUES ($1,$2,$3,$4,$5)
        `, [hitoRow.id_estado, hitoRow.id_municipio, hitoRow.id_parroquia, hitoRow.id_hito, cat]);
      }
    }

    return hitoRow;
  });

  created(res, result);
});
