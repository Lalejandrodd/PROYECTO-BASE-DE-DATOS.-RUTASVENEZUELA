-- 13_seed_datos_prueba.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Carga extendida e idempotente de datos de prueba con volumen significativo,
-- realista y coherente del contexto turístico y urbano venezolano.
SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- 1. ESTADOS ADICIONALES (R1)
-- ============================================================================
INSERT INTO estado (nombre_estado) VALUES
    ('Aragua'),
    ('Dependencias Federales'),
    ('Bolívar'),
    ('Carabobo'),
    ('Lara'),
    ('Nueva Esparta'),
    ('Táchira'),
    ('Anzoátegui')
ON CONFLICT (nombre_estado) DO NOTHING;

-- ============================================================================
-- 2. MUNICIPIOS ADICIONALES (R2)
-- ============================================================================
INSERT INTO municipio (id_estado, nombre_municipio)
SELECT e.id_estado, v.nombre_municipio
FROM (VALUES
    ('Aragua',                 'Tovar'),
    ('Aragua',                 'José Rafael Revenga'),
    ('Aragua',                 'Girardot'),
    ('Dependencias Federales', 'Archipiélago Los Roques'),
    ('Miranda',                'Chacao'),
    ('Miranda',                'El Hatillo'),
    ('Bolívar',                'Gran Sabana'),
    ('Bolívar',                'Angostura del Orinoco'),
    ('Carabobo',               'Libertador'),
    ('Carabobo',               'Valencia'),
    ('Lara',                   'Iribarren'),
    ('Nueva Esparta',          'Maneiro'),
    ('Nueva Esparta',          'García'),
    ('Táchira',                'Jáuregui'),
    ('Anzoátegui',             'Sotillo'),
    ('Anzoátegui',             'Simón Bolívar')
) AS v (nombre_estado, nombre_municipio)
JOIN estado e ON e.nombre_estado = v.nombre_estado
ON CONFLICT (id_estado, nombre_municipio) DO NOTHING;

-- ============================================================================
-- 3. PARROQUIAS ADICIONALES (R3)
-- ============================================================================
INSERT INTO parroquia (id_estado, id_municipio, nombre_parroquia)
SELECT m.id_estado, m.id_municipio, v.nombre_parroquia
FROM (VALUES
    ('Aragua',                 'Tovar',                   'Tovar'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo'),
    ('Aragua',                 'Girardot',                'Las Delicias'),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque'),
    ('Miranda',                'Chacao',                  'Chacao'),
    ('Miranda',                'El Hatillo',              'El Hatillo'),
    ('Distrito Capital',       'Libertador',              'El Recreo'),
    ('Distrito Capital',       'Libertador',              'San Agustín'),
    ('Bolívar',                'Gran Sabana',             'Santa Elena de Uairén'),
    ('Bolívar',                'Angostura del Orinoco',   'Catedral'),
    ('Carabobo',               'Libertador',              'Tocuyito'),
    ('Carabobo',               'Valencia',                'San José'),
    ('Lara',                   'Iribarren',               'Santa Rosa'),
    ('Lara',                   'Iribarren',               'Catedral'),
    ('Nueva Esparta',          'Maneiro',                 'Aguirre'),
    ('Nueva Esparta',          'García',                  'El Valle del Espíritu Santo'),
    ('Táchira',                'Jáuregui',                'La Grita'),
    ('Anzoátegui',             'Sotillo',                 'Puerto La Cruz'),
    ('Anzoátegui',             'Simón Bolívar',           'El Carmen')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
ON CONFLICT (id_estado, id_municipio, nombre_parroquia) DO NOTHING;

-- ============================================================================
-- 4. HITOS DE INTERÉS TURÍSTICO Y CULTURAL (R4)
--    Incluye los 4 hitos solicitados + hitos representativos de Venezuela
-- ============================================================================
INSERT INTO hito (
    id_estado, id_municipio, id_parroquia, nombre_hito,
    latitud_hito, longitud_hito, elevacion_hito, estado_operativo_hito,
    es_libre_acceso, hora_apertura_hito, horario_cierre_hito
)
SELECT p.id_estado, p.id_municipio, p.id_parroquia, v.nombre_hito,
       v.latitud_hito, v.longitud_hito, v.elevacion_hito, v.estado_operativo_hito,
       v.es_libre_acceso, v.hora_apertura_hito::TIME, v.horario_cierre_hito::TIME
FROM (VALUES
    -- Hitos solicitados explícitamente
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques',                   11.946500, -66.674200,   18.00, 'disponible', TRUE,  NULL,    NULL),
    ('Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar',                       10.405800, -67.289600, 1890.00, 'disponible', TRUE,  NULL,    NULL),
    ('Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural',   10.435200, -66.857600,  960.00, 'disponible', FALSE, '09:00', '17:00'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa',                  10.228600, -67.272200,  550.00, 'disponible', FALSE, '09:00', '16:30'),

    -- Complementos y volumen significativo en todo el territorio
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Cayo Franciskí',                         11.954200, -66.652800,    2.00, 'disponible', TRUE,  NULL,    NULL),
    ('Aragua',                 'Tovar',                   'Tovar',        'Iglesia San Nicolás de Bari',            10.406300, -67.289900, 1895.00, 'disponible', FALSE, '08:00', '18:00'),
    ('Aragua',                 'Girardot',                'Las Delicias', 'Zoológico de Las Delicias',              10.289200, -67.575400,  510.00, 'disponible', FALSE, '09:00', '16:00'),
    ('Miranda',                'Chacao',                  'Chacao',       'Parque Nacional El Ávila - Sabas Nieves', 10.517400, -66.852900, 1330.00, 'disponible', TRUE,  NULL,    NULL),
    ('Miranda',                'El Hatillo',              'El Hatillo',   'Casco Histórico de El Hatillo',            10.424300, -66.826000, 1130.00, 'disponible', TRUE,  NULL,    NULL),
    ('Distrito Capital',       'Libertador',              'El Recreo',    'Teleférico Warairarepano (Maripérez)',   10.514200, -66.885600, 1020.00, 'disponible', FALSE, '09:00', '19:00'),
    ('Distrito Capital',       'Libertador',              'San Agustín',  'Teatro Teresa Carreño',                  10.499100, -66.898100,  890.00, 'disponible', FALSE, '09:00', '18:00'),
    ('Distrito Capital',       'Libertador',              'San Agustín',  'Museo de Arte Contemporáneo de Caracas', 10.498600, -66.899800,  890.00, 'disponible', FALSE, '10:00', '17:00'),
    ('Bolívar',                'Gran Sabana',             'Santa Elena de Uairén', 'Mirador Salto Ángel (Kerepacupai Vená)', 5.970100, -62.536200, 1020.00, 'disponible', TRUE, NULL, NULL),
    ('Bolívar',                'Angostura del Orinoco',   'Catedral',     'Puente Angostura',                        8.144400, -63.599200,   55.00, 'disponible', TRUE,  NULL,    NULL),
    ('Carabobo',               'Libertador',              'Tocuyito',     'Monumento Campo de Carabobo',            10.004600, -68.165300,  520.00, 'disponible', FALSE, '08:00', '17:00'),
    ('Carabobo',               'Valencia',                'San José',     'Acuario de Valencia',                    10.178300, -68.021100,  495.00, 'disponible', FALSE, '09:00', '16:30'),
    ('Lara',                   'Iribarren',               'Santa Rosa',   'Monumento a la Divina Pastora',          10.072500, -69.286900,  580.00, 'disponible', TRUE,  NULL,    NULL),
    ('Lara',                   'Iribarren',               'Catedral',     'Flor de Venezuela',                      10.068400, -69.283600,  570.00, 'disponible', FALSE, '09:00', '17:30'),
    ('Nueva Esparta',          'Maneiro',                 'Aguirre',      'Castillo San Carlos de Borromeo',        10.996400, -63.796700,   12.00, 'disponible', FALSE, '09:00', '17:00'),
    ('Nueva Esparta',          'García',                  'El Valle del Espíritu Santo', 'Basílica Menor Nuestra Señora del Valle', 10.981400, -63.882500, 65.00, 'disponible', FALSE, '07:00', '18:00'),
    ('Táchira',                'Jáuregui',                'La Grita',     'Santuario del Santo Cristo de La Grita',  8.136700, -71.984400, 1440.00, 'disponible', FALSE, '07:00', '18:00'),
    ('Anzoátegui',             'Sotillo',                 'Puerto La Cruz', 'Paseo de la Cruz y el Mar',            10.220600, -64.633100,    4.00, 'disponible', TRUE,  NULL,    NULL),
    ('Anzoátegui',             'Simón Bolívar',           'El Carmen',    'Casa Fuerte de Barcelona',               10.133300, -64.685800,   15.00, 'en restauración', FALSE, '09:00', '16:00')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito,
            latitud_hito, longitud_hito, elevacion_hito, estado_operativo_hito,
            es_libre_acceso, hora_apertura_hito, horario_cierre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
ON CONFLICT (id_estado, id_municipio, id_parroquia, nombre_hito) DO NOTHING;

-- ============================================================================
-- 5. CATEGORÍAS DE HITOS (R5)
-- ============================================================================
INSERT INTO hito_categoria (id_estado, id_municipio, id_parroquia, id_hito, categoria_hito)
SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.categoria_hito
FROM (VALUES
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques',                   'monumento religioso'),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques',                   'mirador'),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques',                   'patrimonio natural'),
    ('Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar',                       'casco histórico'),
    ('Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar',                       'arquitectura colonial'),
    ('Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar',                       'turismo gastronómico'),
    ('Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural',   'museo'),
    ('Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural',   'parque cultural'),
    ('Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural',   'hacienda histórica'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa',                  'hacienda histórica'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa',                  'turismo gastronómico'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa',                  'patrimonio industrial'),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Cayo Franciskí',                         'patrimonio natural'),
    ('Aragua',                 'Tovar',                   'Tovar',        'Iglesia San Nicolás de Bari',            'iglesia'),
    ('Aragua',                 'Girardot',                'Las Delicias', 'Zoológico de Las Delicias',              'parque recreacional'),
    ('Miranda',                'Chacao',                  'Chacao',       'Parque Nacional El Ávila - Sabas Nieves', 'patrimonio natural'),
    ('Miranda',                'El Hatillo',              'El Hatillo',   'Casco Histórico de El Hatillo',            'casco histórico'),
    ('Distrito Capital',       'Libertador',              'El Recreo',    'Teleférico Warairarepano (Maripérez)',   'mirador'),
    ('Distrito Capital',       'Libertador',              'San Agustín',  'Teatro Teresa Carreño',                  'edificio institucional'),
    ('Distrito Capital',       'Libertador',              'San Agustín',  'Museo de Arte Contemporáneo de Caracas', 'museo'),
    ('Bolívar',                'Gran Sabana',             'Santa Elena de Uairén', 'Mirador Salto Ángel (Kerepacupai Vená)', 'patrimonio natural'),
    ('Bolívar',                'Angostura del Orinoco',   'Catedral',     'Puente Angostura',                       'monumento histórico'),
    ('Carabobo',               'Libertador',              'Tocuyito',     'Monumento Campo de Carabobo',            'monumento histórico'),
    ('Carabobo',               'Valencia',                'San José',     'Acuario de Valencia',                    'parque recreacional'),
    ('Lara',                   'Iribarren',               'Santa Rosa',   'Monumento a la Divina Pastora',          'monumento religioso'),
    ('Lara',                   'Iribarren',               'Catedral',     'Flor de Venezuela',                      'arquitectura contemporánea'),
    ('Nueva Esparta',          'Maneiro',                 'Aguirre',      'Castillo San Carlos de Borromeo',        'fortificación'),
    ('Nueva Esparta',          'García',                  'El Valle del Espíritu Santo', 'Basílica Menor Nuestra Señora del Valle', 'iglesia'),
    ('Táchira',                'Jáuregui',                'La Grita',     'Santuario del Santo Cristo de La Grita', 'iglesia'),
    ('Anzoátegui',             'Sotillo',                 'Puerto La Cruz', 'Paseo de la Cruz y el Mar',            'bulevar costero'),
    ('Anzoátegui',             'Simón Bolívar',           'El Carmen',    'Casa Fuerte de Barcelona',               'monumento histórico')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito, categoria_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito
ON CONFLICT (id_estado, id_municipio, id_parroquia, id_hito, categoria_hito) DO NOTHING;

-- ============================================================================
-- 6. PUNTOS DE ANCLAJE AR (R6)
-- ============================================================================
INSERT INTO punto_de_anclaje (
    id_recurso_tridimensional, latitud, longitud, altitud,
    azimut, inclinacion, rotacion, radio_activacion, escala,
    id_estado, id_municipio, id_parroquia, id_hito
)
SELECT v.id_recurso_tridimensional, v.latitud, v.longitud, v.altitud,
       v.azimut, v.inclinacion, v.rotacion, v.radio_activacion, v.escala,
       h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito
FROM (VALUES
    ('MODELO3D-VIRGEN-LOS-ROQUES',       11.946500, -66.674200, 3.00, 120.00,  5.00, 0.00, 35.00, 1.250, 'Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques'),
    ('RECONSTRUCCION-COLONIA-TOVAR-1843', 10.405800, -67.289600, 2.50,  60.00,  0.00, 0.00, 45.00, 1.500, 'Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar'),
    ('MODELO3D-HACIENDA-TRINIDAD',       10.435200, -66.857600, 2.00, 180.00,  0.00, 0.00, 30.00, 1.200, 'Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural'),
    ('MODELO3D-HACIENDA-SANTA-TERESA',   10.228600, -67.272200, 2.20,  90.00,  0.00, 0.00, 40.00, 1.400, 'Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa'),
    ('MODELO3D-CAMPO-CARABOBO',          10.004600, -68.165300, 4.00,   0.00,  5.00, 0.00, 60.00, 2.000, 'Carabobo',               'Libertador',              'Tocuyito',     'Monumento Campo de Carabobo'),
    ('MODELO3D-FLOR-VENEZUELA',          10.068400, -69.283600, 3.50, 210.00, 10.00, 0.00, 35.00, 1.300, 'Lara',                   'Iribarren',               'Catedral',     'Flor de Venezuela'),
    ('MODELO3D-SALTO-ANGEL-AR',           5.970100, -62.536200, 5.00, 315.00, -5.00, 0.00, 80.00, 2.500, 'Bolívar',                'Gran Sabana',             'Santa Elena de Uairén', 'Mirador Salto Ángel (Kerepacupai Vená)')
) AS v (id_recurso_tridimensional, latitud, longitud, altitud,
            azimut, inclinacion, rotacion, radio_activacion, escala,
            nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito
ON CONFLICT (id_recurso_tridimensional) DO NOTHING;

-- ============================================================================
-- 7. RUTAS TURÍSTICAS (R7) + ESPECIALIZACIONES FIJA (R8) Y DINÁMICA (R9/R10)
-- ============================================================================
INSERT INTO ruta (id_estado, id_municipio, nombre_ruta, duracion_estimada, nivel_dificultad, mejor_horario_inicio)
SELECT m.id_estado, m.id_municipio, v.nombre_ruta, v.duracion_estimada,
       v.nivel_dificultad, v.mejor_horario_inicio::TIME
FROM (VALUES
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',           240, 'bajo',  '08:30'),
    ('Aragua',                 'Tovar',                   'Ruta de Montaña y Haciendas',       330, 'medio', '08:00'),
    ('Miranda',                'Baruta',                  'Ruta Cultural de Baruta',           180, 'bajo',  '09:30'),
    ('Distrito Capital',       'Libertador',              'Ruta de los Museos y Teleférico',   260, 'medio', '09:00'),
    ('Bolívar',                'Gran Sabana',             'Ruta de la Gran Sabana',            480, 'alto',  '07:00'),
    ('Carabobo',               'Libertador',              'Ruta Histórica de Carabobo',        210, 'bajo',  '08:30'),
    ('Lara',                   'Iribarren',               'Ruta de la Fe y Arquitectura',      190, 'bajo',  '09:00'),
    ('Nueva Esparta',          'Maneiro',                 'Ruta Insular de Margarita',         240, 'bajo',  '08:30'),
    ('Aragua',                 'Tovar',                   'Mi Escapada a la Colonia Tovar',    200, 'bajo',  '10:00')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, duracion_estimada, nivel_dificultad, mejor_horario_inicio)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
ON CONFLICT (id_estado, id_municipio, nombre_ruta) DO NOTHING;

-- R8 RUTA_FIJA
INSERT INTO ruta_fija (id_estado, id_municipio, id_ruta, guia_curador)
SELECT r.id_estado, r.id_municipio, r.id_ruta, v.guia_curador
FROM (VALUES
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',         'Instituto Nacional de Parques'),
    ('Aragua',                 'Tovar',                   'Ruta de Montaña y Haciendas',     'Asociación Turística Colonia Tovar'),
    ('Miranda',                'Baruta',                  'Ruta Cultural de Baruta',         'Fundación Hacienda La Trinidad'),
    ('Distrito Capital',       'Libertador',              'Ruta de los Museos y Teleférico', 'Red de Museos de Caracas'),
    ('Bolívar',                'Gran Sabana',             'Ruta de la Gran Sabana',          'Ecoturismo Pemón Canaima'),
    ('Carabobo',               'Libertador',              'Ruta Histórica de Carabobo',      'Academia de Historia de Carabobo'),
    ('Lara',                   'Iribarren',               'Ruta de la Fe y Arquitectura',    'Corporación de Turismo de Lara'),
    ('Nueva Esparta',          'Maneiro',                 'Ruta Insular de Margarita',       'Instituto de Cultura de Nueva Esparta')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, guia_curador)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
ON CONFLICT (id_estado, id_municipio, id_ruta) DO NOTHING;

-- R9 RUTA_DINAMICA
INSERT INTO ruta_dinamica (id_estado, id_municipio, id_ruta, id_visitante)
SELECT r.id_estado, r.id_municipio, r.id_ruta, vis.id_visitante
FROM (VALUES
    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar', 'cédula', '18456321')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, tipo_doc, nro_doc)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
JOIN visitante vis ON vis.tipo_doc_visitante = v.tipo_doc AND vis.nro_doc_visitante = v.nro_doc
ON CONFLICT (id_estado, id_municipio, id_ruta) DO NOTHING;

-- R10 RUTA_DINAMICA_PREFERENCIAS
INSERT INTO ruta_dinamica_preferencias (id_estado, id_municipio, id_ruta, preferencias_de_transporte)
SELECT r.id_estado, r.id_municipio, r.id_ruta, v.pref
FROM (VALUES
    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar', 'a pie'),
    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar', 'vehículo adaptado')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, pref)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
ON CONFLICT (id_estado, id_municipio, id_ruta, preferencias_de_transporte) DO NOTHING;

-- ============================================================================
-- 8. INCLUYE (R11): itinerarios conectando los hitos en orden
-- ============================================================================
INSERT INTO incluye (
    id_estado_ruta, id_municipio_ruta, id_ruta,
    id_estado_hito, id_municipio_hito, id_parroquia, id_hito, orden_recorrido
)
SELECT r.id_estado, r.id_municipio, r.id_ruta,
       h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.orden
FROM (VALUES
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',
     'Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque', 'Virgen de los Roques', 1),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',
     'Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque', 'Cayo Franciskí', 2),

    ('Aragua', 'Tovar', 'Ruta de Montaña y Haciendas',
     'Aragua', 'Tovar', 'Tovar', 'La Colonia Tovar', 1),
    ('Aragua', 'Tovar', 'Ruta de Montaña y Haciendas',
     'Aragua', 'Tovar', 'Tovar', 'Iglesia San Nicolás de Bari', 2),
    ('Aragua', 'Tovar', 'Ruta de Montaña y Haciendas',
     'Aragua', 'José Rafael Revenga', 'El Consejo', 'Hacienda Santa Teresa', 3),

    ('Miranda', 'Baruta', 'Ruta Cultural de Baruta',
     'Miranda', 'Baruta', 'Baruta', 'Plaza Bolívar de Baruta', 1),
    ('Miranda', 'Baruta', 'Ruta Cultural de Baruta',
     'Miranda', 'Baruta', 'Baruta', 'Hacienda La Trinidad Parque Cultural', 2),
    ('Miranda', 'Baruta', 'Ruta Cultural de Baruta',
     'Miranda', 'El Hatillo', 'El Hatillo', 'Casco Histórico de El Hatillo', 3),

    ('Distrito Capital', 'Libertador', 'Ruta de los Museos y Teleférico',
     'Distrito Capital', 'Libertador', 'San Agustín', 'Museo de Arte Contemporáneo de Caracas', 1),
    ('Distrito Capital', 'Libertador', 'Ruta de los Museos y Teleférico',
     'Distrito Capital', 'Libertador', 'San Agustín', 'Teatro Teresa Carreño', 2),
    ('Distrito Capital', 'Libertador', 'Ruta de los Museos y Teleférico',
     'Distrito Capital', 'Libertador', 'El Recreo', 'Teleférico Warairarepano (Maripérez)', 3),

    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar',
     'Aragua', 'Tovar', 'Tovar', 'La Colonia Tovar', 1),
    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar',
     'Aragua', 'José Rafael Revenga', 'El Consejo', 'Hacienda Santa Teresa', 2),

    ('Lara', 'Iribarren', 'Ruta de la Fe y Arquitectura',
     'Lara', 'Iribarren', 'Santa Rosa', 'Monumento a la Divina Pastora', 1),
    ('Lara', 'Iribarren', 'Ruta de la Fe y Arquitectura',
     'Lara', 'Iribarren', 'Catedral', 'Flor de Venezuela', 2),

    ('Nueva Esparta', 'Maneiro', 'Ruta Insular de Margarita',
     'Nueva Esparta', 'Maneiro', 'Aguirre', 'Castillo San Carlos de Borromeo', 1),
    ('Nueva Esparta', 'Maneiro', 'Ruta Insular de Margarita',
     'Nueva Esparta', 'García', 'El Valle del Espíritu Santo', 'Basílica Menor Nuestra Señora del Valle', 2)
) AS v (er_nom, mr_nom, ruta_nom, eh_nom, mh_nom, ph_nom, hito_nom, orden)
JOIN estado er ON er.nombre_estado = v.er_nom
JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.mr_nom
JOIN ruta r ON (r.id_estado, r.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND r.nombre_ruta = v.ruta_nom
JOIN estado eh ON eh.nombre_estado = v.eh_nom
JOIN municipio mh ON mh.id_estado = eh.id_estado AND mh.nombre_municipio = v.mh_nom
JOIN parroquia ph ON (ph.id_estado, ph.id_municipio) = (mh.id_estado, mh.id_municipio)
     AND ph.nombre_parroquia = v.ph_nom
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (ph.id_estado, ph.id_municipio, ph.id_parroquia)
     AND h.nombre_hito = v.hito_nom
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 9. ENCABEZA (R12) Y COMPLETA (R13)
-- ============================================================================
INSERT INTO encabeza (id_guia, id_estado, id_municipio, id_ruta)
SELECT g.id_guia, r.id_estado, r.id_municipio, r.id_ruta
FROM (VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'Miranda',                'Baruta',                  'Ruta Cultural de Baruta'),
    ('RTN-0023456', 'LIC-2018-0789', 'Aragua',                 'Tovar',                   'Ruta de Montaña y Haciendas'),
    ('RTN-0034567', 'LIC-2021-0123', 'Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques')
) AS v (nro_rtn, licencia, er_nom, mr_nom, ruta_nom)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia
JOIN estado er ON er.nombre_estado = v.er_nom
JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.mr_nom
JOIN ruta r ON (r.id_estado, r.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND r.nombre_ruta = v.ruta_nom
ON CONFLICT DO NOTHING;

INSERT INTO completa (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio, fecha_hora_fin)
SELECT vis.id_visitante, r.id_estado, r.id_municipio, r.id_ruta,
       v.inicio::TIMESTAMP, v.fin::TIMESTAMP
FROM (VALUES
    ('cédula',    '18456321', 'Miranda',                'Baruta',                  'Ruta Cultural de Baruta',         '2026-11-10 09:30:00', '2026-11-10 12:15:00'),
    ('cédula',    '21789456', 'Aragua',                 'Tovar',                   'Ruta de Montaña y Haciendas',     '2026-11-12 08:15:00', '2026-11-12 13:45:00'),
    ('pasaporte', '12345678', 'Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',         '2026-11-15 08:45:00', '2026-11-15 12:30:00'),
    ('cédula',    '24123987', 'Distrito Capital',       'Libertador',              'Ruta de los Museos y Teleférico', '2026-11-20 09:10:00', NULL)
) AS v (tipo_doc, nro_doc, er_nom, mr_nom, ruta_nom, inicio, fin)
JOIN visitante vis ON vis.tipo_doc_visitante = v.tipo_doc AND vis.nro_doc_visitante = v.nro_doc
JOIN estado er ON er.nombre_estado = v.er_nom
JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.mr_nom
JOIN ruta r ON (r.id_estado, r.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND r.nombre_ruta = v.ruta_nom
ON CONFLICT (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio) DO NOTHING;

INSERT INTO visitante (tipo_doc_visitante, nro_doc_visitante, nombres_visitante, apellidos_visitante, pais_de_origen,
                       idioma_nativo, grupo_sanguineo, accesibilidad_visitante, telefono_visitante)
SELECT CASE WHEN i % 6 = 0 THEN 'pasaporte' ELSE 'cédula' END,
       CASE WHEN i % 6 = 0 THEN 'PA00' || lpad((7000 + i)::text, 4, '0') ELSE (26000000 + i)::text END,
       x.n[i % 12 + 1], x.a[(i * 5) % 12 + 1],
       CASE WHEN i % 6 = 0 THEN (ARRAY['Colombia', 'España', 'Italia', 'Chile'])[(i / 6) % 4 + 1] ELSE 'Venezuela' END,
       CASE WHEN i % 12 = 0 THEN 'inglés' ELSE 'español' END,
       (ARRAY['O+', 'A+', 'B+', 'O-', 'AB+', 'A-'])[i % 6 + 1],
       (ARRAY['Ninguna', 'Ninguna', 'Movilidad reducida', 'Ninguna', 'Discapacidad visual', 'Ninguna'])[i % 6 + 1],
       '0414-' || lpad((5500000 + i * 137)::text, 7, '0')
  FROM generate_series(1, 24) i,
       LATERAL (SELECT ARRAY['María', 'José', 'Carlos', 'Andreína', 'Luis', 'Yusmary', 'Pedro', 'Gabriela', 'Rafael', 'Daniela', 'Miguel', 'Valentina'] AS n,
                       ARRAY['Rodríguez', 'González', 'Pérez', 'Hernández', 'Martínez', 'Ramírez', 'Mendoza', 'Salazar', 'Rojas', 'Figueroa', 'Silva', 'Contreras'] AS a) x
ON CONFLICT DO NOTHING;

INSERT INTO completa (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio, fecha_hora_fin)
SELECT v.id_visitante, r.id_estado, r.id_municipio, r.id_ruta, t.ts, t.ts + make_interval(mins => r.duracion_estimada)
  FROM visitante v
  JOIN ruta r ON (v.id_visitante + r.id_ruta) % 3 = 0
 CROSS JOIN LATERAL (SELECT timestamp '2026-09-01 08:00'
                            + ((v.id_visitante * 7 + r.id_ruta * 11) % 80) * interval '1 day'
                            + (r.id_ruta % 4) * interval '1 hour' AS ts) t
 WHERE v.nro_doc_visitante ~ '^(26[0-9]{6}|PA00[0-9]{4})$'
ON CONFLICT DO NOTHING;

INSERT INTO pasa_por (id_visitante, id_estado, id_municipio, id_parroquia, id_hito, fecha_hora_paso)
SELECT c.id_visitante, i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito,
       c.fecha_hora_inicio + (i.orden_recorrido - 1) * (c.fecha_hora_fin - c.fecha_hora_inicio) / n.k::float8
  FROM completa c
  JOIN visitante v ON v.id_visitante = c.id_visitante AND v.nro_doc_visitante ~ '^(26[0-9]{6}|PA00[0-9]{4})$'
  JOIN incluye i ON (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
 CROSS JOIN LATERAL (SELECT count(*) AS k FROM incluye x
                      WHERE (x.id_estado_ruta, x.id_municipio_ruta, x.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)) n
ON CONFLICT DO NOTHING;

INSERT INTO evaluacion (codigo_resena, calificacion, seguridad_percibida, fecha_emision, opinion, marca_verificada_recorr,
                        id_visitante, id_estado_ruta, id_municipio_ruta, id_ruta)
SELECT 'RES-' || lpad((100 + row_number() OVER (ORDER BY c.id_visitante, c.id_ruta))::text, 4, '0'),
       (ARRAY[3, 3, 4, 4, 4, 5, 5])[(c.id_visitante + c.id_ruta * 3) % 7 + 1],
       (ARRAY[3, 4, 4, 4, 5, 5, 5])[(c.id_visitante * 2 + c.id_ruta) % 7 + 1],
       c.fecha_hora_fin::date + 1,
       (ARRAY['Recorrido bien organizado y con buena señalización.', 'Los hitos se disfrutan mucho; conviene llevar agua.',
              'Excelente para ir en familia, tramos cómodos.', 'Muy buena narración histórica del guía.',
              'Algunos tramos requieren calzado adecuado.', 'Seguro durante el día; recomiendo salir temprano.'])[(c.id_visitante + c.id_ruta) % 6 + 1],
       TRUE, c.id_visitante, c.id_estado, c.id_municipio, c.id_ruta
  FROM completa c
  JOIN visitante v ON v.id_visitante = c.id_visitante AND v.nro_doc_visitante ~ '^(26[0-9]{6}|PA00[0-9]{4})$'
 WHERE (c.id_visitante * 3 + c.id_ruta) % 5 < 3
ON CONFLICT DO NOTHING;

INSERT INTO incidencia (fecha_deteccion, hora_deteccion, fecha_estimada_resolucion, narrativa, estado_incidencia, nivel_de_severidad,
                        id_reportante, id_estado, id_municipio, id_parroquia, id_hito,
                        rif_institucion_verifica, fecha_de_verificacion, rif_institucion_cierra, fecha_cierre)
SELECT d.f, time '08:30' + (h.k % 6) * interval '1 hour',
       CASE e.s WHEN 'activo' THEN date '2026-12-20' + h.k::int ELSE d.f + 15 END,
       (ARRAY['Trabajos de restauración que limitan el acceso.', 'Falla del suministro eléctrico en el recinto.',
              'Derrumbe parcial en el sendero de acceso.', 'Cierre temporal por manifestación en la zona.',
              'Deterioro de la señalización del hito.'])[h.k % 5 + 1],
       e.s, (ARRAY['bajo', 'medio', 'crítico'])[h.k % 3 + 1],
       rp.ids[1 + h.k % cardinality(rp.ids)], h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
       CASE WHEN e.s = 'preliminar' THEN NULL ELSE ins.rif END, CASE WHEN e.s = 'preliminar' THEN NULL ELSE d.f + 1 END,
       CASE WHEN e.s = 'resuelto' THEN ins.rif END, CASE WHEN e.s = 'resuelto' THEN d.f + 6 END
  FROM (SELECT *, row_number() OVER (ORDER BY id_estado, id_municipio, id_parroquia, id_hito) AS k FROM hito) h
 CROSS JOIN LATERAL (SELECT date '2026-10-01' + h.k::int AS f) d
 CROSS JOIN LATERAL (SELECT (ARRAY['preliminar', 'activo', 'resuelto'])[(h.k / 2) % 3 + 1] AS s) e
 CROSS JOIN (SELECT array_agg(id_reportante ORDER BY id_reportante) AS ids FROM reportante) rp
 CROSS JOIN (SELECT min(rif_institucion) AS rif FROM institucion) ins
 WHERE h.k % 2 = 0 AND h.k <= 16
   AND NOT EXISTS (SELECT 1 FROM incidencia x WHERE x.fecha_deteccion = d.f AND x.id_hito = h.id_hito);

COMMIT;
