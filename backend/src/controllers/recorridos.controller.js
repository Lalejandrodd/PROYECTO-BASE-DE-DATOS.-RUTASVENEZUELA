// backend/src/controllers/recorridos.controller.js
import { query, withTransaction } from '../config/db.js';

/**
 * POST /api/recorridos/iniciar
 * Body: { id_estado, id_municipio, id_ruta, id_visitante }
 * Registra el inicio de un recorrido (tabla encabeza).
 */
export async function iniciarRecorrido(req, res, next) {
  try {
    const { id_estado, id_municipio, id_ruta, id_visitante } = req.body;

    if (!id_estado || !id_municipio || !id_ruta) {
      return res.status(400).json({ error: 'Se requiere id_estado, id_municipio e id_ruta.' });
    }

    const result = await withTransaction(async (client) => {
      // Verificar que la ruta existe
      const { rows: ruta } = await client.query(`
        SELECT 1 FROM ruta
         WHERE id_estado = $1 AND id_municipio = $2 AND id_ruta = $3
      `, [id_estado, id_municipio, id_ruta]);
      if (ruta.length === 0) throw Object.assign(new Error('Ruta no encontrada.'), { status: 404 });

      // Obtener próximo id_recorrido
      const { rows: [{ next_id }] } = await client.query(`
        SELECT COALESCE(MAX(id_recorrido), 0) + 1 AS next_id FROM encabeza
      `);

      const ahora = new Date();

      await client.query(`
        INSERT INTO encabeza (id_recorrido, id_estado, id_municipio, id_ruta,
                              inicia_en, comienza_a_las)
        VALUES ($1,$2,$3,$4,$5,$6)
      `, [next_id, id_estado, id_municipio, id_ruta, id_visitante ?? null, ahora]);

      // Pre-crear las filas de completa para cada hito de la ruta (sin fecha_hora_visita)
      const { rows: hitos } = await client.query(`
        SELECT orden_recorrido, id_estado_hito, id_municipio_hito, id_parroquia_hito, id_hito
          FROM incluye
         WHERE id_estado = $1 AND id_municipio = $2 AND id_ruta = $3
         ORDER BY orden_recorrido
      `, [id_estado, id_municipio, id_ruta]);

      for (const h of hitos) {
        await client.query(`
          INSERT INTO completa (id_recorrido, id_estado, id_municipio, id_ruta,
                                orden_recorrido,
                                id_estado_hito, id_municipio_hito, id_parroquia_hito, id_hito,
                                fecha_hora_visita)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, NULL)
        `, [next_id, id_estado, id_municipio, id_ruta,
            h.orden_recorrido,
            h.id_estado_hito, h.id_municipio_hito, h.id_parroquia_hito, h.id_hito]);
      }

      return { id_recorrido: next_id, comienza_a_las: ahora, hitos_total: hitos.length };
    });

    res.status(201).json({ ...result, message: 'Recorrido iniciado' });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
}

/**
 * PUT /api/recorridos/:id/hito
 * Body: { orden_recorrido }
 * Registra la visita a un hito específico de la secuencia (tabla completa).
 * RR5: fecha_hora_visita no puede ser futura ni anterior a comienza_a_las.
 */
export async function registrarVisitaHito(req, res, next) {
  try {
    const id_recorrido = Number(req.params.id);
    const { orden_recorrido } = req.body;

    if (!orden_recorrido) {
      return res.status(400).json({ error: 'Se requiere orden_recorrido.' });
    }

    const result = await withTransaction(async (client) => {
      // Obtener el recorrido
      const { rows: rec } = await client.query(`
        SELECT * FROM encabeza WHERE id_recorrido = $1
      `, [id_recorrido]);
      if (rec.length === 0) throw Object.assign(new Error('Recorrido no encontrado.'), { status: 404 });
      if (rec[0].finaliza_a_las) throw Object.assign(new Error('El recorrido ya fue finalizado.'), { status: 400 });

      const ahora = new Date();

      // RR5: no puede ser futura
      if (ahora > new Date(Date.now() + 60000)) {
        throw Object.assign(new Error('La fecha de visita no puede ser futura (RR5).'), { status: 400 });
      }

      // RR5: no puede ser anterior al inicio
      if (ahora < new Date(rec[0].comienza_a_las)) {
        throw Object.assign(new Error('La fecha de visita no puede ser anterior al inicio del recorrido (RR5).'), { status: 400 });
      }

      // RR2: secuencial, el hito anterior debe estar visitado
      if (orden_recorrido > 1) {
        const { rows: prev } = await client.query(`
          SELECT fecha_hora_visita FROM completa
           WHERE id_recorrido = $1 AND orden_recorrido = $2
        `, [id_recorrido, orden_recorrido - 1]);
        if (prev.length === 0 || !prev[0].fecha_hora_visita) {
          throw Object.assign(
            new Error(`Debes visitar el hito de orden ${orden_recorrido - 1} antes (RR2).`),
            { status: 400 }
          );
        }
      }

      // Registrar la visita
      const { rowCount } = await client.query(`
        UPDATE completa
           SET fecha_hora_visita = $1
         WHERE id_recorrido = $2 AND orden_recorrido = $3
           AND fecha_hora_visita IS NULL
      `, [ahora, id_recorrido, orden_recorrido]);

      if (rowCount === 0) throw Object.assign(new Error('Hito ya visitado o no encontrado en la secuencia.'), { status: 400 });

      return { orden_recorrido, fecha_hora_visita: ahora };
    });

    res.json({ ...result, message: 'Visita registrada' });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
}

/**
 * PUT /api/recorridos/:id/finalizar
 * Cierra el recorrido registrando finaliza_a_las.
 * RR5: todos los hitos deben estar visitados.
 */
export async function finalizarRecorrido(req, res, next) {
  try {
    const id_recorrido = Number(req.params.id);

    const result = await withTransaction(async (client) => {
      const { rows: rec } = await client.query(`
        SELECT * FROM encabeza WHERE id_recorrido = $1
      `, [id_recorrido]);
      if (rec.length === 0) throw Object.assign(new Error('Recorrido no encontrado.'), { status: 404 });
      if (rec[0].finaliza_a_las) throw Object.assign(new Error('El recorrido ya fue finalizado.'), { status: 400 });

      // Verificar que todos los hitos han sido visitados
      const { rows: pendientes } = await client.query(`
        SELECT orden_recorrido FROM completa
         WHERE id_recorrido = $1 AND fecha_hora_visita IS NULL
      `, [id_recorrido]);
      if (pendientes.length > 0) {
        throw Object.assign(
          new Error(`Faltan ${pendientes.length} hito(s) por visitar antes de finalizar.`),
          { status: 400 }
        );
      }

      const ahora = new Date();

      // RR5: finaliza_a_las >= comienza_a_las
      if (ahora < new Date(rec[0].comienza_a_las)) {
        throw Object.assign(new Error('La hora de finalización no puede ser anterior al inicio (RR5).'), { status: 400 });
      }

      await client.query(`
        UPDATE encabeza SET finaliza_a_las = $1 WHERE id_recorrido = $2
      `, [ahora, id_recorrido]);

      return { finaliza_a_las: ahora };
    });

    res.json({ ...result, message: 'Recorrido finalizado' });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
}

/**
 * GET /api/recorridos
 * Lista todos los recorridos con su progreso.
 */
export async function getRecorridos(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT enc.id_recorrido,
             enc.id_estado, enc.id_municipio, enc.id_ruta,
             enc.comienza_a_las, enc.finaliza_a_las,
             r.nombre_ruta, r.nivel_dificultad,
             e.nombre_estado, m.nombre_municipio,
             CASE WHEN rf.id_ruta IS NOT NULL THEN 'Fija' ELSE 'Dinámica' END AS tipo,
             COALESCE(
               json_agg(
                 json_build_object(
                   'orden_recorrido', c.orden_recorrido,
                   'nombre_hito', h.nombre_hito,
                   'nombre_parroquia', p.nombre_parroquia,
                   'fecha_hora_visita', c.fecha_hora_visita
                 ) ORDER BY c.orden_recorrido
               ) FILTER (WHERE c.orden_recorrido IS NOT NULL),
               '[]'
             ) AS hitos,
             CASE
               WHEN enc.finaliza_a_las IS NOT NULL
                AND NOT EXISTS (
                  SELECT 1 FROM completa c2
                   WHERE c2.id_recorrido = enc.id_recorrido AND c2.fecha_hora_visita IS NULL
                ) THEN 'completado'
               WHEN enc.finaliza_a_las IS NOT NULL THEN 'abandonado'
               ELSE 'en curso'
             END AS estado_recorrido
        FROM encabeza enc
        JOIN ruta r      USING (id_estado, id_municipio, id_ruta)
        JOIN estado e    ON enc.id_estado = e.id_estado
        JOIN municipio m ON enc.id_estado = m.id_estado AND enc.id_municipio = m.id_municipio
        LEFT JOIN ruta_fija rf USING (id_estado, id_municipio, id_ruta)
        LEFT JOIN completa c   ON enc.id_recorrido = c.id_recorrido
        LEFT JOIN hito h       ON c.id_estado_hito = h.id_estado
                              AND c.id_municipio_hito = h.id_municipio
                              AND c.id_parroquia_hito = h.id_parroquia
                              AND c.id_hito = h.id_hito
        LEFT JOIN parroquia p  ON c.id_estado_hito = p.id_estado
                              AND c.id_municipio_hito = p.id_municipio
                              AND c.id_parroquia_hito = p.id_parroquia
       GROUP BY enc.id_recorrido, enc.id_estado, enc.id_municipio, enc.id_ruta,
                enc.comienza_a_las, enc.finaliza_a_las,
                r.nombre_ruta, r.nivel_dificultad,
                e.nombre_estado, m.nombre_municipio, rf.id_ruta
       ORDER BY enc.comienza_a_las DESC
    `);
    res.json(rows);
  } catch (err) { next(err); }
}
