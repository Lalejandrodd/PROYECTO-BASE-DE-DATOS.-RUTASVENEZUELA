-- 12_insert_andres_operacion.sql | Autor: Andrés | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Datos de prueba de R32-R36: pasos por hitos, incidencias, evaluaciones y credenciales.
-- Los ids los genera la identidad; las FK se resuelven con JOIN por los nombres (claves candidatas).
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R32 PASA_POR (visitante - hito)
INSERT INTO pasa_por (id_visitante, id_estado, id_municipio, id_parroquia, id_hito, fecha_hora_paso)
SELECT vt.id_visitante, h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.fecha_hora_paso::TIMESTAMP
FROM (VALUES
    ('cédula',    '18456321', 'Distrito Capital', 'Libertador', 'Catedral',  'Plaza Bolívar de Caracas',          '2026-10-12 09:15'),
    ('cédula',    '18456321', 'Distrito Capital', 'Libertador', 'Catedral',  'Catedral de Caracas',               '2026-10-12 10:05'),
    ('pasaporte', '12345678', 'Distrito Capital', 'Libertador', 'Catedral',  'Catedral de Caracas',               '2026-10-20 10:20'),
    ('cédula',    '21789456', 'Mérida',           'Libertador', 'Sagrario',  'Plaza Bolívar de Mérida',           '2026-11-02 08:00'),
    ('pasaporte', 'XK987654', 'Falcón',           'Miranda',    'Santa Ana', 'Casa de las Ventanas de Hierro',    '2026-11-08 09:10'),
    ('cédula',    '24123987', 'Distrito Capital', 'Libertador', 'Catedral',  'Estatua Ecuestre de Simón Bolívar', '2026-11-15 10:15')
) AS v (tipo_doc_visitante, nro_doc_visitante, nombre_estado, nombre_municipio,
            nombre_parroquia, nombre_hito, fecha_hora_paso)
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
-- R33 INCIDENCIA (nro_de_reporte lo genera la columna de identidad)
-- Casos: activa verificada (hito), activa con prórroga (vía), resuelta, preliminar y vencida.
INSERT INTO incidencia (fecha_deteccion, hora_deteccion, fecha_estimada_resolucion, narrativa,
                        estado_incidencia, nivel_de_severidad, fecha_prorroga, justificacion_prorroga,
                        id_reportante, id_estado, id_municipio, id_parroquia,
                        id_hito, id_via, rif_institucion_verifica, fecha_de_verificacion,
                        rif_institucion_cierra, fecha_cierre)
SELECT v.fecha_deteccion::DATE, v.hora_deteccion::TIME, v.fecha_estimada_resolucion::DATE, v.narrativa,
       v.estado_incidencia, v.nivel_de_severidad, v.fecha_prorroga::DATE, v.justificacion_prorroga,
       v.id_reportante, h.id_estado, h.id_municipio, h.id_parroquia,
       h.id_hito, vi.id_via, v.rif_institucion_verifica, v.fecha_de_verificacion::DATE,
       v.rif_institucion_cierra, v.fecha_cierre::DATE
FROM (VALUES
    (1, '2026-11-10', '08:30', '2026-11-25', 'Trabajos de restauración en la fachada de la Catedral de Caracas.', 'activo',     'medio',   NULL,         NULL,                                        2, 'Distrito Capital', 'Libertador', 'Catedral',    'Catedral de Caracas', NULL,                         'G-20000002-5', '2026-11-11', NULL,           NULL),
    (2, '2026-10-28', '14:00', '2026-11-18', 'Derrumbe parcial por lluvias en el sendero hacia Los Nevados.',     'activo',     'crítico', '2026-12-05', 'Pendiente de maquinaria de la Gobernación', 6, NULL,               NULL,         NULL,          NULL,                  'Sendero Los Nevados',        'G-20000001-0', '2026-10-29', NULL,           NULL),
    (3, '2026-09-20', '09:00', '2026-10-05', 'Acumulación de arena obstruye el acceso a los Médanos de Coro.',    'resuelto',   'bajo',    NULL,         NULL,                                        4, 'Falcón',           'Miranda',    'San Antonio', 'Médanos de Coro',     NULL,                         NULL,           NULL,         'G-20000001-0', '2026-10-03'),
    (4, '2026-11-19', '17:45', '2026-11-30', 'Falla de iluminación nocturna en la Calle Zea.',                    'preliminar', 'bajo',    NULL,         NULL,                                        1, NULL,               NULL,         NULL,          NULL,                  'Calle Zea (Coro)',           NULL,           NULL,         NULL,           NULL),
    (5, '2026-09-01', '10:00', '2026-10-15', 'Cierre total de la calle por reparación de un colector.',           'vencido',    'medio',   NULL,         NULL,                                        5, NULL,               NULL,         NULL,          NULL,                  'Calle Carabobo (Maracaibo)', NULL,           NULL,         NULL,           NULL)
) AS v (n, fecha_deteccion, hora_deteccion, fecha_estimada_resolucion,
            narrativa, estado_incidencia, nivel_de_severidad, fecha_prorroga,
            justificacion_prorroga, id_reportante, nombre_estado, nombre_municipio,
            nombre_parroquia, nombre_hito, nombre_via, rif_institucion_verifica,
            fecha_de_verificacion, rif_institucion_cierra, fecha_cierre)
LEFT JOIN estado e ON e.nombre_estado = v.nombre_estado
LEFT JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
LEFT JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
LEFT JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito
LEFT JOIN via vi ON vi.nombre_via = v.nombre_via
ORDER BY v.n;
 
-- R34 EVALUACION (cada reseña es de una ruta completada o de un hito visitado: RV2)
INSERT INTO evaluacion (codigo_resena, calificacion, seguridad_percibida, fecha_emision,
                        opinion, marca_verificada_recorr, id_visitante, id_estado_ruta,
                        id_municipio_ruta, id_ruta, id_estado_hito, id_municipio_hito,
                        id_parroquia, id_hito)
SELECT v.codigo_resena, v.calificacion, v.seguridad_percibida, v.fecha_emision::DATE,
       v.opinion, v.marca_verificada_recorr, vt.id_visitante, rr.id_estado,
       rr.id_municipio, rr.id_ruta, hh.id_estado, hh.id_municipio,
       hh.id_parroquia, hh.id_hito
FROM (VALUES
    ('RES-0001', 5, 4, '2026-10-13', 'Recorrido muy completo y bien guiado por el centro histórico.',        TRUE, 'cédula',    '18456321', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', NULL,               NULL,         NULL,        NULL),
    ('RES-0002', 4, 4, '2026-10-21', 'Excelente guía en inglés; algunas calles muy concurridas.',            TRUE, 'pasaporte', '12345678', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', NULL,               NULL,         NULL,        NULL),
    ('RES-0003', 4, 3, '2026-11-03', 'Paisaje espectacular; el sendero exige buena condición física.',       TRUE, 'cédula',    '21789456', 'Mérida',           'Libertador', 'Ruta Andina de Mérida',     NULL,               NULL,         NULL,        NULL),
    ('RES-0004', 5, 5, '2026-11-09', 'La Casa de las Ventanas de Hierro conserva su arquitectura original.', TRUE, 'pasaporte', 'XK987654', NULL,               NULL,         NULL,                        'Falcón',           'Miranda',    'Santa Ana', 'Casa de las Ventanas de Hierro'),
    ('RES-0005', 5, 5, '2026-10-13', 'La Catedral de Caracas es imprescindible; muy buena atención.',        TRUE, 'cédula',    '18456321', NULL,               NULL,         NULL,                        'Distrito Capital', 'Libertador', 'Catedral',  'Catedral de Caracas')
) AS v (codigo_resena, calificacion, seguridad_percibida, fecha_emision,
            opinion, marca_verificada_recorr, tipo_doc_visitante, nro_doc_visitante,
            nombre_estado_ruta, nombre_municipio_ruta, nombre_ruta, nombre_estado_hito,
            nombre_municipio_hito, nombre_parroquia, nombre_hito)
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante
LEFT JOIN estado er ON er.nombre_estado = v.nombre_estado_ruta
LEFT JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.nombre_municipio_ruta
LEFT JOIN ruta rr ON (rr.id_estado, rr.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND rr.nombre_ruta = v.nombre_ruta
LEFT JOIN estado eh ON eh.nombre_estado = v.nombre_estado_hito
LEFT JOIN municipio mh ON mh.id_estado = eh.id_estado AND mh.nombre_municipio = v.nombre_municipio_hito
LEFT JOIN parroquia ph ON (ph.id_estado, ph.id_municipio) = (mh.id_estado, mh.id_municipio)
     AND ph.nombre_parroquia = v.nombre_parroquia
LEFT JOIN hito hh ON (hh.id_estado, hh.id_municipio, hh.id_parroquia) = (ph.id_estado, ph.id_municipio, ph.id_parroquia)
     AND hh.nombre_hito = v.nombre_hito;
 
-- R35 CREDENCIAL_DE_ACCESO (un solo validador: guía o comercio; canje solo si estado = canjeado)
INSERT INTO credencial_de_acceso (codigo_verificacion, fecha_hora_visita, estado_credencial, fecha_hora_canje,
                                  monto_abonado, nro_beneficiarios, id_visitante, id_guia,
                                  rif_comercio_aliado, id_exper_promo)
SELECT v.codigo_verificacion, v.fecha_hora_visita::TIMESTAMP, v.estado_credencial, v.fecha_hora_canje::TIMESTAMP,
       v.monto_abonado, v.nro_beneficiarios, vt.id_visitante, g.id_guia,
       v.rif_comercio_aliado, ex.id_exper_promo
FROM (VALUES
    ('CRD-A1B2C3', '2026-10-12 10:00', 'canjeado',  '2026-10-12 10:05', 5.00,  2, 'cédula',    '18456321', 'RTN-0012345', 'LIC-2019-0456', NULL,           'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('CRD-D4E5F6', '2026-10-20 10:15', 'canjeado',  '2026-10-20 10:20', 10.00, 1, 'pasaporte', '12345678', 'RTN-0012345', 'LIC-2019-0456', NULL,           'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('CRD-G7H8I9', '2026-12-05 08:00', 'emitido',   NULL,               20.00, 3, 'cédula',    '21789456', NULL,          NULL,            'J-30234567-1', 'Sierra Nevada Artesanal',                  '2026-09-15'),
    ('CRD-J1K2L3', '2026-11-08 09:00', 'canjeado',  '2026-11-08 09:08', 8.00,  2, 'pasaporte', 'XK987654', NULL,          NULL,            'J-30456789-9', 'Coro Colonial con Posada',                 '2026-11-01'),
    ('CRD-M4N5O6', '2026-11-30 14:00', 'cancelado', NULL,               12.00, 1, 'cédula',    '24123987', 'RTN-0045678', 'LIC-2020-0345', NULL,           NULL,                                       NULL),
    ('CRD-P7Q8R9', '2026-09-05 09:00', 'vencido',   NULL,               6.00,  2, 'cédula',    '18456321', NULL,          NULL,            'J-30345678-5', NULL,                                       NULL)
) AS v (codigo_verificacion, fecha_hora_visita, estado_credencial, fecha_hora_canje,
            monto_abonado, nro_beneficiarios, tipo_doc_visitante, nro_doc_visitante,
            nro_rtn, licencia, rif_comercio_aliado, titulo_exper_promo,
            fecha_activacion)
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante
LEFT JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia
LEFT JOIN experiencia_promocional ex ON ex.titulo_exper_promo = v.titulo_exper_promo
     AND ex.fecha_activacion = v.fecha_activacion::DATE;
 
-- R36 ACCEDE_A (los hitos de una credencial promocional los engloba su experiencia: RX5)
INSERT INTO accede_a (codigo_verificacion, id_estado, id_municipio, id_parroquia, id_hito)
SELECT v.codigo_verificacion, h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito
FROM (VALUES
    ('CRD-A1B2C3', 'Distrito Capital', 'Libertador', 'Catedral',   'Catedral de Caracas'),
    ('CRD-D4E5F6', 'Distrito Capital', 'Libertador', 'Catedral',   'Catedral de Caracas'),
    ('CRD-G7H8I9', 'Mérida',           'Libertador', 'Sagrario',   'Catedral de Mérida'),
    ('CRD-J1K2L3', 'Falcón',           'Miranda',    'Santa Ana',  'Casa de las Ventanas de Hierro'),
    ('CRD-M4N5O6', 'Sucre',            'Sucre',      'Santa Inés', 'Castillo de San Antonio de la Eminencia'),
    ('CRD-P7Q8R9', 'Sucre',            'Sucre',      'Santa Inés', 'Castillo de San Antonio de la Eminencia')
) AS v (codigo_verificacion, nombre_estado, nombre_municipio, nombre_parroquia,
            nombre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
COMMIT;
