// Servicio de Reportes Estratégicos RG-01..05 (Guía) y RC-01..05 (Comercio Aliado) | Autor: Andrés E. Gil B. (Equipo 9)
import { query } from '../config/db.js';
import { createHttpError } from '../utils/httpError.js';
import { renderReport } from './report.service.js';

export const CATALOGO_REPORTES_ANDRES = [
  {
    codigo: 'RG-01',
    rol: 'guia',
    titulo: 'Agenda de experiencias y cupos',
    descripcion: 'Ocupación, próxima visita y credenciales emitidas sin canjear por experiencia dirigida.',
    parametros: ['desde', 'hasta', 'estado'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RG-02',
    rol: 'guia',
    titulo: 'Desempeño de mis rutas',
    descripcion: 'Recorridos completados, duración real promedio vs. estimada, calificación y seguridad.',
    parametros: ['desde', 'hasta', 'id_ruta'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RG-03',
    rol: 'guia',
    titulo: 'Ingresos por credenciales validadas',
    descripcion: 'Detalle de canjes validados por el guía con beneficiarios, montos y resumen mensual.',
    parametros: ['desde', 'hasta'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RG-04',
    rol: 'guia',
    titulo: 'Incidencias activas en mis rutas',
    descripcion: 'Alertas en hitos o vías que forman parte de las rutas encabezadas por el guía.',
    parametros: ['severidad', 'id_ruta'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RG-05',
    rol: 'guia',
    titulo: 'Perfil de los visitantes de mis rutas',
    descripcion: 'Distribución por país de origen, idioma nativo y accesibilidad en recorridos de mis rutas.',
    parametros: ['desde', 'hasta', 'id_ruta'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RC-01',
    rol: 'comercio_aliado',
    titulo: 'Rendimiento de experiencias promocionales',
    descripcion: 'Ventas, ocupación, ingresos brutos, descuentos otorgados y tasas de canje y cancelación.',
    parametros: ['desde', 'hasta', 'estado'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RC-02',
    rol: 'comercio_aliado',
    titulo: 'Conciliación de canjes',
    descripcion: 'Canjes con documento enmascarado, subtotales diarios y cuenta bancaria destino.',
    parametros: ['desde', 'hasta'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RC-03',
    rol: 'comercio_aliado',
    titulo: 'Tráfico de visitantes en mis rutas',
    descripcion: 'Matriz de calor día × franja horaria de pasos y Top 5 hitos por afluencia.',
    parametros: ['desde', 'hasta', 'id_ruta'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RC-04',
    rol: 'comercio_aliado',
    titulo: 'Perfil del cliente',
    descripcion: 'País, idioma, tamaño promedio de grupo y porcentaje de clientes nacionales vs. extranjeros.',
    parametros: ['desde', 'hasta'],
    autor: 'Andrés E. Gil B.',
  },
  {
    codigo: 'RC-05',
    rol: 'comercio_aliado',
    titulo: 'Alertas de vencimiento y cupo',
    descripcion: 'Semáforo de vencimiento próximo y nivel de ocupación de experiencias promocionales.',
    parametros: ['ventana_dias', 'umbral_ocupacion'],
    autor: 'Andrés E. Gil B.',
  },
];

export function maskDocument(tipo, nro) {
  const docStr = String(nro ?? '').trim();
  const visible = docStr.length > 4 ? docStr.slice(-4) : docStr;
  const masked = `${'*'.repeat(Math.max(4, docStr.length - 4))}${visible}`;
  return tipo ? `${tipo} ${masked}` : masked;
}

export function calcularSemaforoCupo({
  diasRestantes,
  ocupacionPct,
  cupoDisponible,
  ventanaDias = 30,
  umbralOcupacion = 80,
}) {
  if (diasRestantes <= 7 || cupoDisponible <= 2 || ocupacionPct >= 90) {
    return 'Rojo';
  }
  if (diasRestantes <= ventanaDias || ocupacionPct >= umbralOcupacion) {
    return 'Amarillo';
  }
  return 'Verde';
}

export function getCatalogoForRole(rol) {
  if (rol === 'administrador') return [...CATALOGO_REPORTES_ANDRES];
  if (rol === 'guia') return CATALOGO_REPORTES_ANDRES.filter((r) => r.rol === 'guia');
  if (rol === 'comercio_aliado') {
    return CATALOGO_REPORTES_ANDRES.filter((r) => r.rol === 'comercio_aliado');
  }
  return [];
}

export function assertRoleCanAccessReport(codigo, rol) {
  const def = CATALOGO_REPORTES_ANDRES.find((r) => r.codigo === codigo);
  if (!def) {
    throw createHttpError(404, `El reporte "${codigo}" no existe en el catálogo.`);
  }
  if (rol !== 'administrador' && def.rol !== rol) {
    throw createHttpError(
      403,
      `No tienes permisos para acceder al reporte ${codigo} (exclusivo para ${def.rol}).`
    );
  }
  return def;
}

function buildMeta(def, params, user) {
  const parts = [];
  if (params.desde) parts.push(`Desde ${params.desde}`);
  if (params.hasta) parts.push(`Hasta ${params.hasta}`);
  if (params.estado && params.estado !== 'Todas') parts.push(`Estado: ${params.estado}`);
  if (params.severidad && params.severidad !== 'Todas') parts.push(`Severidad: ${params.severidad}`);
  if (params.ventana_dias) parts.push(`Ventana: ${params.ventana_dias} días`);
  if (params.umbral_ocupacion) parts.push(`Umbral: ${params.umbral_ocupacion}%`);

  return {
    meta: {
      codigo: def.codigo,
      titulo: def.titulo,
      rol: def.rol === 'guia' ? 'Guía Turístico' : 'Comercio Aliado',
      generado_en: new Date().toISOString().slice(0, 16).replace('T', ' '),
      actor: user?.nombre ?? 'Administrador',
    },
    filtros: {
      resumen: parts.length ? parts.join(' · ') : 'Todos los registros disponibles',
    },
  };
}

function buildDistribucion(rows, field) {
  const total = rows.reduce((acc, r) => acc + Number(r.cantidad ?? 0), 0);
  const grouped = new Map();
  for (const row of rows) {
    const key = row[field] ?? 'Sin especificar';
    grouped.set(key, (grouped.get(key) ?? 0) + Number(row.cantidad ?? 0));
  }
  return Array.from(grouped.entries())
    .map(([categoria, cantidad]) => ({
      categoria,
      cantidad,
      porcentaje: total > 0 ? Math.round((cantidad * 100) / total) : 0,
    }))
    .sort((a, b) => b.cantidad - a.cantidad);
}

function resolveGuiaFilter(params, user) {
  if (user.rol === 'guia') return user.id_guia;
  return params.id_guia ? Number(params.id_guia) : null;
}

function resolveComercioFilter(params, user) {
  if (user.rol === 'comercio_aliado') return user.rif_comercio_aliado;
  return params.rif_comercio_aliado ? String(params.rif_comercio_aliado).trim() : null;
}

const REPORT_HANDLERS = {
  async 'RG-01'(params, user, def) {
    const idGuia = resolveGuiaFilter(params, user);
    const conds = ['($1::INTEGER IS NULL OR ex.id_guia = $1)'];
    const sqlParams = [idGuia];

    if (params.desde) {
      sqlParams.push(params.desde);
      conds.push(`ex.fecha_vencimiento >= $${sqlParams.length}::DATE`);
    }
    if (params.hasta) {
      sqlParams.push(params.hasta);
      conds.push(`ex.fecha_activacion <= $${sqlParams.length}::DATE`);
    }
    if (params.estado && params.estado !== 'Todas') {
      sqlParams.push(params.estado);
      conds.push(`(
        CASE
          WHEN CURRENT_DATE < ex.fecha_activacion THEN 'Por activar'
          WHEN CURRENT_DATE > ex.fecha_vencimiento THEN 'Vencida'
          ELSE 'Vigente'
        END
      ) = $${sqlParams.length}`);
    }

    const { rows } = await query(
      `SELECT
         ex.id_exper_promo,
         ex.titulo_exper_promo,
         ex.fecha_activacion::TEXT AS fecha_activacion,
         ex.fecha_vencimiento::TEXT AS fecha_vencimiento,
         ex.cupo_maximo,
         r.nombre_ruta,
         co.razon_social AS comercio,
         CASE
           WHEN CURRENT_DATE < ex.fecha_activacion THEN 'Por activar'
           WHEN CURRENT_DATE > ex.fecha_vencimiento THEN 'Vencida'
           ELSE 'Vigente'
         END AS estado_calculado,
         COALESCE(SUM(CASE WHEN ca.estado_credencial IN ('emitido','canjeado') THEN ca.nro_beneficiarios ELSE 0 END), 0)::INTEGER AS beneficiarios_vendidos,
         COALESCE(COUNT(*) FILTER (WHERE ca.estado_credencial = 'emitido'), 0)::INTEGER AS emitidas_sin_canjear,
         COALESCE(TO_CHAR(MIN(ca.fecha_hora_visita) FILTER (WHERE ca.estado_credencial = 'emitido'), 'YYYY-MM-DD HH24:MI'), '—') AS proxima_visita
       FROM experiencia_promocional ex
       JOIN ruta r ON (r.id_estado, r.id_municipio, r.id_ruta) = (ex.id_estado, ex.id_municipio, ex.id_ruta)
       JOIN comercio_aliado co ON co.rif_comercio_aliado = ex.rif_comercio_aliado
       LEFT JOIN credencial_de_acceso ca ON ca.id_exper_promo = ex.id_exper_promo
       WHERE ${conds.join(' AND ')}
       GROUP BY ex.id_exper_promo, r.nombre_ruta, co.razon_social
       ORDER BY ex.fecha_vencimiento ASC`,
      sqlParams
    );

    const filas = rows.map((row) => ({
      ...row,
      ocupacion_pct: row.cupo_maximo > 0 ? Math.round((row.beneficiarios_vendidos * 100) / row.cupo_maximo) : 0,
    }));

    const totalVendidos = filas.reduce((a, r) => a + r.beneficiarios_vendidos, 0);
    const totalSinCanjear = filas.reduce((a, r) => a + r.emitidas_sin_canjear, 0);
    const occProm = filas.length ? Math.round(filas.reduce((a, r) => a + r.ocupacion_pct, 0) / filas.length) : 0;

    return {
      ...buildMeta(def, params, user),
      kpis: [
        { label: 'Experiencias', value: filas.length },
        { label: 'Beneficiarios vendidos', value: totalVendidos },
        { label: 'Ocupación promedio', value: `${occProm}%` },
        { label: 'Emitidas sin canjear', value: totalSinCanjear },
      ],
      filas,
    };
  },

  async 'RG-02'(params, user, def) {
    const idGuia = resolveGuiaFilter(params, user);
    const sqlParams = [idGuia, params.desde ?? null, params.hasta ?? null, params.id_ruta ? Number(params.id_ruta) : null];

    const { rows } = await query(
      `SELECT
         r.id_ruta,
         r.nombre_ruta,
         e.nombre_estado,
         m.nombre_municipio,
         r.duracion_estimada,
         COUNT(DISTINCT (c.id_visitante, c.fecha_hora_inicio)) FILTER (
           WHERE c.fecha_hora_fin IS NOT NULL
             AND ($2::DATE IS NULL OR c.fecha_hora_inicio::DATE >= $2::DATE)
             AND ($3::DATE IS NULL OR c.fecha_hora_inicio::DATE <= $3::DATE)
         )::INTEGER AS recorridos_completados,
         COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (c.fecha_hora_fin - c.fecha_hora_inicio)) / 60.0) FILTER (
           WHERE c.fecha_hora_fin IS NOT NULL
             AND ($2::DATE IS NULL OR c.fecha_hora_inicio::DATE >= $2::DATE)
             AND ($3::DATE IS NULL OR c.fecha_hora_inicio::DATE <= $3::DATE)
         ))::INTEGER, 0) AS duracion_real_prom,
         COALESCE(ROUND(AVG(ev.calificacion)::NUMERIC, 1), 0) AS calificacion_prom,
         COALESCE(ROUND(AVG(ev.seguridad_percibida)::NUMERIC, 1), 0) AS seguridad_prom,
         COUNT(DISTINCT ev.codigo_resena)::INTEGER AS total_resenas
       FROM encabeza en
       JOIN ruta r ON (r.id_estado, r.id_municipio, r.id_ruta) = (en.id_estado, en.id_municipio, en.id_ruta)
       JOIN municipio m ON (m.id_estado, m.id_municipio) = (r.id_estado, r.id_municipio)
       JOIN estado e ON e.id_estado = m.id_estado
       LEFT JOIN completa c ON (c.id_estado, c.id_municipio, c.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)
       LEFT JOIN evaluacion ev ON (ev.id_estado_ruta, ev.id_municipio_ruta, ev.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)
       WHERE ($1::INTEGER IS NULL OR en.id_guia = $1)
         AND ($4::INTEGER IS NULL OR r.id_ruta = $4)
       GROUP BY r.id_estado, r.id_municipio, r.id_ruta, r.nombre_ruta, e.nombre_estado, m.nombre_municipio, r.duracion_estimada
       ORDER BY calificacion_prom DESC, recorridos_completados DESC`,
      sqlParams
    );

    const totalRecorridos = rows.reduce((a, r) => a + r.recorridos_completados, 0);
    const totalResenas = rows.reduce((a, r) => a + r.total_resenas, 0);
    const califGlobal = rows.length
      ? (rows.reduce((a, r) => a + Number(r.calificacion_prom), 0) / rows.length).toFixed(1)
      : '0.0';

    return {
      ...buildMeta(def, params, user),
      kpis: [
        { label: 'Rutas encabezadas', value: rows.length },
        { label: 'Recorridos completados', value: totalRecorridos },
        { label: 'Calificación promedio', value: `${califGlobal} / 5` },
        { label: 'Total reseñas', value: totalResenas },
      ],
      filas: rows,
    };
  },

  async 'RG-03'(params, user, def) {
    const idGuia = resolveGuiaFilter(params, user);
    const { rows } = await query(
      `SELECT
         TO_CHAR(ca.fecha_hora_canje, 'YYYY-MM-DD HH24:MI') AS fecha_hora_canje,
         TO_CHAR(ca.fecha_hora_canje, 'YYYY-MM') AS mes,
         ca.codigo_verificacion,
         COALESCE(ex.titulo_exper_promo, 'Servicio directo de guía') AS servicio_o_hito,
         ca.nro_beneficiarios,
         ca.monto_abonado
       FROM credencial_de_acceso ca
       LEFT JOIN experiencia_promocional ex ON ex.id_exper_promo = ca.id_exper_promo
       WHERE ca.estado_credencial = 'canjeado'
         AND ($1::INTEGER IS NULL OR ca.id_guia = $1)
         AND ($2::DATE IS NULL OR ca.fecha_hora_canje::DATE >= $2::DATE)
         AND ($3::DATE IS NULL OR ca.fecha_hora_canje::DATE <= $3::DATE)
       ORDER BY ca.fecha_hora_canje DESC`,
      [idGuia, params.desde ?? null, params.hasta ?? null]
    );

    const mensualMap = new Map();
    for (const r of rows) {
      const curr = mensualMap.get(r.mes) ?? { mes: r.mes, credenciales: 0, beneficiarios: 0, total_monto: 0 };
      curr.credenciales += 1;
      curr.beneficiarios += Number(r.nro_beneficiarios);
      curr.total_monto += Number(r.monto_abonado);
      mensualMap.set(r.mes, curr);
    }

    const resumen_mensual = Array.from(mensualMap.values()).map((m) => ({
      ...m,
      total_monto: m.total_monto.toFixed(2),
    }));
    const ingresoTotal = rows.reduce((a, r) => a + Number(r.monto_abonado), 0);
    const totalBen = rows.reduce((a, r) => a + Number(r.nro_beneficiarios), 0);

    return {
      ...buildMeta(def, params, user),
      kpis: [
        { label: 'Credenciales validadas', value: rows.length },
        { label: 'Total beneficiarios', value: totalBen },
        { label: 'Ingreso total (Bs.)', value: ingresoTotal.toFixed(2) },
        { label: 'Meses con actividad', value: resumen_mensual.length },
      ],
      filas: rows.map((r) => ({ ...r, monto_abonado: Number(r.monto_abonado).toFixed(2) })),
      resumen_mensual,
    };
  },

  async 'RG-04'(params, user, def) {
    const idGuia = resolveGuiaFilter(params, user);
    const { rows } = await query(
      `SELECT DISTINCT
         inc.nro_de_reporte,
         r.nombre_ruta,
         COALESCE(h.nombre_hito, vi.nombre_via) AS nombre_afectado,
         CASE WHEN inc.id_hito IS NOT NULL THEN 'hito' ELSE 'vía' END AS tipo_afectado,
         inc.nivel_de_severidad,
         inc.estado_incidencia,
         inc.narrativa,
         COALESCE(inc.fecha_prorroga, inc.fecha_estimada_resolucion)::TEXT AS fecha_limite
       FROM encabeza en
       JOIN ruta r ON (r.id_estado, r.id_municipio, r.id_ruta) = (en.id_estado, en.id_municipio, en.id_ruta)
       JOIN incidencia inc ON (
         EXISTS (
           SELECT 1 FROM incluye i
           WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)
             AND (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
               = (inc.id_estado, inc.id_municipio, inc.id_parroquia, inc.id_hito)
         )
         OR EXISTS (
           SELECT 1 FROM comprende co
           WHERE (co.id_estado, co.id_municipio, co.id_ruta) = (r.id_estado, r.id_municipio, r.id_ruta)
             AND co.id_via = inc.id_via
         )
       )
       LEFT JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                         = (inc.id_estado, inc.id_municipio, inc.id_parroquia, inc.id_hito)
       LEFT JOIN via vi ON vi.id_via = inc.id_via
       WHERE inc.estado_incidencia IN ('preliminar', 'activo', 'vencido')
         AND ($1::INTEGER IS NULL OR en.id_guia = $1)
         AND ($2::VARCHAR IS NULL OR inc.nivel_de_severidad = $2)
         AND ($3::INTEGER IS NULL OR r.id_ruta = $3)
       ORDER BY inc.nro_de_reporte DESC`,
      [idGuia, params.severidad && params.severidad !== 'Todas' ? params.severidad : null, params.id_ruta ? Number(params.id_ruta) : null]
    );

    const criticas = rows.filter((r) => r.nivel_de_severidad === 'crítico').length;
    const vencidas = rows.filter((r) => r.estado_incidencia === 'vencido').length;

    return {
      ...buildMeta(def, params, user),
      kpis: [
        { label: 'Incidencias abiertas', value: rows.length },
        { label: 'Severidad crítica', value: criticas },
        { label: 'Vencidas', value: vencidas },
        { label: 'Activas / Preliminares', value: rows.length - vencidas },
      ],
      filas: rows,
    };
  },

  async 'RG-05'(params, user, def) {
    const idGuia = resolveGuiaFilter(params, user);
    const { rows } = await query(
      `SELECT DISTINCT
         vt.id_visitante,
         vt.pais_de_origen,
         vt.idioma_nativo,
         vt.accesibilidad_visitante,
         1 AS cantidad
       FROM encabeza en
       JOIN completa c ON (c.id_estado, c.id_municipio, c.id_ruta) = (en.id_estado, en.id_municipio, en.id_ruta)
       JOIN visitante vt ON vt.id_visitante = c.id_visitante
       WHERE ($1::INTEGER IS NULL OR en.id_guia = $1)
         AND ($2::DATE IS NULL OR c.fecha_hora_inicio::DATE >= $2::DATE)
         AND ($3::DATE IS NULL OR c.fecha_hora_inicio::DATE <= $3::DATE)
         AND ($4::INTEGER IS NULL OR en.id_ruta = $4)`,
      [idGuia, params.desde ?? null, params.hasta ?? null, params.id_ruta ? Number(params.id_ruta) : null]
    );

    const por_pais = buildDistribucion(rows, 'pais_de_origen');
    const por_idioma = buildDistribucion(rows, 'idioma_nativo');
    const por_accesibilidad = buildDistribucion(rows, 'accesibilidad_visitante');
    const conReqAcc = rows.filter((r) => String(r.accesibilidad_visitante).toLowerCase() !== 'ninguna').length;

    return {
      ...buildMeta(def, params, user),
      kpis: [
        { label: 'Visitantes únicos', value: rows.length },
        { label: 'Idiomas distintos', value: por_idioma.length },
        { label: 'Con requerimiento de accesibilidad', value: conReqAcc },
      ],
      filas: rows,
      por_pais,
      por_idioma,
      por_accesibilidad,
    };
  },

  async 'RC-01'(params, user, def) {
    const rif = resolveComercioFilter(params, user);
    const { rows } = await query(
      `SELECT
         ex.id_exper_promo,
         ex.titulo_exper_promo,
         ex.precio,
         ex.porcentaje_descuento,
         ex.cupo_maximo,
         CASE
           WHEN CURRENT_DATE < ex.fecha_activacion THEN 'Por activar'
           WHEN CURRENT_DATE > ex.fecha_vencimiento THEN 'Vencida'
           ELSE 'Vigente'
         END AS estado_calculado,
         COUNT(ca.codigo_verificacion)::INTEGER AS credenciales_vendidas,
         COALESCE(SUM(ca.nro_beneficiarios) FILTER (WHERE ca.estado_credencial IN ('emitido','canjeado')), 0)::INTEGER AS beneficiarios,
         COALESCE(SUM(ca.monto_abonado) FILTER (WHERE ca.estado_credencial IN ('emitido','canjeado')), 0) AS ingreso_bruto,
         COUNT(*) FILTER (WHERE ca.estado_credencial = 'canjeado')::INTEGER AS canjeadas,
         COUNT(*) FILTER (WHERE ca.estado_credencial = 'cancelado')::INTEGER AS canceladas,
         COALESCE(ROUND((SELECT AVG(ev.calificacion) FROM evaluacion ev
           WHERE (ev.id_estado_ruta, ev.id_municipio_ruta, ev.id_ruta) = (ex.id_estado, ex.id_municipio, ex.id_ruta))::NUMERIC, 1), 0) AS calificacion_ruta
       FROM experiencia_promocional ex
       LEFT JOIN credencial_de_acceso ca ON ca.id_exper_promo = ex.id_exper_promo
       WHERE ($1::VARCHAR IS NULL OR ex.rif_comercio_aliado = $1)
         AND ($2::DATE IS NULL OR ex.fecha_vencimiento >= $2::DATE)
         AND ($3::DATE IS NULL OR ex.fecha_activacion <= $3::DATE)
       GROUP BY ex.id_exper_promo
       ORDER BY ingreso_bruto DESC`,
      [rif, params.desde ?? null, params.hasta ?? null]
    );

    const filas = rows
      .filter((r) => !params.estado || params.estado === 'Todas' || r.estado_calculado === params.estado)
      .map((r) => {
        const totalCred = r.credenciales_vendidas || 1;
        const pctDesc = Number(r.porcentaje_descuento) || 0;
        const ingreso = Number(r.ingreso_bruto) || 0;
        const descuento = pctDesc > 0 && pctDesc < 100 ? (ingreso * pctDesc) / (100 - pctDesc) : 0;
        return {
          ...r,
          ocupacion_pct: r.cupo_maximo > 0 ? Math.round((r.beneficiarios * 100) / r.cupo_maximo) : 0,
          ingreso_bruto: ingreso.toFixed(2),
          descuento_otorgado: descuento.toFixed(2),
          tasa_canje_pct: r.credenciales_vendidas > 0 ? Math.round((r.canjeadas * 100) / totalCred) : 0,
          tasa_cancelacion_pct: r.credenciales_vendidas > 0 ? Math.round((r.canceladas * 100) / totalCred) : 0,
        };
      });

    const totalBruto = filas.reduce((a, r) => a + Number(r.ingreso_bruto), 0);
    const totalBen = filas.reduce((a, r) => a + r.beneficiarios, 0);

    return {
      ...buildMeta(def, params, user),
      kpis: [
        { label: 'Experiencias', value: filas.length },
        { label: 'Beneficiarios activos', value: totalBen },
        { label: 'Ingreso bruto (Bs.)', value: totalBruto.toFixed(2) },
        { label: 'Descuento otorgado (Bs.)', value: filas.reduce((a, r) => a + Number(r.descuento_otorgado), 0).toFixed(2) },
      ],
      filas,
    };
  },

  async 'RC-02'(params, user, def) {
    const rif = resolveComercioFilter(params, user);
    const [{ rows }, comercioRes] = await Promise.all([
      query(
        `SELECT
           TO_CHAR(ca.fecha_hora_canje, 'YYYY-MM-DD HH24:MI') AS fecha_hora_canje,
           ca.fecha_hora_canje::DATE::TEXT AS fecha,
           ca.codigo_verificacion,
           vt.tipo_doc_visitante,
           vt.nro_doc_visitante,
           COALESCE(ex.titulo_exper_promo, 'Servicio comercial') AS servicio_o_hito,
           ca.nro_beneficiarios,
           ca.monto_abonado,
           co.cuenta_bancaria
         FROM credencial_de_acceso ca
         JOIN visitante vt ON vt.id_visitante = ca.id_visitante
         JOIN comercio_aliado co ON co.rif_comercio_aliado = ca.rif_comercio_aliado
         LEFT JOIN experiencia_promocional ex ON ex.id_exper_promo = ca.id_exper_promo
         WHERE ca.estado_credencial = 'canjeado'
           AND ($1::VARCHAR IS NULL OR ca.rif_comercio_aliado = $1)
           AND ($2::DATE IS NULL OR ca.fecha_hora_canje::DATE >= $2::DATE)
           AND ($3::DATE IS NULL OR ca.fecha_hora_canje::DATE <= $3::DATE)
         ORDER BY ca.fecha_hora_canje DESC`,
        [rif, params.desde ?? null, params.hasta ?? null]
      ),
      rif
        ? query('SELECT cuenta_bancaria FROM comercio_aliado WHERE rif_comercio_aliado = $1', [rif])
        : Promise.resolve({ rows: [] }),
    ]);

    const filas = rows.map((r) => ({
      ...r,
      documento_enmascarado: maskDocument(r.tipo_doc_visitante, r.nro_doc_visitante),
      monto_abonado: Number(r.monto_abonado).toFixed(2),
    }));

    const diasMap = new Map();
    for (const r of rows) {
      const curr = diasMap.get(r.fecha) ?? { fecha: r.fecha, canjes: 0, beneficiarios: 0, subtotal: 0 };
      curr.canjes += 1;
      curr.beneficiarios += Number(r.nro_beneficiarios);
      curr.subtotal += Number(r.monto_abonado);
      diasMap.set(r.fecha, curr);
    }

    const totalPeriodo = rows.reduce((a, r) => a + Number(r.monto_abonado), 0);
    const cuenta_bancaria =
      comercioRes.rows[0]?.cuenta_bancaria ?? rows[0]?.cuenta_bancaria ?? 'Cuenta corporativa verificada';

    return {
      ...buildMeta(def, params, user),
      cuenta_bancaria,
      kpis: [
        { label: 'Canjes conciliados', value: filas.length },
        { label: 'Beneficiarios', value: rows.reduce((a, r) => a + Number(r.nro_beneficiarios), 0) },
        { label: 'Total del período (Bs.)', value: totalPeriodo.toFixed(2) },
        { label: 'Días con abono', value: diasMap.size },
      ],
      filas,
      subtotales_diarios: Array.from(diasMap.values()).map((d) => ({
        ...d,
        subtotal: d.subtotal.toFixed(2),
      })),
    };
  },

  async 'RC-03'(params, user, def) {
    const rif = resolveComercioFilter(params, user);
    const { rows: pasosRows } = await query(
      `SELECT
         EXTRACT(ISODOW FROM pp.fecha_hora_paso)::INTEGER AS dow,
         CASE
           WHEN EXTRACT(HOUR FROM pp.fecha_hora_paso) < 12 THEN 'Mañana (06:00 - 11:59)'
           WHEN EXTRACT(HOUR FROM pp.fecha_hora_paso) < 18 THEN 'Tarde (12:00 - 17:59)'
           ELSE 'Noche (18:00 - 23:59)'
         END AS franja,
         h.nombre_hito,
         m.nombre_municipio || ', ' || e.nombre_estado AS territorio
       FROM experiencia_promocional ex
       JOIN incluye i ON (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (ex.id_estado, ex.id_municipio, ex.id_ruta)
       JOIN pasa_por pp ON (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito)
                         = (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
       JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                    = (pp.id_estado, pp.id_municipio, pp.id_parroquia, pp.id_hito)
       JOIN municipio m ON (m.id_estado, m.id_municipio) = (h.id_estado, h.id_municipio)
       JOIN estado e ON e.id_estado = m.id_estado
       WHERE ($1::VARCHAR IS NULL OR ex.rif_comercio_aliado = $1)
         AND ($2::DATE IS NULL OR pp.fecha_hora_paso::DATE >= $2::DATE)
         AND ($3::DATE IS NULL OR pp.fecha_hora_paso::DATE <= $3::DATE)
         AND ($4::INTEGER IS NULL OR ex.id_ruta = $4)`,
      [rif, params.desde ?? null, params.hasta ?? null, params.id_ruta ? Number(params.id_ruta) : null]
    );

    const franjas = ['Mañana (06:00 - 11:59)', 'Tarde (12:00 - 17:59)', 'Noche (18:00 - 23:59)'];
    const dayKeys = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
    const matrixMap = new Map(
      franjas.map((franja) => [franja, { franja, lun: 0, mar: 0, mie: 0, jue: 0, vie: 0, sab: 0, dom: 0 }])
    );
    const hitoCounts = new Map();

    for (const r of pasosRows) {
      const cell = matrixMap.get(r.franja);
      const dayKey = dayKeys[(r.dow - 1 + 7) % 7];
      if (cell && dayKey) cell[dayKey] += 1;

      const prev = hitoCounts.get(r.nombre_hito) ?? { nombre_hito: r.nombre_hito, territorio: r.territorio, pasos: 0 };
      prev.pasos += 1;
      hitoCounts.set(r.nombre_hito, prev);
    }

    const top_hitos = Array.from(hitoCounts.values()).sort((a, b) => b.pasos - a.pasos).slice(0, 5);

    return {
      ...buildMeta(def, params, user),
      kpis: [
        { label: 'Total pasos registrados', value: pasosRows.length },
        { label: 'Hitos activos en ruta', value: hitoCounts.size },
        { label: 'Hito líder', value: top_hitos[0]?.nombre_hito ?? '—' },
      ],
      filas: top_hitos,
      matriz_calor: Array.from(matrixMap.values()),
      top_hitos,
    };
  },

  async 'RC-04'(params, user, def) {
    const rif = resolveComercioFilter(params, user);
    const { rows } = await query(
      `SELECT
         vt.id_visitante,
         vt.pais_de_origen,
         vt.idioma_nativo,
         ca.nro_beneficiarios,
         1 AS cantidad
       FROM credencial_de_acceso ca
       JOIN visitante vt ON vt.id_visitante = ca.id_visitante
       WHERE ($1::VARCHAR IS NULL OR ca.rif_comercio_aliado = $1)
         AND ($2::DATE IS NULL OR ca.fecha_hora_visita::DATE >= $2::DATE)
         AND ($3::DATE IS NULL OR ca.fecha_hora_visita::DATE <= $3::DATE)`,
      [rif, params.desde ?? null, params.hasta ?? null]
    );

    const por_pais = buildDistribucion(rows, 'pais_de_origen');
    const por_idioma = buildDistribucion(rows, 'idioma_nativo');
    const promGrupo = rows.length
      ? (rows.reduce((a, r) => a + Number(r.nro_beneficiarios), 0) / rows.length).toFixed(1)
      : '0.0';
    const nacionales = rows.filter((r) => String(r.pais_de_origen).toLowerCase() === 'venezuela').length;
    const pctNac = rows.length ? Math.round((nacionales * 100) / rows.length) : 0;

    return {
      ...buildMeta(def, params, user),
      kpis: [
        { label: 'Credenciales analizadas', value: rows.length },
        { label: 'Tamaño prom. grupo', value: promGrupo },
        { label: '% Nacionales', value: `${pctNac}%` },
        { label: '% Extranjeros', value: `${rows.length ? 100 - pctNac : 0}%` },
      ],
      filas: rows,
      por_pais,
      por_idioma,
    };
  },

  async 'RC-05'(params, user, def) {
    const rif = resolveComercioFilter(params, user);
    const ventanaDias = Number.parseInt(params.ventana_dias ?? '45', 10) || 45;
    const umbralOcupacion = Number.parseInt(params.umbral_ocupacion ?? '80', 10) || 80;

    const { rows } = await query(
      `SELECT
         ex.id_exper_promo,
         ex.titulo_exper_promo,
         ex.fecha_vencimiento::TEXT AS fecha_vencimiento,
         (ex.fecha_vencimiento - CURRENT_DATE)::INTEGER AS dias_restantes,
         ex.cupo_maximo,
         COALESCE(SUM(CASE WHEN ca.estado_credencial IN ('emitido','canjeado') THEN ca.nro_beneficiarios ELSE 0 END), 0)::INTEGER AS vendidos
       FROM experiencia_promocional ex
       LEFT JOIN credencial_de_acceso ca ON ca.id_exper_promo = ex.id_exper_promo
       WHERE ($1::VARCHAR IS NULL OR ex.rif_comercio_aliado = $1)
       GROUP BY ex.id_exper_promo
       ORDER BY dias_restantes ASC`,
      [rif]
    );

    const filas = rows.map((r) => {
      const cupoDisponible = Math.max(0, r.cupo_maximo - r.vendidos);
      const ocupacionPct = r.cupo_maximo > 0 ? Math.round((r.vendidos * 100) / r.cupo_maximo) : 0;
      return {
        titulo_exper_promo: r.titulo_exper_promo,
        fecha_vencimiento: r.fecha_vencimiento,
        dias_restantes: r.dias_restantes,
        cupo_maximo: r.cupo_maximo,
        cupo_disponible: cupoDisponible,
        ocupacion_pct: ocupacionPct,
        semaforo: calcularSemaforoCupo({
          diasRestantes: r.dias_restantes,
          ocupacionPct,
          cupoDisponible,
          ventanaDias,
          umbralOcupacion,
        }),
      };
    });

    return {
      ...buildMeta(def, { ...params, ventana_dias: ventanaDias, umbral_ocupacion: umbralOcupacion }, user),
      kpis: [
        { label: 'Total experiencias', value: filas.length },
        { label: 'Alerta Roja', value: filas.filter((f) => f.semaforo === 'Rojo').length },
        { label: 'Alerta Amarilla', value: filas.filter((f) => f.semaforo === 'Amarillo').length },
        { label: 'En estado Verde', value: filas.filter((f) => f.semaforo === 'Verde').length },
      ],
      filas,
    };
  },
};

export async function generarReporteData(codigo, params = {}, user) {
  const normalized = String(codigo ?? '').trim().toUpperCase();
  const def = assertRoleCanAccessReport(normalized, user?.rol);
  const handler = REPORT_HANDLERS[normalized];
  if (!handler) {
    throw createHttpError(404, `No hay generador definido para ${normalized}.`);
  }
  return handler(params, user, def);
}

export async function generarReportePdf(codigo, params = {}, user, overrideData = null) {
  const normalized = String(codigo ?? '').trim().toUpperCase();
  assertRoleCanAccessReport(normalized, user?.rol);

  const payload =
    overrideData && typeof overrideData === 'object' && Object.keys(overrideData).length > 0
      ? overrideData
      : await generarReporteData(normalized, params, user);

  const { buffer, contentType } = await renderReport(normalized, payload);
  return {
    buffer,
    contentType: contentType ?? 'application/pdf',
    filename: `${normalized}.pdf`,
  };
}
