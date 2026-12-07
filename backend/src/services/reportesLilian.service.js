// Reportes de la institución (RI-01 a RI-09) y del administrador (RA-01 a RA-03) | Autor: Lilian
// Cada reporte devuelve la misma forma, para que una sola página y una sola plantilla de jsreport
// los muestren todos:
//   { meta, filtros, kpis: [{ label, value }], secciones: [{ titulo, columnas: [{ key, label }], filas: [...] }] }
import { query } from '../config/db.js';
import { AppError, badRequest } from '../utils/http.js';
import { renderReport } from './report.service.js';

export const CATALOGO_REPORTES_GESTION = [
  { codigo: 'RI-01', grupo: 'institucion', titulo: 'Afluencia de visitantes por territorio',
    descripcion: 'Pasos, visitantes únicos y recorridos completados por territorio, con variación frente al período anterior.',
    parametros: ['nivel', 'id_estado', 'desde', 'hasta'] },
  { codigo: 'RI-02', grupo: 'institucion', titulo: 'Estado de conservación y operatividad de hitos',
    descripcion: 'Hitos por estado operativo y lista de los no disponibles con sus incidencias y afluencia.',
    parametros: ['id_estado', 'categoria'] },
  { codigo: 'RI-03', grupo: 'institucion', titulo: 'Tablero de incidencias y tiempos de respuesta',
    descripcion: 'Incidencias por estado y severidad, tiempos medios de verificación y resolución, y cumplimiento de plazos.',
    parametros: ['id_estado', 'desde', 'hasta', 'severidad'] },
  { codigo: 'RI-04', grupo: 'institucion', titulo: 'Incidencias vencidas o sin verificar',
    descripcion: 'Incidencias preliminares pendientes y activas vencidas sin prórroga, las críticas primero.',
    parametros: ['id_estado', 'severidad'] },
  { codigo: 'RI-05', grupo: 'institucion', titulo: 'Estado de la red vial y del transporte',
    descripcion: 'Vías por transitabilidad, paradas por estado, paradas que no pueden ser trasbordo y rutas afectadas.',
    parametros: ['id_estado', 'tipo', 'modalidad'] },
  { codigo: 'RI-06', grupo: 'institucion', titulo: 'Demanda de servicios en ruta',
    descripcion: 'Credenciales emitidas y canjeadas, beneficiarios y monto por hito, con las experiencias vigentes que lo incluyen.',
    parametros: ['id_estado', 'desde', 'hasta', 'categoria'] },
  { codigo: 'RI-07', grupo: 'institucion', titulo: 'Percepción de seguridad',
    descripcion: 'Rutas e hitos con seguridad percibida promedio por debajo del umbral, sus incidencias y paradas sin vigilancia o iluminación.',
    parametros: ['id_estado', 'umbral'] },
  { codigo: 'RI-08', grupo: 'institucion', titulo: 'Accesibilidad e inclusión',
    descripcion: 'Paradas por nivel de accesibilidad, rutas aptas para vehículo adaptado y visitantes con requerimientos que hicieron recorridos.',
    parametros: ['id_estado'] },
  { codigo: 'RI-09', grupo: 'institucion', titulo: 'Perfil del visitante',
    descripcion: 'Visitantes por país de origen e idioma, porcentaje internacional y evolución mensual.',
    parametros: ['id_estado', 'desde', 'hasta'] },
  { codigo: 'RA-01', grupo: 'administrador', titulo: 'Panel general de la plataforma',
    descripcion: 'Cuentas por rol y estado y totales del catálogo y de la operación en el período.',
    parametros: ['desde', 'hasta'] },
  { codigo: 'RA-02', grupo: 'administrador', titulo: 'Auditoría de calidad del catálogo',
    descripcion: 'Datos incompletos o incoherentes del catálogo que conviene corregir.',
    parametros: ['tipo_hallazgo'] },
  { codigo: 'RA-03', grupo: 'administrador', titulo: 'Crecimiento y actividad por rol',
    descripcion: 'Altas mensuales por rol, solicitudes pendientes y cuentas sin actividad en 90 días.',
    parametros: ['desde', 'hasta', 'rol'] },
];

const ROLES_POR_GRUPO = { institucion: ['institucion', 'administrador'], administrador: ['administrador'] };

// ---------------------------------------------------------------------------
// Ayudantes
// ---------------------------------------------------------------------------
const hoy = () => new Date().toISOString().slice(0, 10);
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function leerFechas(p) {
  const desde = p.desde || '2026-01-01';
  const hasta = p.hasta || hoy();
  if (!FECHA.test(desde) || !FECHA.test(hasta)) throw badRequest('Las fechas deben tener el formato AAAA-MM-DD.');
  if (desde > hasta) throw badRequest('La fecha "desde" debe ser anterior o igual a "hasta".');
  return { desde, hasta };
}

const enteroOpcional = (valor, nombre) => {
  if (valor === undefined || valor === null || valor === '') return null;
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) throw badRequest(`${nombre} debe ser un número entero positivo.`);
  return n;
};

const textoOpcional = (valor) => (valor === undefined || valor === null || valor === '' || valor === 'Todas' || valor === 'Todos'
  ? null : String(valor));

const pct = (parte, total) => (total > 0 ? Math.round((parte * 1000) / total) / 10 : 0);

async function nombreEstado(idEstado) {
  if (!idEstado) return 'Todo el país';
  const { rows } = await query('SELECT nombre_estado FROM estado WHERE id_estado = $1', [idEstado]);
  return rows[0]?.nombre_estado ?? `Estado ${idEstado}`;
}

function cabecera(def, user, partes) {
  return {
    meta: {
      codigo: def.codigo,
      titulo: def.titulo,
      descripcion: def.descripcion,
      grupo: def.grupo === 'institucion' ? 'Institución' : 'Administrador',
      generado_en: new Date().toISOString().slice(0, 16).replace('T', ' '),
      actor: user?.nombre ?? 'Administrador',
    },
    filtros: { resumen: partes.filter(Boolean).join(' · ') || 'Sin filtros' },
  };
}

const seccion = (titulo, columnas, filas, nota) => ({
  titulo,
  columnas: columnas.map(([key, label]) => ({ key, label })),
  filas,
  ...(nota && { nota }),
});

// ---------------------------------------------------------------------------
// Reportes de la institución
// ---------------------------------------------------------------------------
const NIVELES = {
  estado: {
    clave: 'e.id_estado::text',
    nombre: 'e.nombre_estado',
  },
  municipio: {
    clave: "e.id_estado || '-' || m.id_municipio",
    nombre: "m.nombre_municipio || ', ' || e.nombre_estado",
  },
  parroquia: {
    clave: "e.id_estado || '-' || m.id_municipio || '-' || p.id_parroquia",
    nombre: "p.nombre_parroquia || ' (' || m.nombre_municipio || ')'",
  },
  hito: {
    clave: "h.id_estado || '-' || h.id_municipio || '-' || h.id_parroquia || '-' || h.id_hito",
    nombre: 'h.nombre_hito',
  },
};

// Une un hito con su parroquia, municipio y estado (alias h, p, m, e)
const JOIN_TERRITORIO_HITO = `
  JOIN parroquia p ON (p.id_estado, p.id_municipio, p.id_parroquia) = (h.id_estado, h.id_municipio, h.id_parroquia)
  JOIN municipio m ON (m.id_estado, m.id_municipio) = (h.id_estado, h.id_municipio)
  JOIN estado e    ON e.id_estado = h.id_estado`;

const REPORTES = {
  // RI-01 Afluencia de visitantes por territorio
  async 'RI-01'(p, user, def) {
    const nivel = p.nivel && NIVELES[p.nivel] ? p.nivel : 'estado';
    const { clave, nombre } = NIVELES[nivel];
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const { desde, hasta } = leerFechas(p);

    const pasosPorTerritorio = async (ini, fin) => (await query(`
      SELECT ${clave} AS clave, ${nombre} AS territorio,
             COUNT(*)::int AS pasos, COUNT(DISTINCT pp.id_visitante)::int AS visitantes
        FROM pasa_por pp
        JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                     = (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito)
        ${JOIN_TERRITORIO_HITO}
       WHERE pp.fecha_hora_paso >= $1::date AND pp.fecha_hora_paso < $2::date + 1
         AND ($3::int IS NULL OR h.id_estado = $3)
       GROUP BY 1, 2`, [ini, fin, idEstado])).rows;

    // Período anterior de la misma duración, justo antes de "desde"
    const { rows: [ant] } = await query(
      `SELECT ($1::date - ($2::date - $1::date) - 1)::text AS desde, ($1::date - 1)::text AS hasta`, [desde, hasta]);

    const actual = await pasosPorTerritorio(desde, hasta);
    const anterior = new Map((await pasosPorTerritorio(ant.desde, ant.hasta)).map((r) => [r.clave, r.pasos]));

    // Recorridos completados en el período de rutas que incluyen hitos del territorio
    const { rows: recorridos } = await query(`
      SELECT ${clave} AS clave,
             COUNT(DISTINCT (c.id_visitante, c.id_estado, c.id_municipio, c.id_ruta, c.fecha_hora_inicio))::int AS recorridos
        FROM completa c
        JOIN incluye i ON (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
        JOIN hito h    ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                        = (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
        ${JOIN_TERRITORIO_HITO}
       WHERE c.fecha_hora_fin >= $1::date AND c.fecha_hora_fin < $2::date + 1
         AND ($3::int IS NULL OR h.id_estado = $3)
       GROUP BY 1`, [desde, hasta, idEstado]);
    const recPorClave = new Map(recorridos.map((r) => [r.clave, r.recorridos]));

    const filas = actual
      .map((r) => {
        const previo = anterior.get(r.clave) ?? 0;
        return {
          territorio: r.territorio,
          pasos: r.pasos,
          visitantes: r.visitantes,
          recorridos: recPorClave.get(r.clave) ?? 0,
          variacion: previo === 0 ? 'sin datos previos' : `${pct(r.pasos - previo, previo)} %`,
        };
      })
      .sort((a, b) => b.pasos - a.pasos);

    const { rows: top } = await query(`
      SELECT h.nombre_hito AS hito, e.nombre_estado AS estado, COUNT(*)::int AS pasos,
             COUNT(DISTINCT pp.id_visitante)::int AS visitantes
        FROM pasa_por pp
        JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                     = (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito)
        ${JOIN_TERRITORIO_HITO}
       WHERE pp.fecha_hora_paso >= $1::date AND pp.fecha_hora_paso < $2::date + 1
         AND ($3::int IS NULL OR h.id_estado = $3)
       GROUP BY h.nombre_hito, e.nombre_estado
       ORDER BY pasos DESC, hito
       LIMIT 10`, [desde, hasta, idEstado]);

    const { rows: serie } = await query(`
      SELECT to_char(date_trunc('month', pp.fecha_hora_paso), 'YYYY-MM') AS mes,
             COUNT(*)::int AS pasos, COUNT(DISTINCT pp.id_visitante)::int AS visitantes
        FROM pasa_por pp
       WHERE pp.fecha_hora_paso >= $1::date AND pp.fecha_hora_paso < $2::date + 1
         AND ($3::int IS NULL OR pp.id_estado = $3)
       GROUP BY 1 ORDER BY 1`, [desde, hasta, idEstado]);

    const totalPasos = filas.reduce((s, r) => s + r.pasos, 0);
    return {
      ...cabecera(def, user, [`Nivel: ${nivel}`, await nombreEstado(idEstado), `Del ${desde} al ${hasta}`]),
      kpis: [
        { label: 'Pasos registrados', value: totalPasos },
        { label: 'Territorios con visitas', value: filas.length },
        { label: 'Recorridos completados', value: (await query(`
            SELECT COUNT(*)::int AS n FROM completa c
             WHERE c.fecha_hora_fin >= $1::date AND c.fecha_hora_fin < $2::date + 1
               AND ($3::int IS NULL OR c.id_estado = $3)`, [desde, hasta, idEstado])).rows[0].n },
        { label: 'Período anterior', value: `${ant.desde} a ${ant.hasta}` },
      ],
      secciones: [
        seccion('Afluencia por territorio', [['territorio', 'Territorio'], ['pasos', 'Pasos'], ['visitantes', 'Visitantes únicos'],
          ['recorridos', 'Recorridos completados'], ['variacion', 'Variación de pasos']], filas,
        'Los recorridos cuentan las rutas completadas que incluyen hitos del territorio.'),
        seccion('Los 10 hitos más visitados', [['hito', 'Hito'], ['estado', 'Estado'], ['pasos', 'Pasos'], ['visitantes', 'Visitantes únicos']], top),
        seccion('Serie mensual', [['mes', 'Mes'], ['pasos', 'Pasos'], ['visitantes', 'Visitantes únicos']], serie),
      ],
    };
  },

  // RI-02 Estado de conservación y operatividad de hitos
  async 'RI-02'(p, user, def) {
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const categoria = textoOpcional(p.categoria);
    const params = [idEstado, categoria];
    const filtro = `($1::int IS NULL OR h.id_estado = $1)
       AND ($2::text IS NULL OR EXISTS (SELECT 1 FROM hito_categoria hc
             WHERE (hc.id_estado, hc.id_municipio, hc.id_parroquia, hc.id_hito)
                 = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito) AND hc.categoria_hito = $2))`;

    const { rows: porEstado } = await query(`
      SELECT h.estado_operativo_hito AS estado_operativo, COUNT(*)::int AS hitos
        FROM hito h WHERE ${filtro}
       GROUP BY 1 ORDER BY hitos DESC`, params);
    const total = porEstado.reduce((s, r) => s + r.hitos, 0);
    porEstado.forEach((r) => { r.porcentaje = `${pct(r.hitos, total)} %`; });

    const { rows: noDisponibles } = await query(`
      SELECT h.nombre_hito AS hito, e.nombre_estado AS estado, h.estado_operativo_hito AS estado_operativo,
             COUNT(i.nro_de_reporte) FILTER (WHERE i.estado_incidencia IN ('preliminar', 'activo', 'vencido'))::int AS incidencias_abiertas,
             COALESCE(string_agg('#' || i.nro_de_reporte || ' ' || i.nivel_de_severidad, ', ' ORDER BY i.nro_de_reporte)
                      FILTER (WHERE i.estado_incidencia IN ('preliminar', 'activo', 'vencido')), 'ninguna') AS detalle_incidencias,
             COALESCE((CURRENT_DATE - MIN(i.fecha_deteccion) FILTER (WHERE i.estado_incidencia IN ('preliminar', 'activo', 'vencido')))::text,
                      'sin incidencia abierta') AS dias_con_incidencia,
             (SELECT COUNT(*)::int FROM pasa_por pp
               WHERE (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito)
                   = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)) AS afluencia_historica
        FROM hito h
        ${JOIN_TERRITORIO_HITO}
        LEFT JOIN incidencia i ON (i.id_estado, i.id_municipio, i.id_parroquia, i.id_hito)
                                = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
       WHERE h.estado_operativo_hito <> 'disponible' AND ${filtro}
       GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito, e.nombre_estado, h.estado_operativo_hito
       ORDER BY incidencias_abiertas DESC, hito`, params);

    const disponibles = porEstado.find((r) => r.estado_operativo === 'disponible')?.hitos ?? 0;
    return {
      ...cabecera(def, user, [await nombreEstado(idEstado), categoria && `Categoría: ${categoria}`]),
      kpis: [
        { label: 'Hitos', value: total },
        { label: 'Disponibles', value: `${pct(disponibles, total)} %` },
        { label: 'No disponibles', value: total - disponibles },
        { label: 'Con incidencia abierta', value: noDisponibles.filter((r) => r.incidencias_abiertas > 0).length },
      ],
      secciones: [
        seccion('Hitos por estado operativo', [['estado_operativo', 'Estado operativo'], ['hitos', 'Hitos'], ['porcentaje', '%']], porEstado),
        seccion('Hitos no disponibles', [['hito', 'Hito'], ['estado', 'Estado'], ['estado_operativo', 'Estado operativo'],
          ['incidencias_abiertas', 'Incidencias abiertas'], ['detalle_incidencias', 'Incidencias'],
          ['dias_con_incidencia', 'Días con incidencia abierta'], ['afluencia_historica', 'Pasos históricos']], noDisponibles,
        'Los días se cuentan desde la incidencia abierta más antigua del hito.'),
      ],
    };
  },

  // RI-03 Tablero de incidencias y tiempos de respuesta
  async 'RI-03'(p, user, def) {
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const severidad = textoOpcional(p.severidad);
    const { desde, hasta } = leerFechas(p);
    const params = [desde, hasta, idEstado, severidad];
    const filtro = `i.fecha_deteccion BETWEEN $1::date AND $2::date
       AND ($3::int IS NULL OR i.id_estado = $3)
       AND ($4::text IS NULL OR i.nivel_de_severidad = $4)`;

    const { rows: matriz } = await query(`
      SELECT i.nivel_de_severidad AS severidad,
             COUNT(*) FILTER (WHERE i.estado_incidencia = 'preliminar')::int AS preliminar,
             COUNT(*) FILTER (WHERE i.estado_incidencia = 'activo')::int     AS activo,
             COUNT(*) FILTER (WHERE i.estado_incidencia = 'vencido')::int    AS vencido,
             COUNT(*) FILTER (WHERE i.estado_incidencia = 'resuelto')::int   AS resuelto,
             COUNT(*) FILTER (WHERE i.estado_incidencia = 'rechazado')::int  AS rechazado,
             COUNT(*)::int AS total
        FROM incidencia i WHERE ${filtro}
       GROUP BY 1
       ORDER BY CASE i.nivel_de_severidad WHEN 'crítico' THEN 1 WHEN 'medio' THEN 2 ELSE 3 END`, params);

    const tiempos = `
      ROUND(AVG(EXTRACT(EPOCH FROM (i.fecha_de_verificacion::timestamp - (i.fecha_deteccion + i.hora_deteccion))) / 3600)
            FILTER (WHERE i.fecha_de_verificacion IS NOT NULL)::numeric, 1) AS horas_verificacion,
      ROUND(AVG(i.fecha_cierre - i.fecha_deteccion) FILTER (WHERE i.fecha_cierre IS NOT NULL)::numeric, 1) AS dias_resolucion,
      COUNT(*) FILTER (WHERE i.estado_incidencia = 'resuelto')::int AS resueltas,
      COUNT(*) FILTER (WHERE i.estado_incidencia = 'resuelto'
                         AND i.fecha_cierre <= COALESCE(i.fecha_prorroga, i.fecha_estimada_resolucion))::int AS a_tiempo`;

    const { rows: [general] } = await query(`SELECT COUNT(*)::int AS total, ${tiempos} FROM incidencia i WHERE ${filtro}`, params);

    const { rows: porInstitucion } = await query(`
      SELECT ins.denominacion_oficial AS institucion, COUNT(*)::int AS verificadas, ${tiempos}
        FROM incidencia i
        JOIN institucion ins ON ins.rif_institucion = i.rif_institucion_verifica
       WHERE ${filtro}
       GROUP BY ins.denominacion_oficial ORDER BY verificadas DESC`, params);
    porInstitucion.forEach((r) => {
      r.pct_a_tiempo = r.resueltas ? `${pct(r.a_tiempo, r.resueltas)} %` : 'sin resueltas';
      r.horas_verificacion = r.horas_verificacion ?? '—';
      r.dias_resolucion = r.dias_resolucion ?? '—';
    });

    return {
      ...cabecera(def, user, [await nombreEstado(idEstado), `Del ${desde} al ${hasta}`, severidad && `Severidad: ${severidad}`]),
      kpis: [
        { label: 'Incidencias', value: general.total },
        { label: 'Verificación media (h)', value: general.horas_verificacion ?? '—' },
        { label: 'Resolución media (días)', value: general.dias_resolucion ?? '—' },
        { label: 'Resueltas a tiempo', value: general.resueltas ? `${pct(general.a_tiempo, general.resueltas)} %` : 'sin resueltas' },
      ],
      secciones: [
        seccion('Incidencias por severidad y estado', [['severidad', 'Severidad'], ['preliminar', 'Preliminar'], ['activo', 'Activo'],
          ['vencido', 'Vencido'], ['resuelto', 'Resuelto'], ['rechazado', 'Rechazado'], ['total', 'Total']], matriz,
        idEstado ? 'Con un estado elegido solo se cuentan las incidencias de hitos; las de vías no tienen territorio.' : null),
        seccion('Por institución verificadora', [['institucion', 'Institución'], ['verificadas', 'Verificadas'],
          ['horas_verificacion', 'Verificación media (h)'], ['dias_resolucion', 'Resolución media (días)'],
          ['pct_a_tiempo', 'Resueltas a tiempo']], porInstitucion),
      ],
    };
  },

  // RI-04 Incidencias vencidas o sin verificar
  async 'RI-04'(p, user, def) {
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const severidad = textoOpcional(p.severidad);
    const { rows } = await query(`
      SELECT i.nro_de_reporte AS nro,
             COALESCE(h.nombre_hito, v.nombre_via) AS afectado,
             CASE WHEN i.id_hito IS NOT NULL THEN 'hito' ELSE 'vía' END AS tipo,
             i.nivel_de_severidad AS severidad,
             CASE WHEN i.estado_incidencia = 'preliminar' THEN 'sin verificar' ELSE 'vencida' END AS situacion,
             CASE WHEN vi.id_visitante IS NOT NULL THEN 'visitante'
                  WHEN g.id_guia IS NOT NULL THEN 'guía'
                  WHEN ins.rif_institucion IS NOT NULL THEN 'institución' ELSE 'sin identificar' END AS reportante,
             (CURRENT_DATE - i.fecha_deteccion) AS dias_antiguedad,
             CASE WHEN i.estado_incidencia = 'preliminar' THEN 0
                  ELSE GREATEST(CURRENT_DATE - COALESCE(i.fecha_prorroga, i.fecha_estimada_resolucion), 0) END AS dias_vencida
        FROM incidencia i
        LEFT JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                          = (i.id_estado, i.id_municipio, i.id_parroquia, i.id_hito)
        LEFT JOIN via v ON v.id_via = i.id_via
        LEFT JOIN visitante vi    ON vi.id_reportante = i.id_reportante
        LEFT JOIN guia g          ON g.id_reportante = i.id_reportante
        LEFT JOIN institucion ins ON ins.id_reportante = i.id_reportante
       WHERE (i.estado_incidencia IN ('preliminar', 'vencido')
              OR (i.estado_incidencia = 'activo' AND i.fecha_prorroga IS NULL AND i.fecha_estimada_resolucion < CURRENT_DATE))
         AND ($1::int IS NULL OR i.id_estado = $1)
         AND ($2::text IS NULL OR i.nivel_de_severidad = $2)
       ORDER BY CASE i.nivel_de_severidad WHEN 'crítico' THEN 1 WHEN 'medio' THEN 2 ELSE 3 END,
                dias_vencida DESC, dias_antiguedad DESC`, [idEstado, severidad]);

    return {
      ...cabecera(def, user, [await nombreEstado(idEstado), severidad && `Severidad: ${severidad}`]),
      kpis: [
        { label: 'Pendientes', value: rows.length },
        { label: 'Críticas', value: rows.filter((r) => r.severidad === 'crítico').length },
        { label: 'Sin verificar', value: rows.filter((r) => r.situacion === 'sin verificar').length },
        { label: 'Vencidas', value: rows.filter((r) => r.situacion === 'vencida').length },
      ],
      secciones: [
        seccion('Incidencias que requieren acción', [['nro', 'N.º'], ['afectado', 'Afectado'], ['tipo', 'Tipo'], ['severidad', 'Severidad'],
          ['situacion', 'Situación'], ['reportante', 'Reportó'], ['dias_antiguedad', 'Días desde la detección'],
          ['dias_vencida', 'Días vencida']], rows),
      ],
    };
  },

  // RI-05 Estado de la red vial y del transporte
  async 'RI-05'(p, user, def) {
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const tipo = textoOpcional(p.tipo);
    const modalidad = textoOpcional(p.modalidad);
    // Una vía pertenece al territorio si tiene paradas en él o la recorre una ruta que sale de él.
    const viaEnTerritorio = `($1::int IS NULL
       OR EXISTS (SELECT 1 FROM se_ubica_en s JOIN parada_trasbordo pt ON pt.codigo_oficial = s.codigo_oficial
                   WHERE s.id_via = v.id_via AND pt.id_estado = $1)
       OR EXISTS (SELECT 1 FROM comprende c WHERE c.id_via = v.id_via AND c.id_estado = $1))`;

    const { rows: vias } = await query(`
      SELECT v.estado_transitabilidad AS transitabilidad, COUNT(*)::int AS vias,
             string_agg(v.nombre_via, ', ' ORDER BY v.nombre_via) AS nombres
        FROM via v
       WHERE ${viaEnTerritorio} AND ($2::text IS NULL OR v.tipo_de_infraestructura = $2)
       GROUP BY 1
       ORDER BY CASE v.estado_transitabilidad WHEN 'cierre total' THEN 1 WHEN 'cierre parcial' THEN 2 ELSE 3 END`,
    [idEstado, tipo]);

    const { rows: paradas } = await query(`
      SELECT p.estado_parada, COUNT(*)::int AS paradas,
             COUNT(*) FILTER (WHERE NOT p.apta_trasbordo)::int AS no_aptas_trasbordo
        FROM v_paradas_publico p
       WHERE ($1::int IS NULL OR p.id_estado = $1) AND ($2::text IS NULL OR p.modalidad_transporte = $2)
       GROUP BY 1 ORDER BY 1`, [idEstado, modalidad]);

    const { rows: noAptas } = await query(`
      SELECT p.codigo_oficial AS codigo, p.nombre_parada AS parada, p.modalidad_transporte AS modalidad,
             (SELECT string_agg(v.nombre_via, ', ') FROM se_ubica_en s JOIN via v ON v.id_via = s.id_via
               WHERE s.codigo_oficial = p.codigo_oficial AND v.estado_transitabilidad = 'cierre total') AS vias_cerradas
        FROM v_paradas_publico p
       WHERE NOT p.apta_trasbordo
         AND ($1::int IS NULL OR p.id_estado = $1) AND ($2::text IS NULL OR p.modalidad_transporte = $2)
       ORDER BY p.nombre_parada`, [idEstado, modalidad]);

    const { rows: rutas } = await query(`
      SELECT r.nombre_ruta AS ruta, e.nombre_estado AS estado,
             string_agg(DISTINCT v.nombre_via || ' (' || v.estado_transitabilidad || ')', ', ') AS vias_afectadas
        FROM comprende c
        JOIN via v  ON v.id_via = c.id_via
        JOIN ruta r ON (r.id_estado, r.id_municipio, r.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
        JOIN estado e ON e.id_estado = r.id_estado
       WHERE v.estado_transitabilidad <> 'abierta'
         AND ($1::int IS NULL OR r.id_estado = $1) AND ($2::text IS NULL OR v.tipo_de_infraestructura = $2)
       GROUP BY r.nombre_ruta, e.nombre_estado
       ORDER BY r.nombre_ruta`, [idEstado, tipo]);

    const totalVias = vias.reduce((s, r) => s + r.vias, 0);
    const abiertas = vias.find((r) => r.transitabilidad === 'abierta')?.vias ?? 0;
    return {
      ...cabecera(def, user, [await nombreEstado(idEstado), tipo && `Tipo de vía: ${tipo}`, modalidad && `Modalidad: ${modalidad}`]),
      kpis: [
        { label: 'Vías', value: totalVias },
        { label: 'Vías abiertas', value: `${pct(abiertas, totalVias)} %` },
        { label: 'Paradas que no pueden ser trasbordo', value: noAptas.length },
        { label: 'Rutas afectadas', value: rutas.length },
      ],
      secciones: [
        seccion('Vías por estado de transitabilidad', [['transitabilidad', 'Transitabilidad'], ['vias', 'Vías'], ['nombres', 'Vías']], vias),
        seccion('Paradas por estado', [['estado_parada', 'Estado'], ['paradas', 'Paradas'], ['no_aptas_trasbordo', 'No aptas para trasbordo']], paradas),
        seccion('Paradas que no pueden ofrecerse como trasbordo', [['codigo', 'Código'], ['parada', 'Parada'], ['modalidad', 'Modalidad'],
          ['vias_cerradas', 'Vías con cierre total']], noAptas),
        seccion('Rutas que recorren vías con cierre', [['ruta', 'Ruta'], ['estado', 'Estado'], ['vias_afectadas', 'Vías afectadas']], rutas),
      ],
    };
  },

  // RI-06 Demanda de servicios en ruta
  async 'RI-06'(p, user, def) {
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const categoria = textoOpcional(p.categoria);
    const { desde, hasta } = leerFechas(p);
    const { rows } = await query(`
      SELECT h.nombre_hito AS hito, e.nombre_estado AS estado,
             COUNT(DISTINCT ca.codigo_verificacion)::int AS emitidas,
             COUNT(DISTINCT ca.codigo_verificacion) FILTER (WHERE ca.estado_credencial = 'canjeado')::int AS canjeadas,
             COALESCE(SUM(ca.nro_beneficiarios), 0)::int AS beneficiarios,
             COALESCE(SUM(ca.monto_abonado), 0)::numeric(12,2) AS monto_total,
             (SELECT COUNT(*)::int FROM engloba eg JOIN experiencia_promocional x ON x.id_exper_promo = eg.id_exper_promo
               WHERE (eg.id_estado, eg.id_municipio, eg.id_parroquia, eg.id_hito) = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                 AND fn_lilian_estado_experiencia(x.fecha_activacion, x.fecha_vencimiento) = 'vigente') AS experiencias_vigentes
        FROM accede_a a
        JOIN credencial_de_acceso ca ON ca.codigo_verificacion = a.codigo_verificacion
        JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito) = (a.id_estado, a.id_municipio, a.id_parroquia, a.id_hito)
        ${JOIN_TERRITORIO_HITO}
       WHERE ca.fecha_hora_visita >= $1::date AND ca.fecha_hora_visita < $2::date + 1
         AND ($3::int IS NULL OR h.id_estado = $3)
         AND ($4::text IS NULL OR EXISTS (SELECT 1 FROM hito_categoria hc
               WHERE (hc.id_estado, hc.id_municipio, hc.id_parroquia, hc.id_hito)
                   = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito) AND hc.categoria_hito = $4))
       GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito, e.nombre_estado
       ORDER BY emitidas DESC, monto_total DESC`, [desde, hasta, idEstado, categoria]);

    const sum = (k) => rows.reduce((s, r) => s + Number(r[k]), 0);
    return {
      ...cabecera(def, user, [await nombreEstado(idEstado), `Visitas del ${desde} al ${hasta}`, categoria && `Categoría: ${categoria}`]),
      kpis: [
        { label: 'Hitos con demanda', value: rows.length },
        { label: 'Credenciales emitidas', value: sum('emitidas') },
        { label: 'Canjeadas', value: sum('canjeadas') },
        { label: 'Monto total (Bs)', value: sum('monto_total').toFixed(2) },
      ],
      secciones: [
        seccion('Demanda por hito o servicio', [['hito', 'Hito o servicio'], ['estado', 'Estado'], ['emitidas', 'Emitidas'],
          ['canjeadas', 'Canjeadas'], ['beneficiarios', 'Beneficiarios'], ['monto_total', 'Monto (Bs)'],
          ['experiencias_vigentes', 'Experiencias vigentes que lo incluyen']], rows,
        'El monto de una credencial que da acceso a varios hitos se suma en cada uno de ellos.'),
      ],
    };
  },

  // RI-07 Percepción de seguridad
  async 'RI-07'(p, user, def) {
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const umbral = p.umbral ? Number(p.umbral) : 3;
    if (!(umbral > 0 && umbral <= 5)) throw badRequest('El umbral debe estar entre 1 y 5.');
    const sinVigilancia = `NOT EXISTS (SELECT 1 FROM parada_instalaciones pi
                                        WHERE pi.codigo_oficial = ca.codigo_oficial AND pi.instalaciones = 'vigilancia')
                        OR NOT EXISTS (SELECT 1 FROM parada_instalaciones pi
                                        WHERE pi.codigo_oficial = ca.codigo_oficial AND pi.instalaciones = 'iluminación')`;

    const { rows: hitos } = await query(`
      SELECT h.nombre_hito AS nombre, e.nombre_estado AS estado,
             ROUND(AVG(ev.seguridad_percibida)::numeric, 1) AS seguridad, COUNT(*)::int AS evaluaciones,
             (SELECT COUNT(*)::int FROM incidencia i
               WHERE (i.id_estado, i.id_municipio, i.id_parroquia, i.id_hito) = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                 AND i.estado_incidencia IN ('activo', 'vencido')) AS incidencias_activas,
             (SELECT COUNT(*)::int FROM cercana_a ca
               WHERE (ca.id_estado, ca.id_municipio, ca.id_parroquia, ca.id_hito) = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                 AND (${sinVigilancia})) AS paradas_sin_vigilancia_o_luz
        FROM evaluacion ev
        JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                     = (ev.id_estado_hito, ev.id_municipio_hito, ev.id_parroquia, ev.id_hito)
        JOIN estado e ON e.id_estado = h.id_estado
       WHERE ($1::int IS NULL OR h.id_estado = $1)
       GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito, e.nombre_estado
      HAVING AVG(ev.seguridad_percibida) < $2
       ORDER BY seguridad, evaluaciones DESC`, [idEstado, umbral]);

    const { rows: rutas } = await query(`
      SELECT r.nombre_ruta AS nombre, e.nombre_estado AS estado,
             ROUND(AVG(ev.seguridad_percibida)::numeric, 1) AS seguridad, COUNT(*)::int AS evaluaciones,
             (SELECT COUNT(*)::int FROM incidencia i
               WHERE i.estado_incidencia IN ('activo', 'vencido')
                 AND (EXISTS (SELECT 1 FROM incluye inc
                               WHERE (inc.id_estado_ruta, inc.id_municipio_ruta, inc.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)
                                 AND (inc.id_estado_hito, inc.id_municipio_hito, inc.id_parroquia, inc.id_hito)
                                   = (i.id_estado, i.id_municipio, i.id_parroquia, i.id_hito))
                      OR EXISTS (SELECT 1 FROM comprende co
                                  WHERE (co.id_estado, co.id_municipio, co.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)
                                    AND co.id_via = i.id_via))) AS incidencias_activas,
             (SELECT COUNT(DISTINCT ca.codigo_oficial)::int FROM cercana_a ca
                JOIN incluye inc ON (inc.id_estado_hito, inc.id_municipio_hito, inc.id_parroquia, inc.id_hito)
                                  = (ca.id_estado, ca.id_municipio, ca.id_parroquia, ca.id_hito)
               WHERE (inc.id_estado_ruta, inc.id_municipio_ruta, inc.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)
                 AND (${sinVigilancia})) AS paradas_sin_vigilancia_o_luz
        FROM evaluacion ev
        JOIN ruta r ON (r.id_estado, r.id_municipio, r.id_ruta) = (ev.id_estado_ruta, ev.id_municipio_ruta, ev.id_ruta)
        JOIN estado e ON e.id_estado = r.id_estado
       WHERE ($1::int IS NULL OR r.id_estado = $1)
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta, r.nombre_ruta, e.nombre_estado
      HAVING AVG(ev.seguridad_percibida) < $2
       ORDER BY seguridad, evaluaciones DESC`, [idEstado, umbral]);

    const columnas = [['nombre', 'Nombre'], ['estado', 'Estado'], ['seguridad', 'Seguridad promedio (1-5)'], ['evaluaciones', 'Evaluaciones'],
      ['incidencias_activas', 'Incidencias activas'], ['paradas_sin_vigilancia_o_luz', 'Paradas cercanas sin vigilancia o iluminación']];
    return {
      ...cabecera(def, user, [await nombreEstado(idEstado), `Umbral: menos de ${umbral}`]),
      kpis: [
        { label: 'Rutas bajo el umbral', value: rutas.length },
        { label: 'Hitos bajo el umbral', value: hitos.length },
        { label: 'Incidencias activas en ellos', value: [...rutas, ...hitos].reduce((s, r) => s + r.incidencias_activas, 0) },
        { label: 'Umbral', value: umbral },
      ],
      secciones: [
        seccion('Rutas con baja seguridad percibida', columnas, rutas),
        seccion('Hitos con baja seguridad percibida', columnas, hitos),
      ],
    };
  },

  // RI-08 Accesibilidad e inclusión
  async 'RI-08'(p, user, def) {
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const { rows: niveles } = await query(`
      SELECT lower(p.accesibilidad_parada) AS accesibilidad, COUNT(*)::int AS paradas
        FROM parada_trasbordo p
       WHERE ($1::int IS NULL OR p.id_estado = $1)
       GROUP BY 1 ORDER BY paradas DESC, 1`, [idEstado]);
    const totalParadas = niveles.reduce((s, r) => s + r.paradas, 0);
    niveles.forEach((r) => { r.porcentaje = `${pct(r.paradas, totalParadas)} %`; });
    const paradasAccesibles = niveles.filter((r) => r.accesibilidad !== 'ninguna').reduce((s, r) => s + r.paradas, 0);

    const { rows: rutas } = await query(`
      SELECT r.nombre_ruta AS ruta, e.nombre_estado AS estado, COUNT(*)::int AS vias,
             bool_and(EXISTS (SELECT 1 FROM via_modos_de_recorrido m
                               WHERE m.id_via = c.id_via AND m.modos_de_recorrido = 'vehículo adaptado')) AS apta
        FROM comprende c
        JOIN ruta r   ON (r.id_estado, r.id_municipio, r.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
        JOIN estado e ON e.id_estado = r.id_estado
       WHERE ($1::int IS NULL OR r.id_estado = $1)
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta, r.nombre_ruta, e.nombre_estado
       ORDER BY apta DESC, r.nombre_ruta`, [idEstado]);
    rutas.forEach((r) => { r.apta = r.apta ? 'sí' : 'no'; });
    const rutasAptas = rutas.filter((r) => r.apta === 'sí').length;

    const { rows: [vis] } = await query(`
      SELECT COUNT(DISTINCT v.id_visitante) FILTER (WHERE lower(v.accesibilidad_visitante) <> 'ninguna')::int AS con_requerimiento,
             COUNT(DISTINCT v.id_visitante)::int AS total
        FROM visitante v
        JOIN completa c ON c.id_visitante = v.id_visitante
       WHERE ($1::int IS NULL OR c.id_estado = $1)`, [idEstado]);
    const { rows: requerimientos } = await query(`
      SELECT lower(v.accesibilidad_visitante) AS requerimiento, COUNT(DISTINCT v.id_visitante)::int AS visitantes
        FROM visitante v
        JOIN completa c ON c.id_visitante = v.id_visitante
       WHERE lower(v.accesibilidad_visitante) <> 'ninguna' AND ($1::int IS NULL OR c.id_estado = $1)
       GROUP BY 1 ORDER BY visitantes DESC`, [idEstado]);

    const pctDemanda = pct(vis.con_requerimiento, vis.total);
    const pctOferta = pct(rutasAptas, rutas.length);
    return {
      ...cabecera(def, user, [await nombreEstado(idEstado)]),
      kpis: [
        { label: 'Paradas con alguna accesibilidad', value: `${pct(paradasAccesibles, totalParadas)} %` },
        { label: 'Rutas aptas para vehículo adaptado', value: `${rutasAptas} de ${rutas.length}` },
        { label: 'Visitantes con requerimiento que hicieron recorridos', value: `${vis.con_requerimiento} (${pctDemanda} %)` },
        { label: 'Brecha (demanda − oferta)', value: `${Math.round((pctDemanda - pctOferta) * 10) / 10} puntos` },
      ],
      secciones: [
        seccion('Paradas por nivel de accesibilidad', [['accesibilidad', 'Accesibilidad'], ['paradas', 'Paradas'], ['porcentaje', '%']], niveles),
        seccion('Rutas y su aptitud para vehículo adaptado', [['ruta', 'Ruta'], ['estado', 'Estado'], ['vias', 'Vías que recorre'],
          ['apta', 'Todas sus vías admiten vehículo adaptado']], rutas),
        seccion('Visitantes con requerimientos que hicieron recorridos', [['requerimiento', 'Requerimiento'], ['visitantes', 'Visitantes']], requerimientos,
          'La brecha compara el porcentaje de visitantes con requerimientos con el porcentaje de rutas aptas.'),
      ],
    };
  },

  // RI-09 Perfil del visitante
  async 'RI-09'(p, user, def) {
    const idEstado = enteroOpcional(p.id_estado, 'id_estado');
    const { desde, hasta } = leerFechas(p);
    const base = `
      FROM pasa_por pp
      JOIN visitante v ON v.id_visitante = pp.id_visitante
     WHERE pp.fecha_hora_paso >= $1::date AND pp.fecha_hora_paso < $2::date + 1
       AND ($3::int IS NULL OR pp.id_estado = $3)`;
    const params = [desde, hasta, idEstado];
    const { rows: paises } = await query(`
      SELECT v.pais_de_origen AS pais, COUNT(DISTINCT v.id_visitante)::int AS visitantes ${base}
       GROUP BY 1 ORDER BY visitantes DESC, 1`, params);
    const { rows: idiomas } = await query(`
      SELECT v.idioma_nativo AS idioma, COUNT(DISTINCT v.id_visitante)::int AS visitantes ${base}
       GROUP BY 1 ORDER BY visitantes DESC, 1`, params);
    const { rows: serie } = await query(`
      SELECT to_char(date_trunc('month', pp.fecha_hora_paso), 'YYYY-MM') AS mes,
             COUNT(DISTINCT v.id_visitante)::int AS visitantes,
             COUNT(DISTINCT v.id_visitante) FILTER (WHERE v.pais_de_origen <> 'Venezuela')::int AS internacionales ${base}
       GROUP BY 1 ORDER BY 1`, params);
    const { rows: [tot] } = await query(`
      SELECT COUNT(DISTINCT v.id_visitante)::int AS total,
             COUNT(DISTINCT v.id_visitante) FILTER (WHERE v.pais_de_origen <> 'Venezuela')::int AS internacionales ${base}`, params);

    const conPct = (filas) => filas.map((r) => ({ ...r, porcentaje: `${pct(r.visitantes, tot.total)} %` }));
    return {
      ...cabecera(def, user, [await nombreEstado(idEstado), `Del ${desde} al ${hasta}`]),
      kpis: [
        { label: 'Visitantes', value: tot.total },
        { label: 'Internacionales', value: `${pct(tot.internacionales, tot.total)} %` },
        { label: 'Países de origen', value: paises.length },
        { label: 'Idiomas', value: idiomas.length },
      ],
      secciones: [
        seccion('Visitantes por país de origen', [['pais', 'País'], ['visitantes', 'Visitantes'], ['porcentaje', '%']], conPct(paises)),
        seccion('Visitantes por idioma nativo', [['idioma', 'Idioma'], ['visitantes', 'Visitantes'], ['porcentaje', '%']], conPct(idiomas)),
        seccion('Evolución mensual', [['mes', 'Mes'], ['visitantes', 'Visitantes'], ['internacionales', 'Internacionales']], serie),
      ],
    };
  },

  // -------------------------------------------------------------------------
  // Reportes del administrador
  // -------------------------------------------------------------------------

  // RA-01 Panel general de la plataforma
  async 'RA-01'(p, user, def) {
    const { desde, hasta } = leerFechas(p);
    const { rows: cuentas } = await query(`
      SELECT rol, estado_cuenta, COUNT(*)::int AS cuentas
        FROM seguridad.fn_listar_cuentas_usuario(NULL, NULL, NULL)
       GROUP BY 1, 2 ORDER BY 1, 2`);
    const { rows: [t] } = await query(`
      SELECT (SELECT COUNT(*) FROM hito)::int                AS hitos,
             (SELECT COUNT(*) FROM ruta_fija)::int           AS rutas_fijas,
             (SELECT COUNT(*) FROM ruta_dinamica)::int       AS rutas_dinamicas,
             (SELECT COUNT(*) FROM parada_trasbordo)::int    AS paradas,
             (SELECT COUNT(*) FROM via)::int                 AS vias,
             (SELECT COUNT(*) FROM experiencia_promocional x
               WHERE fn_lilian_estado_experiencia(x.fecha_activacion, x.fecha_vencimiento) = 'vigente')::int AS experiencias_vigentes,
             (SELECT COUNT(*) FROM credencial_de_acceso
               WHERE fecha_hora_visita >= $1::date AND fecha_hora_visita < $2::date + 1)::int AS credenciales_periodo,
             (SELECT COUNT(*) FROM incidencia WHERE estado_incidencia IN ('activo', 'vencido'))::int AS incidencias_activas,
             (SELECT COUNT(*) FROM evaluacion WHERE fecha_emision BETWEEN $1::date AND $2::date)::int AS evaluaciones_periodo`,
    [desde, hasta]);

    const totales = [
      ['Hitos', t.hitos], ['Rutas fijas', t.rutas_fijas], ['Rutas dinámicas', t.rutas_dinamicas], ['Vías', t.vias],
      ['Paradas de trasbordo', t.paradas], ['Experiencias vigentes', t.experiencias_vigentes],
      ['Credenciales del período', t.credenciales_periodo], ['Incidencias activas o vencidas', t.incidencias_activas],
      ['Evaluaciones del período', t.evaluaciones_periodo],
    ].map(([indicador, valor]) => ({ indicador, valor }));

    return {
      ...cabecera(def, user, [`Del ${desde} al ${hasta}`]),
      kpis: [
        { label: 'Cuentas', value: cuentas.reduce((s, r) => s + r.cuentas, 0) },
        { label: 'Hitos', value: t.hitos },
        { label: 'Rutas', value: t.rutas_fijas + t.rutas_dinamicas },
        { label: 'Incidencias activas', value: t.incidencias_activas },
      ],
      secciones: [
        seccion('Cuentas por rol y estado', [['rol', 'Rol'], ['estado_cuenta', 'Estado'], ['cuentas', 'Cuentas']], cuentas),
        seccion('Totales del catálogo y de la operación', [['indicador', 'Indicador'], ['valor', 'Valor']], totales),
      ],
    };
  },

  // RA-02 Auditoría de calidad del catálogo
  async 'RA-02'(p, user, def) {
    const tipo = textoOpcional(p.tipo_hallazgo);
    const { rows } = await query(`
      SELECT * FROM (
        SELECT 'Hito sin anclaje de realidad aumentada' AS hallazgo, h.nombre_hito AS elemento, e.nombre_estado AS detalle
          FROM hito h JOIN estado e ON e.id_estado = h.id_estado
         WHERE NOT EXISTS (SELECT 1 FROM punto_de_anclaje pa
                            WHERE (pa.id_estado, pa.id_municipio, pa.id_parroquia, pa.id_hito) = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito))
        UNION ALL
        SELECT 'Hito sin horario', h.nombre_hito, 'No es de libre acceso y no tiene horario'
          FROM hito h WHERE NOT h.es_libre_acceso AND (h.hora_apertura_hito IS NULL OR h.horario_cierre_hito IS NULL)
        UNION ALL
        SELECT 'Hito sin categoría', h.nombre_hito, e.nombre_estado
          FROM hito h JOIN estado e ON e.id_estado = h.id_estado
         WHERE NOT EXISTS (SELECT 1 FROM hito_categoria hc
                            WHERE (hc.id_estado, hc.id_municipio, hc.id_parroquia, hc.id_hito) = (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito))
        UNION ALL
        SELECT 'Ruta fija sin guía', r.nombre_ruta, 'Ningún guía la encabeza'
          FROM ruta_fija rf JOIN ruta r ON (r.id_estado, r.id_municipio, r.id_ruta) = (rf.id_estado, rf.id_municipio, rf.id_ruta)
         WHERE NOT EXISTS (SELECT 1 FROM encabeza en WHERE (en.id_estado, en.id_municipio, en.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta))
        UNION ALL
        SELECT 'Ruta con menos de 2 hitos', r.nombre_ruta,
               (SELECT COUNT(*) FROM incluye i WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)) || ' hito(s)'
          FROM ruta r
         WHERE (SELECT COUNT(*) FROM incluye i WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)) < 2
        UNION ALL
        SELECT 'Parada sin vía', pt.nombre_parada, pt.codigo_oficial
          FROM parada_trasbordo pt
         WHERE NOT EXISTS (SELECT 1 FROM se_ubica_en s WHERE s.codigo_oficial = pt.codigo_oficial)
        UNION ALL
        SELECT 'Vía sin conexiones', v.nombre_via, v.estado_transitabilidad
          FROM via v
         WHERE NOT EXISTS (SELECT 1 FROM conecta c WHERE v.id_via IN (c.id_via_anterior, c.id_via_siguiente))
        UNION ALL
        SELECT 'Experiencia con hitos fuera de su ruta', x.titulo_exper_promo, fn_lilian_hitos_fuera_de_ruta(x.id_exper_promo)
          FROM experiencia_promocional x
         WHERE fn_lilian_hitos_fuera_de_ruta(x.id_exper_promo) IS NOT NULL
      ) AS hallazgos
      WHERE ($1::text IS NULL OR hallazgo = $1)
      ORDER BY hallazgo, elemento`, [tipo]);

    const resumen = Object.entries(rows.reduce((acc, r) => ({ ...acc, [r.hallazgo]: (acc[r.hallazgo] ?? 0) + 1 }), {}))
      .map(([hallazgo, cantidad]) => ({ hallazgo, cantidad }));
    return {
      ...cabecera(def, user, [tipo && `Hallazgo: ${tipo}`]),
      kpis: [
        { label: 'Hallazgos', value: rows.length },
        { label: 'Tipos de hallazgo', value: resumen.length },
      ],
      secciones: [
        seccion('Resumen por tipo de hallazgo', [['hallazgo', 'Hallazgo'], ['cantidad', 'Cantidad']], resumen),
        seccion('Detalle', [['hallazgo', 'Hallazgo'], ['elemento', 'Elemento'], ['detalle', 'Detalle']], rows),
      ],
    };
  },

  // RA-03 Crecimiento y actividad por rol
  async 'RA-03'(p, user, def) {
    const { desde, hasta } = leerFechas(p);
    const rol = textoOpcional(p.rol);
    const { rows: altas } = await query(`
      SELECT to_char(date_trunc('month', fecha_registro), 'YYYY-MM') AS mes, rol, COUNT(*)::int AS altas
        FROM seguridad.fn_listar_cuentas_usuario(NULL, NULL, NULL)
       WHERE fecha_registro >= $1::date AND fecha_registro < $2::date + 1 AND ($3::text IS NULL OR rol = $3)
       GROUP BY 1, 2 ORDER BY 1, 2`, [desde, hasta, rol]);
    const { rows: pendientes } = await query(`
      SELECT nombre_mostrar AS cuenta, rol, to_char(fecha_registro, 'YYYY-MM-DD') AS solicitada,
             (CURRENT_DATE - fecha_registro::date) AS dias_esperando
        FROM seguridad.fn_listar_cuentas_usuario(NULL, NULL, NULL)
       WHERE estado_cuenta = 'Pendiente' AND ($1::text IS NULL OR rol = $1)
       ORDER BY dias_esperando DESC`, [rol]);
    const { rows: inactivas } = await query(`
      SELECT nombre_mostrar AS cuenta, rol, COALESCE(to_char(ultimo_acceso, 'YYYY-MM-DD'), 'nunca') AS ultimo_acceso
        FROM seguridad.fn_listar_cuentas_usuario(NULL, NULL, NULL)
       WHERE estado_cuenta = 'Activa'
         AND (ultimo_acceso IS NULL OR ultimo_acceso < NOW() - INTERVAL '90 days')
         AND ($1::text IS NULL OR rol = $1)
       ORDER BY ultimo_acceso NULLS FIRST, cuenta`, [rol]);

    return {
      ...cabecera(def, user, [`Altas del ${desde} al ${hasta}`, rol && `Rol: ${rol}`]),
      kpis: [
        { label: 'Altas en el período', value: altas.reduce((s, r) => s + r.altas, 0) },
        { label: 'Solicitudes pendientes', value: pendientes.length },
        { label: 'Cuentas sin actividad en 90 días', value: inactivas.length },
      ],
      secciones: [
        seccion('Altas por mes y rol', [['mes', 'Mes'], ['rol', 'Rol'], ['altas', 'Altas']], altas),
        seccion('Solicitudes pendientes', [['cuenta', 'Cuenta'], ['rol', 'Rol'], ['solicitada', 'Solicitada'], ['dias_esperando', 'Días esperando']], pendientes),
        seccion('Cuentas sin actividad en 90 días', [['cuenta', 'Cuenta'], ['rol', 'Rol'], ['ultimo_acceso', 'Último acceso']], inactivas),
      ],
    };
  },
};

// ---------------------------------------------------------------------------
// Punto de entrada
// ---------------------------------------------------------------------------
function definicion(codigo, rol) {
  const def = CATALOGO_REPORTES_GESTION.find((r) => r.codigo === codigo);
  if (!def) throw new AppError(404, `El reporte ${codigo} no existe.`, { code: 'NO_ENCONTRADO' });
  if (!ROLES_POR_GRUPO[def.grupo].includes(rol)) {
    throw new AppError(403, 'Tu rol no tiene acceso a este reporte.', { code: 'SIN_PERMISO' });
  }
  return def;
}

export function catalogoParaRol(rol) {
  return CATALOGO_REPORTES_GESTION.filter((r) => ROLES_POR_GRUPO[r.grupo].includes(rol));
}

export async function generarReporte(codigo, params, user) {
  const cod = String(codigo ?? '').trim().toUpperCase();
  const def = definicion(cod, user?.rol);
  return REPORTES[cod](params ?? {}, user, def);
}

// La plantilla "reporte-gestion" de jsreport sirve para los 12 reportes.
export async function generarReportePdf(codigo, params, user) {
  const datos = await generarReporte(codigo, params, user);
  const { buffer, contentType } = await renderReport('reporte-gestion', datos);
  return { buffer, contentType: contentType ?? 'application/pdf', filename: `${datos.meta.codigo}.pdf` };
}