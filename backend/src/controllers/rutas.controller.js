// backend/src/controllers/rutas.controller.js
import { query, withTransaction } from '../config/db.js';

export async function getRutas(req, res, next) {
  try {
    const { id_estado, id_municipio, tipo, nivel_dificultad } = req.query;
    const conds = [];
    const params = [];
    if (id_estado)        { params.push(Number(id_estado));  conds.push(`r.id_estado = $${params.length}`); }
    if (id_municipio)     { params.push(Number(id_municipio)); conds.push(`r.id_municipio = $${params.length}`); }
    if (nivel_dificultad) { params.push(nivel_dificultad); conds.push(`r.nivel_dificultad = $${params.length}`); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const { rows } = await query(`
      SELECT r.id_estado, r.id_municipio, r.id_ruta,
             r.nombre_ruta, r.duracion_estimada, r.nivel_dificultad,
             r.mejor_horario_inicio,
             e.nombre_estado, m.nombre_municipio,
             CASE WHEN rf.id_ruta IS NOT NULL THEN 'Fija' ELSE 'Dinámica' END AS tipo,
             rf.guia_curador,
             COALESCE(
               json_agg(
                 json_build_object(
                   'orden_recorrido', i.orden_recorrido,
                   'id_hito', i.id_hito,
                   'nombre_hito', h.nombre_hito
                 ) ORDER BY i.orden_recorrido
               ) FILTER (WHERE i.orden_recorrido IS NOT NULL),
               '[]'
             ) AS hitos
        FROM ruta r
        JOIN estado e    USING (id_estado)
        JOIN municipio m USING (id_estado, id_municipio)
        LEFT JOIN ruta_fija rf     USING (id_estado, id_municipio, id_ruta)
        LEFT JOIN ruta_dinamica rd USING (id_estado, id_municipio, id_ruta)
        LEFT JOIN incluye i        USING (id_estado, id_municipio, id_ruta)
        LEFT JOIN hito h           ON  i.id_estado_hito = h.id_estado
                                   AND i.id_municipio_hito = h.id_municipio
                                   AND i.id_parroquia_hito = h.id_parroquia
                                   AND i.id_hito = h.id_hito
       ${where}
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta,
                e.nombre_estado, m.nombre_municipio, rf.id_ruta, rf.guia_curador
       ORDER BY e.nombre_estado, r.nombre_ruta
    `, params);

    // Filtro de tipo post-agrupación (es campo calculado)
    const resultado = tipo
      ? rows.filter((r) => r.tipo.toLowerCase() === tipo.toLowerCase())
      : rows;

    res.json(resultado);
  } catch (err) { next(err); }
}

export async function createRuta(req, res, next) {
  try {
    const {
      tipo, id_estado, id_municipio,
      nombre_ruta, duracion_estimada, nivel_dificultad,
      mejor_horario_inicio,
      guia_curador,                     // solo fija
      preferencias_de_transporte,       // solo dinámica
      hitos,                            // [{ orden_recorrido, id_estado, id_municipio, id_parroquia, id_hito }]
    } = req.body;

    // Validaciones previas
    const errores = [];
    if (!nombre_ruta?.trim()) errores.push('Se requiere nombre_ruta.');
    if (!id_estado || !id_municipio) errores.push('Se requiere id_estado e id_municipio de origen.');
    if (!(Number(duracion_estimada) > 0)) errores.push('duracion_estimada debe ser > 0 (RD4).');
    if (!Array.isArray(hitos) || hitos.length === 0) errores.push('Se requiere al menos un hito.');

    // RR3 — municipio del hito 1 == municipio de origen
    if (hitos?.length > 0) {
      const h1 = hitos.find((h) => h.orden_recorrido === 1) || hitos[0];
      if (h1.id_estado !== id_estado || h1.id_municipio !== id_municipio) {
        errores.push('El hito de orden 1 debe pertenecer al municipio de origen (RR3).');
      }
    }
    if (errores.length > 0) return res.status(400).json({ errores });

    const result = await withTransaction(async (client) => {
      // RU9 — nombre único por municipio
      const { rows: dup } = await client.query(`
        SELECT 1 FROM ruta
         WHERE id_estado = $1 AND id_municipio = $2
           AND LOWER(nombre_ruta) = LOWER($3)
      `, [id_estado, id_municipio, nombre_ruta.trim()]);
      if (dup.length > 0) throw Object.assign(new Error('Ya existe una ruta con ese nombre en el municipio (RU9).'), { status: 409 });

      // Obtener próximo id_ruta
      const { rows: [{ next_id }] } = await client.query(`
        SELECT COALESCE(MAX(id_ruta), 0) + 1 AS next_id
          FROM ruta WHERE id_estado = $1 AND id_municipio = $2
      `, [id_estado, id_municipio]);

      await client.query(`
        INSERT INTO ruta (id_estado, id_municipio, id_ruta,
                          nombre_ruta, duracion_estimada, nivel_dificultad,
                          mejor_horario_inicio)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
      `, [id_estado, id_municipio, next_id,
          nombre_ruta.trim(), duracion_estimada, nivel_dificultad,
          mejor_horario_inicio]);

      // Sub-tipo
      if (tipo === 'fija') {
        await client.query(`
          INSERT INTO ruta_fija (id_estado, id_municipio, id_ruta, guia_curador)
          VALUES ($1,$2,$3,$4)
        `, [id_estado, id_municipio, next_id, guia_curador]);
      } else {
        await client.query(`
          INSERT INTO ruta_dinamica (id_estado, id_municipio, id_ruta)
          VALUES ($1,$2,$3)
        `, [id_estado, id_municipio, next_id]);

        if (Array.isArray(preferencias_de_transporte)) {
          for (const pref of preferencias_de_transporte) {
            await client.query(`
              INSERT INTO ruta_dinamica_preferencias (id_estado, id_municipio, id_ruta, preferencia_de_transporte)
              VALUES ($1,$2,$3,$4)
            `, [id_estado, id_municipio, next_id, pref]);
          }
        }
      }

      // Secuencia de hitos (RR2: órdenes consecutivos 1..k)
      const sorted = [...hitos].sort((a, b) => a.orden_recorrido - b.orden_recorrido);
      for (let idx = 0; idx < sorted.length; idx++) {
        const h = sorted[idx];
        if (h.orden_recorrido !== idx + 1) {
          throw Object.assign(
            new Error(`La secuencia de hitos debe ser consecutiva 1..k sin huecos (RR2). Se esperaba orden ${idx + 1} pero se recibió ${h.orden_recorrido}.`),
            { status: 400 }
          );
        }
        await client.query(`
          INSERT INTO incluye (id_estado, id_municipio, id_ruta, orden_recorrido,
                               id_estado_hito, id_municipio_hito, id_parroquia_hito, id_hito)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        `, [id_estado, id_municipio, next_id, h.orden_recorrido,
            h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito]);
      }

      return { id_ruta: next_id };
    });

    res.status(201).json({ ...result, message: 'Ruta creada' });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
}
