// backend/src/controllers/rutas.controller.js
import { query, withTransaction } from '../config/db.js';
import { asyncHandler, ok, created, badRequest, conflict, notFoundError, idCompuesto } from '../utils/http.js';
import { enriquecerRutas, asegurarImagenesHitos } from '../utils/imagenes.js';

export const getRutas = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio, tipo, nivel_dificultad } = req.query;
  const conds = [];
  const params = [];
  if (id_estado)        { params.push(Number(id_estado));    conds.push(`r.id_estado = $${params.length}`); }
  if (id_municipio)     { params.push(Number(id_municipio)); conds.push(`r.id_municipio = $${params.length}`); }
  // Uso del índice secundario idx_ruta_dificultad para agilizar el filtrado por nivel de dificultad de la ruta
  if (nivel_dificultad) { params.push(nivel_dificultad);     conds.push(`r.nivel_dificultad = $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

  const { rows } = await query(`
    SELECT r.id_estado, r.id_municipio, r.id_ruta,
           r.nombre_ruta, r.duracion_estimada, r.nivel_dificultad,
           r.mejor_horario_inicio,
           e.nombre_estado, m.nombre_municipio,
           CASE WHEN rf.id_ruta IS NOT NULL THEN 'Fija' ELSE 'Dinámica' END AS tipo,
           rf.guia_curador,
           COALESCE(fp.calificacion_promedio, 0) AS calificacion,
           COALESCE(fp.seguridad_promedio, 0)    AS seguridad,
           COALESCE(fp.total_resenas, 0)         AS resenas_count,
           COALESCE(
             array_agg(DISTINCT rdp.preferencias_de_transporte)
               FILTER (WHERE rdp.preferencias_de_transporte IS NOT NULL),
             '{}'
           ) AS preferencias,
           COALESCE(
             array_agg(DISTINCT v.nombre_via)
               FILTER (WHERE v.nombre_via IS NOT NULL),
             '{}'
           ) AS vias,
           COALESCE(
             array_agg(DISTINCT pt.nombre_parada)
               FILTER (WHERE pt.nombre_parada IS NOT NULL),
             '{}'
           ) AS paradas,
           COALESCE(
             jsonb_agg(
               DISTINCT jsonb_build_object(
                 'orden_recorrido', i.orden_recorrido,
                 'id_estado', i.id_estado_hito,
                 'id_municipio', i.id_municipio_hito,
                 'id_parroquia', i.id_parroquia,
                 'id_hito', i.id_hito,
                 'nombre_hito', h.nombre_hito,
                 'nombre_parroquia', p_h.nombre_parroquia,
                 'es_libre_acceso', h.es_libre_acceso,
                 'hora_apertura_hito', h.hora_apertura_hito,
                 'horario_cierre_hito', h.horario_cierre_hito
               )
             ) FILTER (WHERE i.orden_recorrido IS NOT NULL),
             '[]'
           ) AS hitos
      FROM ruta r
      JOIN estado e    USING (id_estado)
      JOIN municipio m USING (id_estado, id_municipio)
      LEFT JOIN ruta_fija rf     USING (id_estado, id_municipio, id_ruta)
      LEFT JOIN ruta_dinamica rd USING (id_estado, id_municipio, id_ruta)
      LEFT JOIN ruta_dinamica_preferencias rdp USING (id_estado, id_municipio, id_ruta)
      LEFT JOIN incluye i        ON  i.id_estado_ruta = r.id_estado
                                 AND i.id_municipio_ruta = r.id_municipio
                                 AND i.id_ruta = r.id_ruta
      LEFT JOIN hito h           ON  i.id_estado_hito = h.id_estado
                                 AND i.id_municipio_hito = h.id_municipio
                                 AND i.id_parroquia = h.id_parroquia
                                 AND i.id_hito = h.id_hito
      LEFT JOIN parroquia p_h    ON  h.id_estado = p_h.id_estado
                                 AND h.id_municipio = p_h.id_municipio
                                 AND h.id_parroquia = p_h.id_parroquia
      LEFT JOIN comprende comp   ON  comp.id_estado = r.id_estado
                                 AND comp.id_municipio = r.id_municipio
                                 AND comp.id_ruta = r.id_ruta
      LEFT JOIN via v            ON  comp.id_via = v.id_via
      LEFT JOIN transborda_en te ON  te.id_estado = r.id_estado
                                 AND te.id_municipio = r.id_municipio
                                 AND te.id_ruta = r.id_ruta
      LEFT JOIN parada_trasbordo pt ON te.codigo_oficial = pt.codigo_oficial
      LEFT JOIN LATERAL fn_promedio_ruta(r.id_estado, r.id_municipio, r.id_ruta) fp ON TRUE
     ${where}
     GROUP BY r.id_estado, r.id_municipio, r.id_ruta,
              e.nombre_estado, m.nombre_municipio, rf.id_ruta, rf.guia_curador,
              fp.calificacion_promedio, fp.seguridad_promedio, fp.total_resenas
     ORDER BY e.nombre_estado, r.nombre_ruta
  `, params);

  const ordenadas = rows.map((r) => ({
    ...r,
    hitos: Array.isArray(r.hitos)
      ? [...r.hitos].sort((a, b) => a.orden_recorrido - b.orden_recorrido)
      : [],
  }));

  const resultado = tipo
    ? ordenadas.filter((r) => r.tipo.toLowerCase() === tipo.toLowerCase())
    : ordenadas;

  await asegurarImagenesHitos(
    resultado
      .map((r) => ({ nombre_hito: r.hitos?.[0]?.nombre_hito, nombre_estado: r.nombre_estado }))
      .filter((h) => h.nombre_hito)
  );
  ok(res, enriquecerRutas(resultado));
});

export const createRuta = asyncHandler(async (req, res) => {
  const {
    tipo = 'dinamica',
    id_estado,
    id_municipio,
    id_visitante,
    nombre_ruta,
    duracion_estimada,
    nivel_dificultad,
    mejor_horario_inicio,
    guia_curador,
    preferencias_de_transporte,
    hitos,
  } = req.body;

  const errores = [];
  if (!nombre_ruta?.trim()) errores.push('Se requiere nombre_ruta.');
  if (!id_estado || !id_municipio) errores.push('Se requiere id_estado e id_municipio de origen.');
  if (!(Number(duracion_estimada) > 0)) errores.push('duracion_estimada debe ser > 0 (RD4).');
  if (!Array.isArray(hitos) || hitos.length === 0) errores.push('Se requiere al menos un hito.');

  // RR3: municipio del hito 1 == municipio de origen
  if (hitos?.length > 0) {
    const h1 = hitos.find((h) => Number(h.orden_recorrido) === 1) || hitos[0];
    if (Number(h1.id_estado) !== Number(id_estado) || Number(h1.id_municipio) !== Number(id_municipio)) {
      errores.push('El hito de orden 1 debe pertenecer al municipio de origen (RR3).');
    }
  }
  if (errores.length > 0) throw badRequest('Validación de ruta fallida.', errores);

  const result = await withTransaction(async (client) => {
    const ie = Number(id_estado);
    const im = Number(id_municipio);

    // RU9: nombre único por municipio de origen
    const { rows: dup } = await client.query(`
      SELECT 1 FROM ruta
       WHERE id_estado = $1 AND id_municipio = $2
         AND LOWER(nombre_ruta) = LOWER($3)
    `, [ie, im, nombre_ruta.trim()]);
    if (dup.length > 0) {
      throw conflict('Ya existe una ruta con ese nombre en el municipio (RU9).');
    }

    const { rows: [rutaRow] } = await client.query(`
      INSERT INTO ruta (id_estado, id_municipio,
                        nombre_ruta, duracion_estimada, nivel_dificultad,
                        mejor_horario_inicio)
      VALUES ($1,$2,$3,$4,$5,$6)
      RETURNING *
    `, [ie, im, nombre_ruta.trim(), Number(duracion_estimada), nivel_dificultad, mejor_horario_inicio]);

    const ir = rutaRow.id_ruta;

    if (String(tipo).toLowerCase() === 'fija') {
      await client.query(`
        INSERT INTO ruta_fija (id_estado, id_municipio, id_ruta, guia_curador)
        VALUES ($1,$2,$3,$4)
      `, [ie, im, ir, guia_curador || 'Equipo Curatorial RutasVenezuela']);
    } else {
      await client.query(`
        INSERT INTO ruta_dinamica (id_estado, id_municipio, id_ruta, id_visitante)
        VALUES ($1,$2,$3,$4)
      `, [ie, im, ir, Number(id_visitante) || 1]);

      if (Array.isArray(preferencias_de_transporte)) {
        for (const pref of preferencias_de_transporte) {
          await client.query(`
            INSERT INTO ruta_dinamica_preferencias (id_estado, id_municipio, id_ruta, preferencias_de_transporte)
            VALUES ($1,$2,$3,$4)
          `, [ie, im, ir, pref]);
        }
      }
    }

    // Secuencia de hitos (RR2: órdenes consecutivos 1..k)
    const sorted = [...hitos].sort((a, b) => Number(a.orden_recorrido) - Number(b.orden_recorrido));
    for (let idx = 0; idx < sorted.length; idx++) {
      const h = sorted[idx];
      if (Number(h.orden_recorrido) !== idx + 1) {
        throw badRequest(
          `La secuencia de hitos debe ser consecutiva 1..k sin huecos (RR2). Se esperaba orden ${idx + 1} pero se recibió ${h.orden_recorrido}.`
        );
      }
      await client.query(`
        INSERT INTO incluye (id_estado_ruta, id_municipio_ruta, id_ruta, orden_recorrido,
                             id_estado_hito, id_municipio_hito, id_parroquia, id_hito)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      `, [ie, im, ir, Number(h.orden_recorrido),
          Number(h.id_estado), Number(h.id_municipio), Number(h.id_parroquia), Number(h.id_hito)]);
    }

    return rutaRow;
  });

  created(res, result);
});

export const updateRuta = asyncHandler(async (req, res) => {
  const [ie, im, ir] = idCompuesto(req.params.id, 3, 'id de ruta');
  const {
    nombre_ruta, duracion_estimada, nivel_dificultad, mejor_horario_inicio,
    guia_curador, preferencias_de_transporte, hitos,
  } = req.body;

  const updated = await withTransaction(async (client) => {
    const { rows: [row] } = await client.query(`
      UPDATE ruta
         SET nombre_ruta          = COALESCE($4, nombre_ruta),
             duracion_estimada    = COALESCE($5, duracion_estimada),
             nivel_dificultad     = COALESCE($6, nivel_dificultad),
             mejor_horario_inicio = COALESCE($7, mejor_horario_inicio)
       WHERE id_estado = $1 AND id_municipio = $2 AND id_ruta = $3
       RETURNING *
    `, [
      ie, im, ir,
      nombre_ruta?.trim() ?? null,
      duracion_estimada !== undefined ? Number(duracion_estimada) : null,
      nivel_dificultad ?? null,
      mejor_horario_inicio ?? null,
    ]);

    if (!row) throw notFoundError('Ruta no encontrada.');

    if (guia_curador !== undefined) {
      await client.query(
        'UPDATE ruta_fija SET guia_curador = $4 WHERE id_estado = $1 AND id_municipio = $2 AND id_ruta = $3',
        [ie, im, ir, guia_curador]
      );
    }

    if (Array.isArray(preferencias_de_transporte)) {
      await client.query(
        'DELETE FROM ruta_dinamica_preferencias WHERE id_estado = $1 AND id_municipio = $2 AND id_ruta = $3',
        [ie, im, ir]
      );
      for (const pref of preferencias_de_transporte) {
        await client.query(
          'INSERT INTO ruta_dinamica_preferencias (id_estado, id_municipio, id_ruta, preferencias_de_transporte) VALUES ($1,$2,$3,$4)',
          [ie, im, ir, pref]
        );
      }
    }

    if (Array.isArray(hitos) && hitos.length > 0) {
      const sorted = [...hitos].sort((a, b) => Number(a.orden_recorrido) - Number(b.orden_recorrido));
      const h1 = sorted[0];
      if (Number(h1.id_estado) !== ie || Number(h1.id_municipio) !== im) {
        throw badRequest('El hito de orden 1 debe pertenecer al municipio de origen (RR3).');
      }
      await client.query(
        'DELETE FROM incluye WHERE id_estado_ruta = $1 AND id_municipio_ruta = $2 AND id_ruta = $3',
        [ie, im, ir]
      );
      for (let idx = 0; idx < sorted.length; idx++) {
        const h = sorted[idx];
        if (Number(h.orden_recorrido) !== idx + 1) {
          throw badRequest('La secuencia de hitos debe ser consecutiva 1..k sin huecos (RR2).');
        }
        await client.query(`
          INSERT INTO incluye (id_estado_ruta, id_municipio_ruta, id_ruta, orden_recorrido,
                               id_estado_hito, id_municipio_hito, id_parroquia, id_hito)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        `, [ie, im, ir, Number(h.orden_recorrido),
            Number(h.id_estado), Number(h.id_municipio), Number(h.id_parroquia), Number(h.id_hito)]);
      }
    }

    return row;
  });

  ok(res, updated);
});

export const deleteRuta = asyncHandler(async (req, res) => {
  const [ie, im, ir] = idCompuesto(req.params.id, 3, 'id de ruta');
  const { rowCount } = await query(
    'DELETE FROM ruta WHERE id_estado = $1 AND id_municipio = $2 AND id_ruta = $3',
    [ie, im, ir]
  );
  if (rowCount === 0) throw notFoundError('Ruta no encontrada.');
  ok(res, { eliminado: true, id: req.params.id });
});
