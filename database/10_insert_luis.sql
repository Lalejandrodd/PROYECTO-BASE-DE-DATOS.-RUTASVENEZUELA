-- 10_insert_luis.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Datos de prueba de R1-R13: territorio, hitos, anclajes y rutas (coordenadas aproximadas).
-- Los ids los genera la identidad; las FK se resuelven con JOIN por los nombres (claves candidatas).
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R1 ESTADO
INSERT INTO estado (nombre_estado) VALUES
    ('Distrito Capital'), ('Miranda'), ('Mérida'), ('Zulia'), ('Falcón'), ('Sucre');
 
-- R2 MUNICIPIO (Libertador y Sucre se repiten en estados distintos: RU4)
INSERT INTO municipio (id_estado, nombre_municipio)
SELECT e.id_estado, v.nombre_municipio
FROM (VALUES
    ('Distrito Capital', 'Libertador'),
    ('Miranda',          'Sucre'),
    ('Miranda',          'Baruta'),
    ('Mérida',           'Libertador'),
    ('Zulia',            'Maracaibo'),
    ('Zulia',            'Sucre'),
    ('Falcón',           'Miranda'),
    ('Sucre',            'Sucre')
) AS v (nombre_estado, nombre_municipio)
JOIN estado e ON e.nombre_estado = v.nombre_estado;
 
-- R3 PARROQUIA (Altagracia se repite en municipios distintos: RU4)
INSERT INTO parroquia (id_estado, id_municipio, nombre_parroquia)
SELECT m.id_estado, m.id_municipio, v.nombre_parroquia
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Catedral'),
    ('Distrito Capital', 'Libertador', 'San José'),
    ('Distrito Capital', 'Libertador', 'Altagracia'),
    ('Miranda',          'Sucre',      'Petare'),
    ('Miranda',          'Baruta',     'Baruta'),
    ('Mérida',           'Libertador', 'Sagrario'),
    ('Mérida',           'Libertador', 'Milla'),
    ('Mérida',           'Libertador', 'Los Nevados'),
    ('Zulia',            'Maracaibo',  'Chiquinquirá'),
    ('Zulia',            'Sucre',      'Bobures'),
    ('Falcón',           'Miranda',    'Santa Ana'),
    ('Falcón',           'Miranda',    'San Antonio'),
    ('Sucre',            'Sucre',      'Santa Inés'),
    ('Sucre',            'Sucre',      'Altagracia')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio;
 
-- R4 HITO (la Plaza Bolívar y la Estatua Ecuestre comparten coordenada: RU3)
INSERT INTO hito (id_estado, id_municipio, id_parroquia, nombre_hito,
                  latitud_hito, longitud_hito, elevacion_hito, estado_operativo_hito,
                  es_libre_acceso, hora_apertura_hito, horario_cierre_hito)
SELECT p.id_estado, p.id_municipio, p.id_parroquia, v.nombre_hito,
       v.latitud_hito, v.longitud_hito, v.elevacion_hito, v.estado_operativo_hito,
       v.es_libre_acceso, v.hora_apertura_hito::TIME, v.horario_cierre_hito::TIME
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Catedral',     'Plaza Bolívar de Caracas',                   10.506098, -66.914601, 910.00,  'disponible',               TRUE,  NULL,    NULL),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Estatua Ecuestre de Simón Bolívar',          10.506098, -66.914601, 910.00,  'disponible',               TRUE,  NULL,    NULL),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Catedral de Caracas',                        10.506300, -66.914300, 910.00,  'disponible',               FALSE, '08:00', '17:00'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Capitolio Nacional',                         10.506700, -66.913400, 905.00,  'en restauración',          FALSE, '09:00', '16:00'),
    ('Distrito Capital', 'Libertador', 'San José',     'Panteón Nacional',                           10.512800, -66.916700, 925.00,  'disponible',               FALSE, '09:00', '16:00'),
    ('Mérida',           'Libertador', 'Sagrario',     'Plaza Bolívar de Mérida',                    8.589800,  -71.156100, 1640.00, 'disponible',               TRUE,  NULL,    NULL),
    ('Mérida',           'Libertador', 'Sagrario',     'Catedral de Mérida',                         8.589900,  -71.155900, 1640.00, 'disponible',               FALSE, '07:00', '18:00'),
    ('Mérida',           'Libertador', 'Los Nevados',  'Pico Espejo',                                8.533900,  -71.050000, 4765.00, 'clausurado temporalmente', FALSE, '08:00', '14:00'),
    ('Zulia',            'Maracaibo',  'Chiquinquirá', 'Basílica de Nuestra Señora de Chiquinquirá', 10.666600, -71.612400, 6.00,    'disponible',               FALSE, '06:30', '19:00'),
    ('Zulia',            'Sucre',      'Bobures',      'Plaza Bolívar de Bobures',                   9.238100,  -71.113100, 8.00,    'disponible',               TRUE,  NULL,    NULL),
    ('Falcón',           'Miranda',    'Santa Ana',    'Casa de las Ventanas de Hierro',             11.404700, -69.673600, 15.00,   'disponible',               FALSE, '09:00', '17:00'),
    ('Falcón',           'Miranda',    'San Antonio',  'Médanos de Coro',                            11.466700, -69.683300, 10.00,   'disponible',               TRUE,  NULL,    NULL),
    ('Sucre',            'Sucre',      'Santa Inés',   'Castillo de San Antonio de la Eminencia',    10.455800, -64.168700, 60.00,   'disponible',               FALSE, '08:00', '16:00'),
    ('Miranda',          'Sucre',      'Petare',       'Casco Histórico de Petare',                  10.478100, -66.815600, 850.00,  'disponible',               TRUE,  NULL,    NULL),
    ('Miranda',          'Baruta',     'Baruta',       'Plaza Bolívar de Baruta',                    10.435800, -66.878700, 900.00,  'disponible',               TRUE,  NULL,    NULL)
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito,
            latitud_hito, longitud_hito, elevacion_hito, estado_operativo_hito,
            es_libre_acceso, hora_apertura_hito, horario_cierre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia;
 
-- R5 HITO_CATEGORIA (todo hito tiene al menos una categoría: RH1)
INSERT INTO hito_categoria (id_estado, id_municipio, id_parroquia, id_hito, categoria_hito)
SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.categoria_hito
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Catedral',     'Plaza Bolívar de Caracas',                   'plaza'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Plaza Bolívar de Caracas',                   'monumento histórico'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Estatua Ecuestre de Simón Bolívar',          'monumento histórico'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Estatua Ecuestre de Simón Bolívar',          'obra de arte urbano'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Catedral de Caracas',                        'edificio religioso'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Catedral de Caracas',                        'patrimonio colonial'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Capitolio Nacional',                         'edificio institucional'),
    ('Distrito Capital', 'Libertador', 'San José',     'Panteón Nacional',                           'monumento histórico'),
    ('Mérida',           'Libertador', 'Sagrario',     'Plaza Bolívar de Mérida',                    'plaza'),
    ('Mérida',           'Libertador', 'Sagrario',     'Catedral de Mérida',                         'edificio religioso'),
    ('Mérida',           'Libertador', 'Los Nevados',  'Pico Espejo',                                'sitio natural'),
    ('Zulia',            'Maracaibo',  'Chiquinquirá', 'Basílica de Nuestra Señora de Chiquinquirá', 'edificio religioso'),
    ('Zulia',            'Sucre',      'Bobures',      'Plaza Bolívar de Bobures',                   'plaza'),
    ('Falcón',           'Miranda',    'Santa Ana',    'Casa de las Ventanas de Hierro',             'museo'),
    ('Falcón',           'Miranda',    'Santa Ana',    'Casa de las Ventanas de Hierro',             'patrimonio colonial'),
    ('Falcón',           'Miranda',    'San Antonio',  'Médanos de Coro',                            'sitio natural'),
    ('Sucre',            'Sucre',      'Santa Inés',   'Castillo de San Antonio de la Eminencia',    'monumento histórico'),
    ('Sucre',            'Sucre',      'Santa Inés',   'Castillo de San Antonio de la Eminencia',    'patrimonio colonial'),
    ('Miranda',          'Sucre',      'Petare',       'Casco Histórico de Petare',                  'casco histórico'),
    ('Miranda',          'Baruta',     'Baruta',       'Plaza Bolívar de Baruta',                    'plaza')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito, categoria_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
-- R6 PUNTO_DE_ANCLAJE
INSERT INTO punto_de_anclaje (id_recurso_tridimensional, latitud, longitud, altitud,
                              azimut, inclinacion, rotacion, radio_activacion,
                              escala, id_estado, id_municipio, id_parroquia,
                              id_hito)
SELECT v.id_recurso_tridimensional, v.latitud, v.longitud, v.altitud,
       v.azimut, v.inclinacion, v.rotacion, v.radio_activacion,
       v.escala, h.id_estado, h.id_municipio, h.id_parroquia,
       h.id_hito
FROM (VALUES
    ('MODELO3D-BOLIVAR-ECUESTRE-001',    10.506098, -66.914601, 2.00, 90.00,  0.00,  0.00,  25.00, 1.000, 'Distrito Capital', 'Libertador', 'Catedral',   'Estatua Ecuestre de Simón Bolívar'),
    ('RECONSTRUCCION-CATEDRAL-CCS-1800', 10.506300, -66.914300, 1.50, 180.00, 10.00, 0.00,  30.00, 1.500, 'Distrito Capital', 'Libertador', 'Catedral',   'Catedral de Caracas'),
    ('MODELO3D-CASTILLO-SAN-ANTONIO',    10.455800, -64.168700, 1.50, 270.00, -5.00, 0.00,  40.00, 2.000, 'Sucre',            'Sucre',      'Santa Inés', 'Castillo de San Antonio de la Eminencia'),
    ('RECONSTRUCCION-VENTANAS-HIERRO',   11.404700, -69.673600, 1.80, 45.00,  0.00,  15.00, 20.00, 1.000, 'Falcón',           'Miranda',    'Santa Ana',  'Casa de las Ventanas de Hierro')
) AS v (id_recurso_tridimensional, latitud, longitud, altitud,
            azimut, inclinacion, rotacion, radio_activacion,
            escala, nombre_estado, nombre_municipio, nombre_parroquia,
            nombre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
-- R7 RUTA (dos rutas llamadas Ruta del Cacao en municipios distintos: RU9)
INSERT INTO ruta (id_estado, id_municipio, nombre_ruta, duracion_estimada,
                  nivel_dificultad, mejor_horario_inicio)
SELECT m.id_estado, m.id_municipio, v.nombre_ruta, v.duracion_estimada,
       v.nivel_dificultad, v.mejor_horario_inicio::TIME
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 180, 'bajo',  '09:00'),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     360, 'alto',  '07:30'),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     240, 'medio', '08:30'),
    ('Sucre',            'Sucre',      'Ruta del Cacao',            300, 'medio', '08:00'),
    ('Zulia',            'Sucre',      'Ruta del Cacao',            270, 'medio', '08:00'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    150, 'bajo',  '10:00')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, duracion_estimada,
            nivel_dificultad, mejor_horario_inicio)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio;
 
-- R8 RUTA_FIJA
INSERT INTO ruta_fija (id_estado, id_municipio, id_ruta, guia_curador)
SELECT r.id_estado, r.id_municipio, r.id_ruta, v.guia_curador
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Instituto del Patrimonio Cultural'),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Club Andino de Mérida'),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Fundación Patrimonio Coriano'),
    ('Sucre',            'Sucre',      'Ruta del Cacao',            'Asociación de Cacaoteros de Sucre')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, guia_curador)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R9 RUTA_DINAMICA (creadas por visitantes)
INSERT INTO ruta_dinamica (id_estado, id_municipio, id_ruta, id_visitante)
SELECT r.id_estado, r.id_municipio, r.id_ruta, vt.id_visitante
FROM (VALUES
    ('Zulia',            'Sucre',      'Ruta del Cacao',         'cédula', '24123987'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial', 'cédula', '18456321')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, tipo_doc_visitante,
            nro_doc_visitante)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante;
 
-- R10 RUTA_DINAMICA_PREFERENCIAS
INSERT INTO ruta_dinamica_preferencias (id_estado, id_municipio, id_ruta, preferencias_de_transporte)
SELECT r.id_estado, r.id_municipio, r.id_ruta, v.preferencias_de_transporte
FROM (VALUES
    ('Zulia',            'Sucre',      'Ruta del Cacao',         'a pie'),
    ('Zulia',            'Sucre',      'Ruta del Cacao',         'transporte público'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial', 'a pie'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial', 'bicicleta')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, preferencias_de_transporte)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R11 INCLUYE (el hito de orden 1 está en el municipio de la ruta: RR3)
INSERT INTO incluye (id_estado_ruta, id_municipio_ruta, id_ruta, id_estado_hito,
                     id_municipio_hito, id_parroquia, id_hito, orden_recorrido)
SELECT rr.id_estado, rr.id_municipio, rr.id_ruta, hh.id_estado,
       hh.id_municipio, hh.id_parroquia, hh.id_hito, v.orden_recorrido
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Distrito Capital', 'Libertador', 'Catedral',    'Plaza Bolívar de Caracas',                1),
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Distrito Capital', 'Libertador', 'Catedral',    'Catedral de Caracas',                     2),
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Distrito Capital', 'Libertador', 'Catedral',    'Capitolio Nacional',                      3),
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Distrito Capital', 'Libertador', 'San José',    'Panteón Nacional',                        4),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Mérida',           'Libertador', 'Sagrario',    'Plaza Bolívar de Mérida',                 1),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Mérida',           'Libertador', 'Sagrario',    'Catedral de Mérida',                      2),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Mérida',           'Libertador', 'Los Nevados', 'Pico Espejo',                             3),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Falcón',           'Miranda',    'Santa Ana',   'Casa de las Ventanas de Hierro',          1),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Falcón',           'Miranda',    'San Antonio', 'Médanos de Coro',                         2),
    ('Sucre',            'Sucre',      'Ruta del Cacao',            'Sucre',            'Sucre',      'Santa Inés',  'Castillo de San Antonio de la Eminencia', 1),
    ('Zulia',            'Sucre',      'Ruta del Cacao',            'Zulia',            'Sucre',      'Bobures',     'Plaza Bolívar de Bobures',                1),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Distrito Capital', 'Libertador', 'Catedral',    'Estatua Ecuestre de Simón Bolívar',       1),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Distrito Capital', 'Libertador', 'San José',    'Panteón Nacional',                        2),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Distrito Capital', 'Libertador', 'Catedral',    'Catedral de Caracas',                     3)
) AS v (nombre_estado_ruta, nombre_municipio_ruta, nombre_ruta, nombre_estado_hito,
            nombre_municipio_hito, nombre_parroquia, nombre_hito, orden_recorrido)
JOIN estado er ON er.nombre_estado = v.nombre_estado_ruta
JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.nombre_municipio_ruta
JOIN ruta rr ON (rr.id_estado, rr.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND rr.nombre_ruta = v.nombre_ruta
JOIN estado eh ON eh.nombre_estado = v.nombre_estado_hito
JOIN municipio mh ON mh.id_estado = eh.id_estado AND mh.nombre_municipio = v.nombre_municipio_hito
JOIN parroquia ph ON (ph.id_estado, ph.id_municipio) = (mh.id_estado, mh.id_municipio)
     AND ph.nombre_parroquia = v.nombre_parroquia
JOIN hito hh ON (hh.id_estado, hh.id_municipio, hh.id_parroquia) = (ph.id_estado, ph.id_municipio, ph.id_parroquia)
     AND hh.nombre_hito = v.nombre_hito;
 
-- R12 ENCABEZA (guía - ruta)
INSERT INTO encabeza (id_guia, id_estado, id_municipio, id_ruta)
SELECT g.id_guia, r.id_estado, r.id_municipio, r.id_ruta
FROM (VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas'),
    ('RTN-0012345', 'LIC-2019-0456', 'Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial'),
    ('RTN-0023456', 'LIC-2018-0789', 'Mérida',           'Libertador', 'Ruta Andina de Mérida'),
    ('RTN-0034567', 'LIC-2021-0123', 'Falcón',           'Miranda',    'Ruta Colonial de Coro'),
    ('RTN-0045678', 'LIC-2020-0345', 'Sucre',            'Sucre',      'Ruta del Cacao')
) AS v (nro_rtn, licencia, nombre_estado, nombre_municipio, nombre_ruta)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R13 COMPLETA (el último recorrido sigue en curso: fecha_hora_fin NULL)
INSERT INTO completa (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio, fecha_hora_fin)
SELECT vt.id_visitante, r.id_estado, r.id_municipio, r.id_ruta,
       v.fecha_hora_inicio::TIMESTAMP, v.fecha_hora_fin::TIMESTAMP
FROM (VALUES
    ('cédula',    '18456321', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', '2026-10-12 09:00', '2026-10-12 12:30'),
    ('pasaporte', '12345678', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', '2026-10-20 09:30', '2026-10-20 12:45'),
    ('cédula',    '12345678', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', '2026-11-10 09:00', '2026-11-10 12:00'),
    ('cédula',    '21789456', 'Mérida',           'Libertador', 'Ruta Andina de Mérida',     '2026-11-02 07:30', '2026-11-02 15:00'),
    ('pasaporte', 'XK987654', 'Falcón',           'Miranda',    'Ruta Colonial de Coro',     '2026-11-08 08:30', '2026-11-08 12:00'),
    ('cédula',    '24123987', 'Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    '2026-11-15 10:00', NULL)
) AS v (tipo_doc_visitante, nro_doc_visitante, nombre_estado, nombre_municipio,
            nombre_ruta, fecha_hora_inicio, fecha_hora_fin)
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
COMMIT;
