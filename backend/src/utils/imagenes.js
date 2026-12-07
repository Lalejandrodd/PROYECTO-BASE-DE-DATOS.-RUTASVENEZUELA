// backend/src/utils/imagenes.js
// ─────────────────────────────────────────────────────────────────────────────
// Catálogo y sincronización dinámica de imágenes de Wikimedia Commons.
// La base de datos NO almacena imágenes (el ERE no lo contempla).
// Al arrancar el servidor (y al crear nuevos hitos), se consultan en vivo en
// Wikimedia Commons los hitos que no estén en el catálogo ni en la caché JSON.
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_FILE = path.resolve(__dirname, '../../scripts/.cache-commons/hitos-dinamicos.json');
const WIKI_UA = { 'User-Agent': 'RutasVenezuela/1.0 (https://rutasvenezuela.local; contact@rutasvenezuela.local)' };

/* ═══════════════════════════════════════════════════════════════════════════
   CATÁLOGO DE IMÁGENES POR NOMBRE DE HITO
   URLs reales obtenidas de Wikimedia Commons (imageinfo / thumb.wikimedia.org)
   ═══════════════════════════════════════════════════════════════════════════ */
const IMAGENES_HITO = {
  // ── Script 10 (hitos originales) ──
  'Plaza Bolívar de Caracas': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Plaza_Bolivar_de_Caracas_en_la_celebracion_del_Bicentenario.JPG/1280px-Plaza_Bolivar_de_Caracas_en_la_celebracion_del_Bicentenario.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Plaza_Bolivar_de_Caracas_en_la_celebracion_del_Bicentenario.JPG',
    imagen_autor: 'Javiermartinez76',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Espacio fundacional del centro histórico de Caracas, rodeado de edificaciones patrimoniales y árboles centenarios.',
  },
  'Estatua Ecuestre de Simón Bolívar': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Estatua_ecuestre_de_El_Libertador_Sim%C3%B3n_Bol%C3%ADvar.jpg/1280px-Estatua_ecuestre_de_El_Libertador_Sim%C3%B3n_Bol%C3%ADvar.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Estatua_ecuestre_de_El_Libertador_Sim%C3%B3n_Bol%C3%ADvar.jpg',
    imagen_autor: 'JuanJavierTG',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Monumento en bronce inaugurado en 1874 en el corazón de la Plaza Bolívar.',
  },
  'Catedral de Caracas': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Catedral_Caracas_Interior.JPG/1280px-Catedral_Caracas_Interior.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Catedral_Caracas_Interior.JPG',
    imagen_autor: 'AlexisCarmona',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Catedral Metropolitana de Santa Ana, siglo XVII, en el corazón de Caracas.',
  },
  'Capitolio Nacional': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Palacio_Federal_Legislativo_2012_001.jpg/1280px-Palacio_Federal_Legislativo_2012_001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Palacio_Federal_Legislativo_2012_001.jpg',
    imagen_autor: 'EL Guarito',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Sede histórica del parlamento venezolano, con murales de Martín Tovar y Tovar.',
  },
  'Panteón Nacional': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Pante%C3%B3n_Nacional_de_Venezuela_-_01.jpg/1280px-Pante%C3%B3n_Nacional_de_Venezuela_-_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Pante%C3%B3n_Nacional_de_Venezuela_-_01.jpg',
    imagen_autor: 'Laura Fiorucci',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Recinto que guarda los restos de los héroes nacionales de Venezuela, antigua Iglesia de la Santísima Trinidad.',
  },
  'Plaza Bolívar de Mérida': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Plaza_Bol%C3%ADvar_M%C3%A9rida.JPG/1280px-Plaza_Bol%C3%ADvar_M%C3%A9rida.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Plaza_Bol%C3%ADvar_M%C3%A9rida.JPG',
    imagen_autor: 'Venex',
    imagen_licencia: 'Public domain',
    descripcion: 'Plaza central de la ciudad de Mérida, con la Catedral al fondo y los Andes como telón.',
  },
  'Catedral de Mérida': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Catedral_de_Merida%2C_Venezuela.jpg/1280px-Catedral_de_Merida%2C_Venezuela.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Catedral_de_Merida,_Venezuela.jpg',
    imagen_autor: 'Wilfredor',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Catedral Metropolitana de la Inmaculada Concepción, la más alta de Venezuela.',
  },
  'Pico Espejo': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/7/75/Subiendo_al_Pico_Espejo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Subiendo_al_Pico_Espejo.JPG',
    imagen_autor: 'Johanna Itriago',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Cumbre a 4765 m.s.n.m., accesible por el teleférico más alto del mundo.',
  },
  'Basílica de Nuestra Señora de Chiquinquirá': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Bas%C3%ADlica_de_nuestra_se%C3%B1ora_de_la_Chiquinquira.jpg/1280px-Bas%C3%ADlica_de_nuestra_se%C3%B1ora_de_la_Chiquinquira.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Bas%C3%ADlica_de_nuestra_se%C3%B1ora_de_la_Chiquinquira.jpg',
    imagen_autor: 'Wilfredor',
    imagen_licencia: 'CC0',
    descripcion: 'Templo mariano dedicado a la Virgen de la Chinita, patrona del Zulia.',
  },
  'Plaza Bolívar de Bobures': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/San_Benito_de_Palermo_en_Bobure.JPG/1280px-San_Benito_de_Palermo_en_Bobure.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:San_Benito_de_Palermo_en_Bobure.JPG',
    imagen_autor: 'Wilfredor',
    imagen_licencia: 'CC0',
    descripcion: 'Pequeña plaza en el pueblo de Bobures, a orillas del Lago de Maracaibo.',
  },
  'Casa de las Ventanas de Hierro': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Casa_de_las_Ventanas_de_Hierro_%282%29.JPG/1280px-Casa_de_las_Ventanas_de_Hierro_%282%29.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Casa_de_las_Ventanas_de_Hierro_(2).JPG',
    imagen_autor: 'Juan Carlo Castillo Ortega',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Mansión colonial del siglo XVIII, Patrimonio de la Humanidad en Coro.',
  },
  'Médanos de Coro': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Medanos_de_Coro_-_panoramio_%281%29.jpg/1280px-Medanos_de_Coro_-_panoramio_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Medanos_de_Coro_-_panoramio_(1).jpg',
    imagen_autor: 'Daniel Bertoni',
    imagen_licencia: 'CC BY 3.0',
    descripcion: 'Parque nacional con dunas de arena que alcanzan hasta 40 metros de altura.',
  },
  'Castillo de San Antonio de la Eminencia': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/f/f8/Castillo_de_San_Antonio_de_la_Eminencia_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Castillo_de_San_Antonio_de_la_Eminencia_01.jpg',
    imagen_autor: 'Nixón',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Fortificación colonial del siglo XVII en la colina de Cumaná.',
  },
  'Casco Histórico de Petare': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/0/03/Petare2004-8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Petare2004-8.jpg',
    imagen_autor: 'Wikimedia Commons',
    imagen_licencia: 'Public domain',
    descripcion: 'Centro colonial de Petare con la iglesia del Dulce Nombre de Jesús.',
  },
  'Plaza Bolívar de Baruta': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Iglesia_Nustra_Se%C3%B1ora_del_Rosario_de_Baruta_2013_001.JPG/1280px-Iglesia_Nustra_Se%C3%B1ora_del_Rosario_de_Baruta_2013_001.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Iglesia_Nustra_Se%C3%B1ora_del_Rosario_de_Baruta_2013_001.JPG',
    imagen_autor: 'Veronidae',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Plaza del casco colonial de Baruta, con vista a la iglesia Nuestra Señora del Rosario.',
  },

  // ── Script 13 (hitos nuevos de seed) ──
  'Virgen de los Roques': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Gran_roque_los_roques.JPG/1280px-Gran_roque_los_roques.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Gran_roque_los_roques.JPG',
    imagen_autor: 'Daniela vivas',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Icónica imagen de la Virgen del Valle en el mirador de Gran Roque, Archipiélago Los Roques.',
  },
  'La Colonia Tovar': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Entrada_Colonia_Tovar.jpg/1280px-Entrada_Colonia_Tovar.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Entrada_Colonia_Tovar.jpg',
    imagen_autor: 'Rjcastillo',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Pintoresco pueblo fundado por colonos alemanes en 1843, con arquitectura bávara a 1890 m de altitud.',
  },
  'Hacienda La Trinidad Parque Cultural': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/1/1d/Hacienda_La_Trinidad%2C_Miranda_000.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Hacienda_La_Trinidad,_Miranda_000.jpg',
    imagen_autor: 'Veronidae',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Antigua hacienda cafetalera convertida en parque cultural con galerías de arte, teatro y jardines en Baruta.',
  },
  'Hacienda Santa Teresa': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/b/b4/Estaci%C3%B3n_El_Consejo_-_Hacienda_Santa_Teresa_-_La_Victoria%2C_Edo_Aragua.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Estaci%C3%B3n_El_Consejo_-_Hacienda_Santa_Teresa_-_La_Victoria,_Edo_Aragua.jpg',
    imagen_autor: 'Alice Riobueno',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Hacienda colonial fundada en 1796, cuna del ron Santa Teresa y del Proyecto Alcatraz.',
  },
  'Cayo Franciskí': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Atardecer_en_la_Isla_Francisqui%2C_Los_Roques.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Atardecer_en_la_Isla_Francisqui,_Los_Roques.jpg',
    imagen_autor: 'Danielamruiz',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Uno de los cayos más visitados del archipiélago Los Roques, aguas cristalinas y arrecifes coralinos.',
  },
  'Iglesia San Nicolás de Bari': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Church_in_Colonia_Tovar_%28Venezuela%29.jpg/1280px-Church_in_Colonia_Tovar_%28Venezuela%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Church_in_Colonia_Tovar_(Venezuela).jpg',
    imagen_autor: 'Bold66',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Iglesia de estilo alpino en la Colonia Tovar, construida por colonos alemanes.',
  },
  'Zoológico de Las Delicias': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Zoo_Delicias_Entrance.jpg/960px-Zoo_Delicias_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Zoo_Delicias_Entrance.jpg',
    imagen_autor: 'Rjgalindo',
    imagen_licencia: 'CC BY-SA 4.0',
    descripcion: 'Zoológico y parque recreacional de Maracay, capital del estado Aragua.',
  },
  'Parque Nacional El Ávila - Sabas Nieves': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/9/9f/Inca_Jay_-_%C3%81vila.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Inca_Jay_-_%C3%81vila.jpg',
    imagen_autor: 'JunCTionS',
    imagen_licencia: 'Public domain',
    descripcion: 'Punto de acceso al Parque Nacional Warairarepano, emblemática montaña de Caracas.',
  },
  'Casco Histórico de El Hatillo': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/El_Hatillo_street%2C_Caracas%2C_Venezuela_2006.jpg/1280px-El_Hatillo_street%2C_Caracas%2C_Venezuela_2006.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:El_Hatillo_street,_Caracas,_Venezuela_2006.jpg',
    imagen_autor: 'Dario Alvarez',
    imagen_licencia: 'CC BY 2.0',
    descripcion: 'Centro colonial de El Hatillo, con sus calles empedradas, iglesia y plaza principal.',
  },
  'Teleférico Warairarepano (Maripérez)': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Telef%C3%A9rico_de_Caracas.jpg/1280px-Telef%C3%A9rico_de_Caracas.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Telef%C3%A9rico_de_Caracas.jpg',
    imagen_autor: 'Wilfredor',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Sistema teleférico que conecta Caracas con la cima del Warairarepano (El Ávila).',
  },
  'Teatro Teresa Carreño': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Vista_Teatro_teresa_carre%C3%B1o.jpg/1280px-Vista_Teatro_teresa_carre%C3%B1o.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Vista_Teatro_teresa_carre%C3%B1o.jpg',
    imagen_autor: 'José Gregorio Ferrer',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Uno de los complejos culturales más grandes de América Latina, sede de la Orquesta Sinfónica de Venezuela.',
  },
  'Museo de Arte Contemporáneo de Caracas': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Museo_arte_contemp_Caracas.JPG/1280px-Museo_arte_contemp_Caracas.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Museo_arte_contemp_Caracas.JPG',
    imagen_autor: 'Bobjgalindo',
    imagen_licencia: 'CC BY-SA 4.0',
    descripcion: 'Museo con obras de Picasso, Chagall y Botero, dentro del Complejo Cultural Teresa Carreño.',
  },
  'Mirador Salto Ángel (Kerepacupai Vená)': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Salto_del_Angel-Canaima-Venezuela03.JPG/1280px-Salto_del_Angel-Canaima-Venezuela03.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Salto_del_Angel-Canaima-Venezuela03.JPG',
    imagen_autor: 'Diego Delso',
    imagen_licencia: 'CC BY 3.0',
    descripcion: 'Vista del Salto Ángel (979 m), la cascada más alta del mundo, en el Parque Nacional Canaima.',
  },
  'Puente Angostura': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/2/2a/Ciudad_Bolivar_-_Orenoco.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Ciudad_Bolivar_-_Orenoco.jpg',
    imagen_autor: 'geolesage',
    imagen_licencia: 'CC BY 2.0',
    descripcion: 'Puente colgante sobre el río Orinoco en Ciudad Bolívar, inaugurado en 1967.',
  },
  'Monumento Campo de Carabobo': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Detalle_contrapicado_diorama_Campo_de_Carabobo.JPG/1280px-Detalle_contrapicado_diorama_Campo_de_Carabobo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Detalle_contrapicado_diorama_Campo_de_Carabobo.JPG',
    imagen_autor: 'Plotterman31',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Monumento conmemorativo de la Batalla de Carabobo (1821), con arco triunfal y paseo memorial.',
  },
  'Acuario de Valencia': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Trinitaria_en_Acuario_de_Valencia.JPG/1280px-Trinitaria_en_Acuario_de_Valencia.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Trinitaria_en_Acuario_de_Valencia.JPG',
    imagen_autor: 'Jewbask',
    imagen_licencia: 'CC0',
    descripcion: 'Acuario con especies marinas y de agua dulce de Venezuela, en la ciudad de Valencia.',
  },
  'Monumento a la Divina Pastora': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Monumento_Manto_1.jpg/1280px-Monumento_Manto_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Monumento_Manto_1.jpg',
    imagen_autor: 'José Ocanto',
    imagen_licencia: 'CC BY-SA 4.0',
    descripcion: 'Monumento a la patrona de Barquisimeto, protagonista de la procesión del 14 de enero.',
  },
  'Flor de Venezuela': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/e/e0/Flor_de_venezuela_barquisimeto_lara.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Flor_de_venezuela_barquisimeto_lara.jpg',
    imagen_autor: 'Robert Birchbauer Sánchez',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Estructura arquitectónica diseñada por Fruto Vivas, ícono de Barquisimeto.',
  },
  'Castillo San Carlos de Borromeo': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Castillo_San_Carlos_de_Borromeo_%282%29.jpg/1280px-Castillo_San_Carlos_de_Borromeo_%282%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Castillo_San_Carlos_de_Borromeo_(2).jpg',
    imagen_autor: 'Wilfredor',
    imagen_licencia: 'CC0',
    descripcion: 'Fortificación colonial del siglo XVII en Pampatar, Isla de Margarita.',
  },
  'Basílica Menor Nuestra Señora del Valle': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Virgen_del_Valle_2.JPG/1280px-Virgen_del_Valle_2.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Virgen_del_Valle_2.JPG',
    imagen_autor: 'Wilfredo R Rodriguez H',
    imagen_licencia: 'CC0',
    descripcion: 'Santuario de la Virgen del Valle, patrona del Oriente de Venezuela y de la Armada.',
  },
  'Santuario del Santo Cristo de La Grita': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Santuario_del_Santo_Cristo_de_La_Grita.JPG/1280px-Santuario_del_Santo_Cristo_de_La_Grita.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Santuario_del_Santo_Cristo_de_La_Grita.JPG',
    imagen_autor: 'LuisG67',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Templo que resguarda la imagen del Santo Cristo, centro de peregrinación andina.',
  },
  'Paseo de la Cruz y el Mar': {
    imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Paseo_de_La_Cruz_y_El_Mar.jpg/1280px-Paseo_de_La_Cruz_y_El_Mar.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Paseo_de_La_Cruz_y_El_Mar.jpg',
    imagen_autor: 'Rjcastillo',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Paseo marítimo emblemático de Puerto La Cruz, con vistas al mar Caribe.',
  },
  'Casa Fuerte de Barcelona': {
    imagen_url: 'https://upload.wikimedia.org/wikipedia/commons/1/18/INTERIOR_DE_LA_CASA_FUERTE_BARCELONA_ESTADO_ANZOATEGUI.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    imagen_pagina: 'https://commons.wikimedia.org/wiki/File:INTERIOR_DE_LA_CASA_FUERTE_BARCELONA_ESTADO_ANZOATEGUI.jpg',
    imagen_autor: 'ANAYRE',
    imagen_licencia: 'CC BY-SA 3.0',
    descripcion: 'Ruinas del convento franciscano donde tuvo lugar la Batalla de la Casa Fuerte en 1817.',
  },
};

/* ═══════════════════════════════════════════════════════════════════════════
   CATÁLOGO DE IMÁGENES Y DESCRIPCIÓN POR NOMBRE DE RUTA
   ═══════════════════════════════════════════════════════════════════════════ */
const IMAGENES_RUTA = {
  'Ruta Histórica de Caracas': {
    imagen: IMAGENES_HITO['Plaza Bolívar de Caracas'].imagen_url,
    descripcion: 'Un recorrido inolvidable por el corazón fundacional de Caracas, conectando plazas coloniales, templos históricos, el Capitolio Nacional y el Panteón Nacional.',
  },
  'Ruta Andina de Mérida': {
    imagen: IMAGENES_HITO['Plaza Bolívar de Mérida'].imagen_url,
    descripcion: 'Ascenso desde el casco histórico de Mérida hasta las cumbres de la Sierra Nevada, combinando patrimonio religioso, teleférico y senderos de alta montaña.',
  },
  'Ruta Colonial de Coro': {
    imagen: IMAGENES_HITO['Casa de las Ventanas de Hierro'].imagen_url,
    descripcion: 'Paseo por la arquitectura colonial de Coro, Patrimonio de la Humanidad UNESCO, culminando en las dunas de los Médanos.',
  },
  'Ruta del Cacao': {
    imagen: IMAGENES_HITO['Castillo de San Antonio de la Eminencia'].imagen_url,
    descripcion: 'Recorrido por las tierras cacaoteras de Venezuela, combinando haciendas históricas y patrimonio agrícola.',
  },
  'Mi Caracas Patrimonial': {
    imagen: IMAGENES_HITO['Capitolio Nacional'].imagen_url,
    descripcion: 'Ruta urbana por los hitos patrimoniales del centro de Caracas, desde la Plaza Bolívar hasta el Panteón.',
  },
  'Ruta Insular Los Roques': {
    imagen: IMAGENES_HITO['Virgen de los Roques'].imagen_url,
    descripcion: 'Recorrido por los cayos y miradores del Parque Nacional Archipiélago Los Roques, aguas cristalinas y la Virgen del Valle.',
  },
  'Ruta de Montaña y Haciendas': {
    imagen: IMAGENES_HITO['La Colonia Tovar'].imagen_url,
    descripcion: 'Desde la Colonia Tovar hasta la Hacienda Santa Teresa: montaña, arquitectura bávara y tradición ronera de Aragua.',
  },
  'Ruta Cultural de Baruta': {
    imagen: IMAGENES_HITO['Hacienda La Trinidad Parque Cultural'].imagen_url,
    descripcion: 'Circuito cultural por Baruta y El Hatillo, visitando la Hacienda La Trinidad y los cascos coloniales del sureste de Caracas.',
  },
  'Ruta de los Museos y Teleférico': {
    imagen: IMAGENES_HITO['Teleférico Warairarepano (Maripérez)'].imagen_url,
    descripcion: 'Desde el Museo de Arte Contemporáneo y el Teatro Teresa Carreño hasta la cima del Warairarepano en el teleférico de Caracas.',
  },
  'Ruta de la Gran Sabana': {
    imagen: IMAGENES_HITO['Mirador Salto Ángel (Kerepacupai Vená)'].imagen_url,
    descripcion: 'Expedición por la Gran Sabana y el Parque Nacional Canaima, con vistas al Salto Ángel y los tepuyes.',
  },
  'Ruta Histórica de Carabobo': {
    imagen: IMAGENES_HITO['Monumento Campo de Carabobo'].imagen_url,
    descripcion: 'Visita al Monumento Campo de Carabobo y el Acuario de Valencia, historia y naturaleza en el corazón de Carabobo.',
  },
  'Ruta de la Fe y Arquitectura': {
    imagen: IMAGENES_HITO['Flor de Venezuela'].imagen_url,
    descripcion: 'De la Divina Pastora a la Flor de Venezuela: recorrido por los íconos religiosos y arquitectónicos de Barquisimeto.',
  },
  'Ruta Insular de Margarita': {
    imagen: IMAGENES_HITO['Castillo San Carlos de Borromeo'].imagen_url,
    descripcion: 'Fortificaciones coloniales y santuarios marianos en la Isla de Margarita, Perla del Caribe.',
  },
  'Mi Escapada a la Colonia Tovar': {
    imagen: IMAGENES_HITO['Hacienda Santa Teresa'].imagen_url,
    descripcion: 'Ruta personalizada del visitante por la Colonia Tovar y la Hacienda Santa Teresa, entre brumas de montaña y ron añejo.',
  },
};

/* ═══════════════════════════════════════════════════════════════════════════
   CACHÉ DINÁMICA Y SINCRONIZACIÓN CON WIKIMEDIA COMMONS API
   ═══════════════════════════════════════════════════════════════════════════ */
let cacheDinamica = {};
try {
  if (fs.existsSync(CACHE_FILE)) {
    cacheDinamica = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
  }
} catch {
  cacheDinamica = {};
}

function guardarCacheDinamica() {
  try {
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cacheDinamica, null, 2), 'utf8');
  } catch {
    // Si no se puede escribir en disco, se mantiene en memoria
  }
}

const stripHtml = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

async function buscarEnWikimedia(nombreHito, nombreEstado = '') {
  const consultas = [
    `${nombreHito} ${nombreEstado} Venezuela`.trim(),
    `${nombreHito} Venezuela`,
    nombreHito,
  ];
  for (const q of consultas) {
    try {
      const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q)}&gsrlimit=6&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=1280&format=json&origin=*`;
      const res = await fetch(url, { headers: WIKI_UA, signal: AbortSignal.timeout(5000) });
      if (!res.ok) continue;
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      const imgPage = pages.find((p) => {
        const mime = p.imageinfo?.[0]?.mime || '';
        return mime === 'image/jpeg' || mime === 'image/png';
      });
      const info = imgPage?.imageinfo?.[0];
      if (info?.thumburl || info?.url) {
        const meta = info.extmetadata || {};
        return {
          imagen_url: info.thumburl || info.url,
          imagen_pagina: info.descriptionurl || null,
          imagen_autor: stripHtml(meta.Artist?.value) || 'Wikimedia Commons',
          imagen_licencia: stripHtml(meta.LicenseShortName?.value) || 'CC BY-SA',
        };
      }
    } catch {
      // Siguiente variante de consulta
    }
  }
  return null;
}

const intentosRecientes = new Map();
const TTL_INTENTO_MS = 10 * 60 * 1000;

/** Busca en Wikimedia Commons un hito puntual si aún no tiene imagen asignada. */
export async function sincronizarImagenHito(nombreHito, nombreEstado = '') {
  if (!nombreHito || IMAGENES_HITO[nombreHito] || cacheDinamica[nombreHito]) return;
  const ultimoIntento = intentosRecientes.get(nombreHito);
  if (ultimoIntento && Date.now() - ultimoIntento < TTL_INTENTO_MS) return;

  const encontrada = await buscarEnWikimedia(nombreHito, nombreEstado);
  if (encontrada) {
    intentosRecientes.delete(nombreHito);
    cacheDinamica[nombreHito] = {
      ...encontrada,
      descripcion: `Hito patrimonial ubicado en ${nombreEstado || 'Venezuela'}.`,
    };
    guardarCacheDinamica();
  } else {
    intentosRecientes.set(nombreHito, Date.now());
  }
}

/**
 * Sincroniza bajo demanda cualquier hito sin imagen (útil cuando se inserta
 * directamente en PostgreSQL vía SQL sin pasar por createHito).
 */
export async function asegurarImagenesHitos(hitos = []) {
  if (!Array.isArray(hitos) || hitos.length === 0) return;
  const vistos = new Set();
  const pendientes = [];
  for (const h of hitos) {
    const nombre = h?.nombre_hito;
    if (!nombre || vistos.has(nombre)) continue;
    vistos.add(nombre);
    if (IMAGENES_HITO[nombre] || cacheDinamica[nombre]) continue;
    const ultimoIntento = intentosRecientes.get(nombre);
    if (ultimoIntento && Date.now() - ultimoIntento < TTL_INTENTO_MS) continue;
    pendientes.push({ nombre_hito: nombre, nombre_estado: h.nombre_estado || '' });
  }
  if (pendientes.length === 0) return;
  await Promise.all(
    pendientes.map((h) => sincronizarImagenHito(h.nombre_hito, h.nombre_estado).catch(() => {}))
  );
}

/** Al arrancar el servidor, sincroniza con Wikimedia todos los hitos nuevos en PostgreSQL. */
export async function sincronizarImagenesHitos() {
  try {
    const { rows } = await query(`
      SELECT DISTINCT h.nombre_hito, e.nombre_estado
        FROM hito h
        JOIN estado e USING (id_estado)
    `);
    const pendientes = rows.filter(
      (r) => !IMAGENES_HITO[r.nombre_hito] && !cacheDinamica[r.nombre_hito]
    );
    if (pendientes.length === 0) return;

    let nuevos = 0;
    for (const h of pendientes) {
      await sincronizarImagenHito(h.nombre_hito, h.nombre_estado);
      if (cacheDinamica[h.nombre_hito]) nuevos += 1;
    }
    if (nuevos > 0) {
      console.log(`[Wikimedia] Imágenes asignadas dinámicamente a ${nuevos} hito(s) nuevo(s).`);
    }
  } catch (err) {
    console.warn('[Wikimedia] No se pudieron sincronizar imágenes al iniciar:', err.message);
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   FUNCIONES DE ENRIQUECIMIENTO
   ═══════════════════════════════════════════════════════════════════════════ */

const FALLBACK_HITO = {
  imagen_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Plaza_Bolivar_de_Caracas_en_la_celebracion_del_Bicentenario.JPG/1280px-Plaza_Bolivar_de_Caracas_en_la_celebracion_del_Bicentenario.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
  imagen_pagina: 'https://commons.wikimedia.org/wiki/File:Plaza_Bolivar_de_Caracas_en_la_celebracion_del_Bicentenario.JPG',
  imagen_autor: 'Javiermartinez76',
  imagen_licencia: 'CC BY-SA 3.0',
};

const obtenerImagenHito = (nombre) => IMAGENES_HITO[nombre] || cacheDinamica[nombre] || null;

/** Enriquece un array de hitos con imagen, descripción y atribución. */
export function enriquecerHitos(hitos) {
  return hitos.map((h) => {
    const img = obtenerImagenHito(h.nombre_hito);
    if (!img) {
      return {
        ...h,
        ...FALLBACK_HITO,
        descripcion: `Hito patrimonial ubicado en ${h.nombre_parroquia || h.nombre_municipio || 'Venezuela'}.`,
      };
    }
    return { ...h, ...img };
  });
}

/** Enriquece un solo hito. */
export function enriquecerHito(hito) {
  if (!hito) return hito;
  const img = obtenerImagenHito(hito.nombre_hito);
  if (!img) {
    return {
      ...hito,
      ...FALLBACK_HITO,
      descripcion: `Hito patrimonial ubicado en ${hito.nombre_parroquia || hito.nombre_municipio || 'Venezuela'}.`,
    };
  }
  return { ...hito, ...img };
}

/** Enriquece un array de rutas con imagen, descripción e itinerario formateado. */
export function enriquecerRutas(rutas) {
  return rutas.map((r) => {
    const img = IMAGENES_RUTA[r.nombre_ruta];
    const hitos = Array.isArray(r.hitos) ? r.hitos : [];
    const primerHitoImg = hitos.length > 0 ? obtenerImagenHito(hitos[0].nombre_hito)?.imagen_url : null;

    const itinerario = hitos
      .sort((a, b) => (a.orden_recorrido || 0) - (b.orden_recorrido || 0))
      .map((h) => ({
        orden_recorrido: h.orden_recorrido,
        nombre_hito: h.nombre_hito,
        parroquia: h.nombre_parroquia || '—',
        duracion_parada: `${Math.round((r.duracion_estimada || 180) / Math.max(hitos.length, 1))} min`,
        acceso: h.es_libre_acceso ? 'Libre acceso' : h.hora_apertura_hito && h.horario_cierre_hito
          ? `${h.hora_apertura_hito} - ${h.horario_cierre_hito}`
          : '—',
      }));

    return {
      ...r,
      imagen: img?.imagen || primerHitoImg || FALLBACK_HITO.imagen_url,
      descripcion: img?.descripcion || `Ruta turística por ${r.nombre_estado}.`,
      itinerario,
    };
  });
}
