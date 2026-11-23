-- 09_insert_andres_actores.sql | Autor: Andrés | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Datos de prueba de R26-R31: reportantes, visitantes, guías e instituciones.
-- Los ids los genera la identidad; las FK se resuelven con JOIN por los nombres (claves candidatas).
-- Se ejecuta antes que los datos de rutas y experiencias, que dependen de estos actores.
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R26 REPORTANTE (ids 1-6: dos visitantes, dos guías y dos instituciones)
INSERT INTO reportante (id_reportante) VALUES (1), (2), (3), (4), (5), (6);
 
-- R27 VISITANTE (los pares cédula/pasaporte con el mismo número ilustran RU8)
INSERT INTO visitante (tipo_doc_visitante, nro_doc_visitante, nombres_visitante, apellidos_visitante,
                       pais_de_origen, idioma_nativo, grupo_sanguineo, accesibilidad_visitante,
                       telefono_visitante, id_reportante) VALUES
    ('cédula',    '18456321', 'María Fernanda', 'Rodríguez Pérez', 'Venezuela',      'español', 'O+',  'ninguna',             '+58-412-5551234', 1),
    ('cédula',    '21789456', 'José Gregorio',  'Salazar Mora',    'Venezuela',      'español', 'A+',  'movilidad reducida',  '+58-414-5552345', 2),
    ('pasaporte', '12345678', 'Emma',           'Johnson',         'Reino Unido',    'inglés',  'B+',  'ninguna',             '+44-7700-900123', NULL),
    ('pasaporte', 'XK987654', 'Pierre',         'Dubois',          'Francia',        'francés', 'AB-', 'ninguna',             '+33-6-12345678',  NULL),
    ('cédula',    '24123987', 'Andrea',         'Colmenares Díaz', 'Venezuela',      'español', 'O-',  'discapacidad visual', '+58-424-5553456', NULL),
    ('cédula',    '12345678', 'Carlos',         'Mendoza Rojas',   'Venezuela',      'español', 'A-',  'ninguna',             '+58-416-5554567', NULL);
 
-- R28 GUIA
INSERT INTO guia (nro_rtn, licencia, acreditacion, zona, anos_de_trayectoria, tarifa_horaria, id_reportante) VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'Guía Nacional de Turismo',            'Distrito Capital', 8,  15.00, 3),
    ('RTN-0023456', 'LIC-2018-0789', 'Baquiano certificado Sierra Nevada',  'Mérida',           12, 18.50, 6),
    ('RTN-0034567', 'LIC-2021-0123', 'Guía local de patrimonio colonial',   'Falcón',           5,  12.00, NULL),
    ('RTN-0045678', 'LIC-2020-0345', 'Guía de turismo gastronómico',        'Sucre',            6,  14.00, NULL);
 
-- R29 GUIA_ESPECIALIDADES
INSERT INTO guia_especialidades (id_guia, especialidades)
SELECT g.id_guia, v.especialidades
FROM (VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'historia colonial'),
    ('RTN-0012345', 'LIC-2019-0456', 'patrimonio urbano'),
    ('RTN-0023456', 'LIC-2018-0789', 'montañismo'),
    ('RTN-0023456', 'LIC-2018-0789', 'flora andina'),
    ('RTN-0034567', 'LIC-2021-0123', 'arquitectura colonial'),
    ('RTN-0045678', 'LIC-2020-0345', 'gastronomía'),
    ('RTN-0045678', 'LIC-2020-0345', 'cacao')
) AS v (nro_rtn, licencia, especialidades)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia;
 
-- R30 GUIA_IDIOMAS
INSERT INTO guia_idiomas (id_guia, idiomas)
SELECT g.id_guia, v.idiomas
FROM (VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'español'),
    ('RTN-0012345', 'LIC-2019-0456', 'inglés'),
    ('RTN-0023456', 'LIC-2018-0789', 'español'),
    ('RTN-0023456', 'LIC-2018-0789', 'inglés'),
    ('RTN-0023456', 'LIC-2018-0789', 'francés'),
    ('RTN-0034567', 'LIC-2021-0123', 'español'),
    ('RTN-0045678', 'LIC-2020-0345', 'español'),
    ('RTN-0045678', 'LIC-2020-0345', 'inglés')
) AS v (nro_rtn, licencia, idiomas)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia;
 
-- R31 INSTITUCION
INSERT INTO institucion (rif_institucion, denominacion_oficial, nivel_de_competencia,
                         funcionario_designado, decreto_de_adscripcion, id_reportante) VALUES
    ('G-20000001-0', 'Instituto Nacional de Turismo',                     'nacional',  'Ing. Rafael Peña',   'Decreto N.º 1.234, Gaceta Oficial 40.100', 4),
    ('G-20000002-5', 'Instituto del Patrimonio Cultural',                 'nacional',  'Lic. Marta Quintero', 'Decreto N.º 2.345, Gaceta Oficial 40.215', 5),
    ('G-20000003-9', 'Dirección de Turismo de la Alcaldía de Mérida',     'municipal', 'Arq. Luis Contreras', 'Ordenanza Municipal N.º 87',               NULL);
 
-- Sincroniza la secuencia de identidad con los ids insertados a mano
SELECT setval(pg_get_serial_sequence('reportante', 'id_reportante'),
              (SELECT MAX(id_reportante) FROM reportante));
 
COMMIT;
