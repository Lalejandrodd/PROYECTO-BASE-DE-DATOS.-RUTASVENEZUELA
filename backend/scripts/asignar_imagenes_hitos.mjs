// Asigna a cada hito la foto de Wikimedia Commons con más probabilidades de ser la correcta.
// Uso:   node backend/scripts/asignar_imagenes_hitos.mjs
// Salida: database/13_update_hitos_imagenes.sql  (ALTER + UPDATE, listo para versionar)
//         database/imagenes_revision.csv         (hitos sin foto confiable, con candidatas para elegir a mano)
// Requiere Node 18+ (fetch nativo) y el paquete `pg` que ya usa el backend.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const API = 'https://commons.wikimedia.org/w/api.php';
// Wikimedia exige un User-Agent descriptivo con un contacto; sin él pueden bloquear las peticiones.
const UA = process.env.COMMONS_UA || 'RutasVenezuelaBot/1.0 (proyecto academico UCAB; contacto: ladiaz.25@est.ucab.edu.ve)';
const CACHE = new URL('./.cache-commons/', import.meta.url);
const PAUSA_MS = 200;
const TOP_N = 5;
const UMBRAL_ALTA = 105;  // exige nombre + ubicación/distancia clara antes de cortar
const UMBRAL_MIN = 65;    // por debajo no se asigna nada y el hito va al CSV de revisión

/* ----------------------------- Puntuación ----------------------------- */
const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'en', 'al', 'un', 'una', 'the', 'of', 'and']);
const VENEZUELA = ['venezuela', 'venezolano', 'venezolana', 'venezolanos', 'venezolanas', 'venezuelan'];
const OTROS_PAISES = ['colombia', 'bolivia', 'ecuador', 'peru', 'chile', 'argentina', 'mexico', 'espana', 'spain', 'cuba',
  'brasil', 'brazil', 'panama', 'uruguay', 'paraguay', 'honduras', 'guatemala', 'nicaragua', 'costa rica', 'portugal', 'italia', 'francia'];
const NO_FOTO = new Set(['map', 'mapa', 'logo', 'escudo', 'flag', 'bandera', 'diagram', 'diagrama', 'plano', 'locator',
  'poster', 'cartel', 'scan', 'stamp', 'sello', 'billete', 'moneda', 'retrato', 'portrait']);

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const tokens = (s) => norm(s).split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOP.has(t));

function distanciaKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

/** Devuelve { total, detalle } para una candidata `c` y un hito `h`. */
export function puntuar(c, h) {
  const titulo = norm(c.titulo.replace(/^file:/i, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' '));
  const resto = norm(`${c.descripcion ?? ''} ${c.categorias ?? ''}`);
  const todo = `${titulo} ${resto}`;
  const nombre = [...new Set(tokens(h.nombre_hito))];
  const enTitulo = nombre.filter((t) => titulo.includes(t)).length;
  const enResto = nombre.filter((t) => resto.includes(t)).length;
  const d = {};

  // 1) Coincidencia con el nombre del hito (lo más importante)
  d.nombre = nombre.length ? 40 * (enTitulo / nombre.length) + 15 * (Math.max(enTitulo, enResto) / nombre.length) : 0;
  if (nombre.length && titulo.includes(nombre.join(' '))) d.frase = 10;
  if (nombre.length && enTitulo === 0 && enResto === 0) d.sinNombre = -40; // ni una palabra en común: descartada
  // Menos de la mitad del nombre (ej.: «Catedral de Caracas» para «Plaza Bolívar de Caracas», foto cercana pero de otro lugar)
  else if (nombre.length >= 2 && Math.max(enTitulo, enResto) / nombre.length < 0.5) d.nombreDebil = -20;

  // 2) Venezuela / venezolano / venezuelan
  const vTitulo = VENEZUELA.some((w) => titulo.includes(w));
  const vResto = VENEZUELA.some((w) => resto.includes(w));
  d.venezuela = vTitulo ? 15 : vResto ? 10 : 0;
  if (!vTitulo && !vResto && OTROS_PAISES.some((p) => todo.includes(p))) d.otroPais = -25; // ej.: Plaza Bolívar de Bogotá

  // 3) Estado, municipio y parroquia del hito
  for (const campo of ['nombre_estado', 'nombre_municipio', 'nombre_parroquia']) {
    const tk = tokens(h[campo]);
    if (tk.length && tk.every((t) => todo.includes(t))) d.lugar = (d.lugar ?? 0) + 6;
  }

  // 4) Distancia a las coordenadas del hito (solo si el archivo está geoetiquetado)
  if (c.lat != null && h.latitud_hito != null) {
    const km = distanciaKm(Number(h.latitud_hito), Number(h.longitud_hito), c.lat, c.lon);
    d.distancia = km <= 0.3 ? 30 : km <= 1 ? 20 : km <= 5 ? 8 : km > 50 ? -25 : 0;
  }

  // 5) Tipo y calidad de la imagen
  if (titulo.split(/[^a-z0-9]+/).some((w) => NO_FOTO.has(w))) d.noFoto = -30;
  if (c.ancho < 800) d.tamano = -15; else if (c.ancho >= 1600) d.tamano = 3;
  const ratio = c.ancho / c.alto;
  d.formato = ratio >= 1.2 && ratio <= 2.2 ? 4 : ratio < 0.9 ? -4 : 0;
  if (/featured pictures|quality images|valued images/.test(norm(c.categorias))) d.calidad = 5;
  d.ranking = Math.max(0, 5 - (c.rank ?? 5)); // desempate: el orden de Commons también informa

  const total = Math.round(Object.values(d).reduce((a, b) => a + b, 0) * 10) / 10;
  return { total, detalle: d };
}

/* ------------------------- Consulta a la API ------------------------- */
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const limpiarHtml = (s) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// Cada respuesta se guarda en disco: ajustar los pesos y volver a correr no cuesta ninguna petición nueva.
async function commons(params) {
  const url = `${API}?${new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params })}`;
  const archivo = new URL(`${createHash('sha1').update(url).digest('hex')}.json`, CACHE);
  if (existsSync(archivo)) return JSON.parse(readFileSync(archivo, 'utf8'));

  for (let intento = 0; intento < 4; intento++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status === 429 || res.status >= 500) { await esperar(1000 * 2 ** intento); continue; }
    if (!res.ok) throw new Error(`Commons respondió ${res.status}`);
    const json = await res.json();
    if (json.error?.code === 'maxlag') { await esperar(2000 * (intento + 1)); continue; }
    writeFileSync(archivo, JSON.stringify(json));
    await esperar(PAUSA_MS);
    return json;
  }
  throw new Error(`Commons no respondió: ${url}`);
}

// Una sola petición trae los 5 resultados con título, tamaño, miniatura, autor, licencia, categorías y coordenadas.
const CAMPOS = {
  prop: 'imageinfo|coordinates',
  iiprop: 'url|size|mime|extmetadata',
  iiurlwidth: '1200', // miniatura de 1200 px: evita guardar el original de varios MB
  iiextmetadatafilter: 'ImageDescription|Artist|LicenseShortName|Categories',
};

function leerPaginas(json) {
  return (json.query?.pages ?? [])
    .sort((a, b) => a.index - b.index)
    .map((p) => {
      const ii = p.imageinfo?.[0];
      if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime)) return null;
      const em = ii.extmetadata ?? {};
      return {
        rank: p.index - 1,
        titulo: p.title,
        url: ii.thumburl ?? ii.url,
        pagina: ii.descriptionurl,
        ancho: ii.width,
        alto: ii.height,
        descripcion: limpiarHtml(em.ImageDescription?.value),
        categorias: em.Categories?.value ?? '',
        autor: limpiarHtml(em.Artist?.value),
        licencia: em.LicenseShortName?.value ?? '',
        lat: p.coordinates?.[0]?.lat,
        lon: p.coordinates?.[0]?.lon,
      };
    })
    .filter(Boolean);
}

const porTexto = async (q) =>
  leerPaginas(await commons({ action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: String(TOP_N), gsrsearch: `filetype:bitmap ${q}`, ...CAMPOS }));

const porCercania = async (h) =>
  leerPaginas(await commons({ action: 'query', generator: 'geosearch', ggscoord: `${h.latitud_hito}|${h.longitud_hito}`, ggsradius: '500', ggsnamespace: '6', ggslimit: String(TOP_N), ...CAMPOS }));

/** Consultas de lo más específico a lo más amplio; se corta apenas hay una candidata clara. */
export async function mejorImagen(h) {
  const intentos = [
    () => porTexto(`${h.nombre_hito} Venezuela`),
    () => porTexto(`${h.nombre_hito} ${h.nombre_municipio}`),
    () => porTexto(h.nombre_hito),
    () => porCercania(h), // último recurso: fotos geoetiquetadas a menos de 500 m
  ];
  const vistas = new Map();
  let mejor = null;
  for (const buscar of intentos) {
    for (const c of await buscar()) {
      if (!vistas.has(c.titulo)) vistas.set(c.titulo, { ...c, puntaje: puntuar(c, h) });
    }
    mejor = [...vistas.values()].sort((a, b) => b.puntaje.total - a.puntaje.total)[0] ?? null;
    if (mejor && mejor.puntaje.total >= UMBRAL_ALTA) break;
  }
  const ranking = [...vistas.values()].sort((a, b) => b.puntaje.total - a.puntaje.total);
  return { mejor, ranking };
}

/* ------------------------------ Programa ------------------------------ */
const sql = (v) => (v == null || v === '' ? 'NULL' : `'${String(v).replace(/'/g, "''").replace(/\s+/g, ' ')}'`);
const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

async function main() {
  mkdirSync(CACHE, { recursive: true });
  const { default: pg } = await import('pg');
  const { env } = await import('../src/config/env.js');
  const db = new pg.Client(
    process.env.DATABASE_URL
      ? { connectionString: process.env.DATABASE_URL }
      : env.db
  );
  await db.connect();
  // Ajusta los nombres de tablas/columnas si difieren de tus scripts 04 y 10.
  const { rows: hitos } = await db.query(`
    SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito,
           h.latitud_hito, h.longitud_hito,
           e.nombre_estado, m.nombre_municipio, p.nombre_parroquia
      FROM hito h
      JOIN estado e    ON e.id_estado = h.id_estado
      JOIN municipio m ON m.id_estado = h.id_estado AND m.id_municipio = h.id_municipio
      JOIN parroquia p ON p.id_estado = h.id_estado AND p.id_municipio = h.id_municipio AND p.id_parroquia = h.id_parroquia
     ORDER BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito`);
  await db.end();

  const salidaSql = [
    '-- Imágenes de hitos obtenidas de Wikimedia Commons (generado por backend/scripts/asignar_imagenes_hitos.mjs)',
    '-- Las licencias CC BY / CC BY-SA exigen mostrar autor y licencia: el front debe usar imagen_autor e imagen_licencia.',
    'ALTER TABLE hito',
    '    ADD COLUMN IF NOT EXISTS imagen_url      TEXT,',
    '    ADD COLUMN IF NOT EXISTS imagen_pagina   TEXT,',
    '    ADD COLUMN IF NOT EXISTS imagen_autor    VARCHAR(200),',
    '    ADD COLUMN IF NOT EXISTS imagen_licencia VARCHAR(80),',
    '    ADD COLUMN IF NOT EXISTS imagen_score    NUMERIC(5,1);',
    '',
  ];
  const revision = ['id_estado,id_municipio,id_parroquia,id_hito,nombre_hito,mejor_puntaje,candidata_1,candidata_2,candidata_3'];

  for (const h of hitos) {
    const { mejor, ranking } = await mejorImagen(h);
    const ok = mejor && mejor.puntaje.total >= UMBRAL_MIN;
    const confianza = !ok ? 'SIN FOTO' : mejor.puntaje.total >= UMBRAL_ALTA ? 'alta' : 'media';
    console.log(`${confianza.padEnd(8)} ${String(mejor?.puntaje.total ?? '-').padStart(6)}  ${h.nombre_hito}`);
    if (ok) {
      salidaSql.push(
        `UPDATE hito SET imagen_url = ${sql(mejor.url)}, imagen_pagina = ${sql(mejor.pagina)}, imagen_autor = ${sql(mejor.autor?.slice(0, 200))}, ` +
        `imagen_licencia = ${sql(mejor.licencia)}, imagen_score = ${mejor.puntaje.total} ` +
        `WHERE id_estado = ${h.id_estado} AND id_municipio = ${h.id_municipio} AND id_parroquia = ${h.id_parroquia} AND id_hito = ${h.id_hito};` +
        (confianza === 'media' ? '  -- confianza media: conviene revisarla' : '')
      );
    }
    if (!ok || confianza === 'media') {
      revision.push([h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, csv(h.nombre_hito), mejor?.puntaje.total ?? '',
        ...ranking.slice(0, 3).map((c) => csv(c.pagina))].join(','));
    }
  }
  writeFileSync(new URL('../../database/13_update_hitos_imagenes.sql', import.meta.url), salidaSql.join('\n') + '\n');
  writeFileSync(new URL('../../database/imagenes_revision.csv', import.meta.url), revision.join('\n') + '\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
