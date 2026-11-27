// backend/src/controllers/recomendador.controller.js
import { query } from '../config/db.js';

/**
 * RV-08 — Recomendador Inteligente de Rutas
 *
 * GET /api/recomendador?intereses=monumento+histórico,sitio+natural&duracion_max=240&dificultad=bajo
 *
 * Scoring:
 *   +3  por cada categoría de hito que coincide con los intereses del visitante
 *   +2  si la dificultad coincide
 *   +1  si la duración estimada ≤ duracion_max
 *   -1  si tiene hitos clausurados
 */
export async function recomendarRutas(req, res, next) {
  try {
    const {
      intereses,       // string CSV de categorías
      duracion_max,    // minutos
      dificultad,      // bajo | medio | alto
    } = req.query;

    const cats = intereses
      ? intereses.split(',').map((c) => c.trim().toLowerCase())
      : [];

    // Obtener todas las rutas con sus hitos y categorías
    const { rows } = await query(`
      SELECT r.id_estado, r.id_municipio, r.id_ruta,
             r.nombre_ruta, r.duracion_estimada, r.nivel_dificultad,
             r.mejor_horario_inicio,
             e.nombre_estado, m.nombre_municipio,
             CASE WHEN rf.id_ruta IS NOT NULL THEN 'Fija' ELSE 'Dinámica' END AS tipo,
             COALESCE(
               array_agg(DISTINCT hc.nombre_categoria_hito)
                 FILTER (WHERE hc.nombre_categoria_hito IS NOT NULL),
               '{}'
             ) AS categorias_hitos,
             COUNT(DISTINCT CASE WHEN h.estado_operativo_hito IN ('clausurado temporalmente','cerrado permanentemente')
                                 THEN h.id_hito END) AS hitos_clausurados,
             COUNT(DISTINCT i.id_hito) AS total_hitos
        FROM ruta r
        JOIN estado e    USING (id_estado)
        JOIN municipio m USING (id_estado, id_municipio)
        LEFT JOIN ruta_fija rf     USING (id_estado, id_municipio, id_ruta)
        LEFT JOIN incluye i        USING (id_estado, id_municipio, id_ruta)
        LEFT JOIN hito h           ON  i.id_estado_hito = h.id_estado
                                   AND i.id_municipio_hito = h.id_municipio
                                   AND i.id_parroquia_hito = h.id_parroquia
                                   AND i.id_hito = h.id_hito
        LEFT JOIN hito_categoria hc ON h.id_estado = hc.id_estado
                                   AND h.id_municipio = hc.id_municipio
                                   AND h.id_parroquia = hc.id_parroquia
                                   AND h.id_hito = hc.id_hito
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta,
                e.nombre_estado, m.nombre_municipio, rf.id_ruta
    `);

    // Calcular score
    const scored = rows.map((r) => {
      let score = 0;
      const catSet = (r.categorias_hitos || []).map((c) => c?.toLowerCase());

      // +3 por cada categoría que coincide
      for (const cat of cats) {
        if (catSet.includes(cat)) score += 3;
      }

      // +2 si la dificultad coincide
      if (dificultad && r.nivel_dificultad === dificultad) score += 2;

      // +1 si cabe en el tiempo
      if (duracion_max && r.duracion_estimada <= Number(duracion_max)) score += 1;

      // -1 por hitos clausurados
      if (r.hitos_clausurados > 0) score -= 1;

      return { ...r, score };
    });

    scored.sort((a, b) => b.score - a.score);

    res.json({
      parametros: { intereses: cats, duracion_max, dificultad },
      recomendaciones: scored.filter((r) => r.score > 0),
      otras: scored.filter((r) => r.score <= 0),
    });
  } catch (err) { next(err); }
}
