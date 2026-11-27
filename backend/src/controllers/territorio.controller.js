// backend/src/controllers/territorio.controller.js
import { query } from '../config/db.js';

export async function getEstados(_req, res, next) {
  try {
    const { rows } = await query(`
      SELECT e.id_estado,
             e.nombre_estado,
             COUNT(DISTINCT m.id_municipio) AS municipios,
             COUNT(DISTINCT p.id_parroquia) AS parroquias
        FROM estado e
        LEFT JOIN municipio m USING (id_estado)
        LEFT JOIN parroquia p USING (id_estado, id_municipio)
       GROUP BY e.id_estado
       ORDER BY e.nombre_estado
    `);
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getMunicipios(req, res, next) {
  try {
    const { id_estado } = req.query;
    const cond = id_estado ? 'WHERE m.id_estado = $1' : '';
    const params = id_estado ? [Number(id_estado)] : [];
    const { rows } = await query(`
      SELECT m.id_estado, m.id_municipio, m.nombre_municipio,
             e.nombre_estado,
             COUNT(DISTINCT p.id_parroquia) AS parroquias
        FROM municipio m
        JOIN estado e USING (id_estado)
        LEFT JOIN parroquia p USING (id_estado, id_municipio)
       ${cond}
       GROUP BY m.id_estado, m.id_municipio, m.nombre_municipio, e.nombre_estado
       ORDER BY e.nombre_estado, m.nombre_municipio
    `, params);
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getParroquias(req, res, next) {
  try {
    const { id_estado, id_municipio } = req.query;
    const conds = [];
    const params = [];
    if (id_estado) { params.push(Number(id_estado)); conds.push(`p.id_estado = $${params.length}`); }
    if (id_municipio) { params.push(Number(id_municipio)); conds.push(`p.id_municipio = $${params.length}`); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await query(`
      SELECT p.id_estado, p.id_municipio, p.id_parroquia, p.nombre_parroquia,
             m.nombre_municipio, e.nombre_estado,
             COUNT(DISTINCT h.id_hito) AS hitos
        FROM parroquia p
        JOIN municipio m USING (id_estado, id_municipio)
        JOIN estado e    USING (id_estado)
        LEFT JOIN hito h USING (id_estado, id_municipio, id_parroquia)
       ${where}
       GROUP BY p.id_estado, p.id_municipio, p.id_parroquia, p.nombre_parroquia,
                m.nombre_municipio, e.nombre_estado
       ORDER BY e.nombre_estado, m.nombre_municipio, p.nombre_parroquia
    `, params);
    res.json(rows);
  } catch (err) { next(err); }
}
