-- 11_insert_lilian.sql | Autor: Lilian | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Datos de prueba de R14-R25: vías, paradas, comercios y experiencias promocionales.
-- Los ids los genera la identidad; las FK se resuelven con JOIN por los nombres (claves candidatas).
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R14 VIA
INSERT INTO via (nombre_via, tipo_de_infraestructura, condiciones_de_terreno,
                 tridimensionalidad, estado_transitabilidad) VALUES
    ('Avenida Urdaneta (Caracas)',                  'avenida',   'asfalto, pendiente leve',          'plano',                 'abierta'),
    ('Avenida Universidad (Caracas)',               'avenida',   'asfalto',                          'plano',                 'cierre parcial'),
    ('Bulevar de Sabana Grande (Caracas)',          'bulevar',   'adoquín',                          'plano',                 'abierta'),
    ('Avenida 4 Bolívar (Mérida)',                  'avenida',   'asfalto, pendiente moderada',      'desnivel',              'abierta'),
    ('Sendero Los Nevados',                         'sendero',   'tierra y roca, pendiente fuerte',  'desnivel pronunciado',  'cierre parcial'),
    ('Calle Zea (Coro)',                            'calle',     'adoquín',                          'plano',                 'abierta'),
    ('Camino a los Médanos (Coro)',                 'caminería', 'arena compacta',                   'plano',                 'abierta'),
    ('Camino al Castillo San Antonio (Cumaná)',     'caminería', 'piedra y escalinatas',             'escalinatas',           'abierta'),
    ('Calle Carabobo (Maracaibo)',                  'calle',     'asfalto',                          'plano',                 'cierre total'),
    ('Calle Real de Petare',                        'calle',     'adoquín y asfalto, pendiente fuerte', 'desnivel',            'abierta');
 
-- R15 VIA_MODOS_DE_RECORRIDO (toda vía permite al menos un modo: RD5)
INSERT INTO via_modos_de_recorrido (id_via, modos_de_recorrido)
SELECT vi.id_via, v.modos_de_recorrido
FROM (VALUES
    ('Avenida Urdaneta (Caracas)',              'a pie'),
    ('Avenida Urdaneta (Caracas)',              'bicicleta'),
    ('Avenida Urdaneta (Caracas)',              'transporte público'),
    ('Avenida Urdaneta (Caracas)',              'vehículo adaptado'),
    ('Avenida Universidad (Caracas)',           'a pie'),
    ('Avenida Universidad (Caracas)',           'transporte público'),
    ('Bulevar de Sabana Grande (Caracas)',      'a pie'),
    ('Bulevar de Sabana Grande (Caracas)',      'bicicleta'),
    ('Bulevar de Sabana Grande (Caracas)',      'vehículo adaptado'),
    ('Avenida 4 Bolívar (Mérida)',              'a pie'),
    ('Avenida 4 Bolívar (Mérida)',              'transporte público'),
    ('Sendero Los Nevados',                     'a pie'),
    ('Calle Zea (Coro)',                        'a pie'),
    ('Calle Zea (Coro)',                        'bicicleta'),
    ('Camino a los Médanos (Coro)',             'a pie'),
    ('Camino a los Médanos (Coro)',             'bicicleta'),
    ('Camino al Castillo San Antonio (Cumaná)', 'a pie'),
    ('Calle Carabobo (Maracaibo)',              'a pie'),
    ('Calle Real de Petare',                    'a pie'),
    ('Calle Real de Petare',                    'transporte público')
) AS v (nombre_via, modos_de_recorrido)
JOIN via vi ON vi.nombre_via = v.nombre_via;
 
-- R16 CONECTA (anterior -> siguiente)
INSERT INTO conecta (id_via_anterior, id_via_siguiente)
SELECT va.id_via, vs.id_via
FROM (VALUES
    ('Avenida Urdaneta (Caracas)',    'Avenida Universidad (Caracas)'),
    ('Avenida Universidad (Caracas)', 'Bulevar de Sabana Grande (Caracas)'),
    ('Calle Zea (Coro)',              'Camino a los Médanos (Coro)'),
    ('Avenida 4 Bolívar (Mérida)',    'Sendero Los Nevados')
) AS v (nombre_via_anterior, nombre_via_siguiente)
JOIN via va ON va.nombre_via = v.nombre_via_anterior
JOIN via vs ON vs.nombre_via = v.nombre_via_siguiente;
 
-- R17 COMPRENDE (ruta - vía)
INSERT INTO comprende (id_estado, id_municipio, id_ruta, id_via)
SELECT r.id_estado, r.id_municipio, r.id_ruta, vi.id_via
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Avenida Urdaneta (Caracas)'),
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Avenida Universidad (Caracas)'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Bulevar de Sabana Grande (Caracas)'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Avenida Urdaneta (Caracas)'),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Avenida 4 Bolívar (Mérida)'),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Sendero Los Nevados'),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Calle Zea (Coro)'),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Camino a los Médanos (Coro)'),
    ('Sucre',            'Sucre',      'Ruta del Cacao',            'Camino al Castillo San Antonio (Cumaná)')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, nombre_via)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
JOIN via vi ON vi.nombre_via = v.nombre_via;
 
-- R18 PARADA_TRASBORDO (el código oficial identifica la parada en todo el país)
INSERT INTO parada_trasbordo (codigo_oficial, nombre_parada, capac_maxima, modalidad_transporte,
                              tarifa_basica, accesibilidad_parada, latitud_parada, longitud_parada,
                              elevacion_parada, hora_apertura_parada, hora_cierre_parada, estado_parada,
                              frecuencia_paso_min, tiene_estacionamiento, id_estado, id_municipio,
                              id_parroquia)
SELECT v.codigo_oficial, v.nombre_parada, v.capac_maxima, v.modalidad_transporte,
       v.tarifa_basica, v.accesibilidad_parada, v.latitud_parada, v.longitud_parada,
       v.elevacion_parada, v.hora_apertura_parada::TIME, v.hora_cierre_parada::TIME, v.estado_parada,
       v.frecuencia_paso_min, v.tiene_estacionamiento, p.id_estado, p.id_municipio,
       p.id_parroquia
FROM (VALUES
    ('MTR-CCS-L1-CAP', 'Estación Capitolio (Metro de Caracas)',       600, 'metro',          0.50,  'rampas y ascensor', 10.506600, -66.913200, 905.00,  '05:00', '23:00', 'activa',           5,  FALSE, 'Distrito Capital', 'Libertador', 'Catedral'),
    ('MTR-CCS-L2-ALT', 'Estación Altagracia (Metro de Caracas)',      500, 'metro',          0.50,  'parcial',           10.511000, -66.920500, 915.00,  '05:30', '22:00', 'activa',           6,  FALSE, 'Distrito Capital', 'Libertador', 'Altagracia'),
    ('TLF-MER-BAR',    'Estación Barinitas del Teleférico de Mérida', 80,  'teleférico',     25.00, 'ninguna',           8.596700,  -71.145000, 1577.00, '08:00', '14:00', 'en mantenimiento', 20, TRUE,  'Mérida',           'Libertador', 'Milla'),
    ('BUS-COR-TER',    'Terminal de Pasajeros de Coro',               150, 'autobús urbano', 0.30,  'rampa de acceso',   11.417000, -69.677000, 20.00,   '05:00', '20:00', 'activa',           15, TRUE,  'Falcón',           'Miranda',    'San Antonio'),
    ('EMB-CUM-PTO',    'Embarcadero de Cumaná',                       100, 'embarcadero',    2.00,  'ninguna',           10.453500, -64.170000, 2.00,    '06:00', '18:00', 'activa',           30, FALSE, 'Sucre',            'Sucre',      'Santa Inés')
) AS v (codigo_oficial, nombre_parada, capac_maxima, modalidad_transporte,
            tarifa_basica, accesibilidad_parada, latitud_parada, longitud_parada,
            elevacion_parada, hora_apertura_parada, hora_cierre_parada, estado_parada,
            frecuencia_paso_min, tiene_estacionamiento, nombre_estado, nombre_municipio,
            nombre_parroquia)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia;
 
-- R19 PARADA_INSTALACIONES (tiene_estacionamiento = TRUE solo con 'estacionamiento de transferencia')
INSERT INTO parada_instalaciones (codigo_oficial, instalaciones) VALUES
    ('MTR-CCS-L1-CAP', 'techo'),
    ('MTR-CCS-L1-CAP', 'iluminación'),
    ('MTR-CCS-L1-CAP', 'taquilla'),
    ('MTR-CCS-L1-CAP', 'vigilancia'),
    ('MTR-CCS-L2-ALT', 'techo'),
    ('MTR-CCS-L2-ALT', 'iluminación'),
    ('MTR-CCS-L2-ALT', 'vigilancia'),
    ('TLF-MER-BAR',    'techo'),
    ('TLF-MER-BAR',    'taquilla'),
    ('TLF-MER-BAR',    'estacionamiento de transferencia'),
    ('BUS-COR-TER',    'techo'),
    ('BUS-COR-TER',    'iluminación'),
    ('BUS-COR-TER',    'taquilla'),
    ('BUS-COR-TER',    'estacionamiento de transferencia'),
    ('BUS-COR-TER',    'resguardo de bicicletas'),
    ('EMB-CUM-PTO',    'iluminación'),
    ('EMB-CUM-PTO',    'taquilla');
 
-- R20 SE_UBICA_EN (cada parada está en una vía no cerrada del todo: RT2)
INSERT INTO se_ubica_en (codigo_oficial, id_via)
SELECT v.codigo_oficial, vi.id_via
FROM (VALUES
    ('MTR-CCS-L1-CAP', 'Avenida Urdaneta (Caracas)'),
    ('MTR-CCS-L1-CAP', 'Avenida Universidad (Caracas)'),
    ('MTR-CCS-L2-ALT', 'Avenida Urdaneta (Caracas)'),
    ('TLF-MER-BAR',    'Avenida 4 Bolívar (Mérida)'),
    ('BUS-COR-TER',    'Calle Zea (Coro)'),
    ('EMB-CUM-PTO',    'Camino al Castillo San Antonio (Cumaná)')
) AS v (codigo_oficial, nombre_via)
JOIN via vi ON vi.nombre_via = v.nombre_via;
 
-- R21 CERCANA_A (distancia en metros)
INSERT INTO cercana_a (codigo_oficial, id_estado, id_municipio, id_parroquia, id_hito, distancia)
SELECT v.codigo_oficial, h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.distancia
FROM (VALUES
    ('MTR-CCS-L1-CAP', 'Distrito Capital', 'Libertador', 'Catedral',   'Capitolio Nacional',                      120.00),
    ('MTR-CCS-L1-CAP', 'Distrito Capital', 'Libertador', 'Catedral',   'Plaza Bolívar de Caracas',                350.00),
    ('MTR-CCS-L1-CAP', 'Distrito Capital', 'Libertador', 'Catedral',   'Catedral de Caracas',                     300.00),
    ('MTR-CCS-L2-ALT', 'Distrito Capital', 'Libertador', 'San José',   'Panteón Nacional',                        650.00),
    ('TLF-MER-BAR',    'Mérida',           'Libertador', 'Sagrario',   'Plaza Bolívar de Mérida',                 1500.00),
    ('BUS-COR-TER',    'Falcón',           'Miranda',    'Santa Ana',  'Casa de las Ventanas de Hierro',          900.00),
    ('EMB-CUM-PTO',    'Sucre',            'Sucre',      'Santa Inés', 'Castillo de San Antonio de la Eminencia', 2200.00)
) AS v (codigo_oficial, nombre_estado, nombre_municipio, nombre_parroquia,
            nombre_hito, distancia)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
-- R22 TRANSBORDA_EN (orden de transbordo por ruta: RR4)
INSERT INTO transborda_en (codigo_oficial, id_estado, id_municipio, id_ruta, orden_trasbordo)
SELECT v.codigo_oficial, r.id_estado, r.id_municipio, r.id_ruta, v.orden_trasbordo
FROM (VALUES
    ('MTR-CCS-L1-CAP', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 1),
    ('MTR-CCS-L2-ALT', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 2),
    ('TLF-MER-BAR',    'Mérida',           'Libertador', 'Ruta Andina de Mérida',     1),
    ('BUS-COR-TER',    'Falcón',           'Miranda',    'Ruta Colonial de Coro',     1),
    ('EMB-CUM-PTO',    'Sucre',            'Sucre',      'Ruta del Cacao',            1)
) AS v (codigo_oficial, nombre_estado, nombre_municipio, nombre_ruta, orden_trasbordo)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R23 COMERCIO_ALIADO
INSERT INTO comercio_aliado (rif_comercio_aliado, razon_social, categoria_comercio_aliado, aforo,
                             nro_permiso_sanitario, hora_apertura_comercio_aliado,
                             hora_cierre_comercio_aliado, cuenta_bancaria) VALUES
    ('J-30123456-7', 'Arepera La Candelaria C.A.',               'restaurante',  40, 'PS-DC-2024-0156', '07:00', '21:00', '01340123456789012345'),
    ('J-30234567-1', 'Artesanías Los Andes C.A.',                'artesanías',   25, 'PS-ME-2023-0432', '09:00', '18:00', '01020123456789012345'),
    ('J-30345678-5', 'Cacao Oriente Chocolatería C.A.',          'chocolatería', 30, 'PS-SU-2024-0087', '08:00', '17:00', '01080123456789012345'),
    ('J-30456789-9', 'Posada Colonial Ventanas de Hierro C.A.',  'posada',       20, 'PS-FA-2022-0210', '06:00', '22:00', '01050123456789012345');
 
-- R24 EXPERIENCIA_PROMOCIONAL (vigencia: fecha_vencimiento > fecha_activacion; código único si existe)
INSERT INTO experiencia_promocional (titulo_exper_promo, fecha_activacion, descripcion_exper_promo, precio,
                                     cupo_maximo, porcentaje_descuento, fecha_vencimiento, codigo_promocional,
                                     rif_comercio_aliado, id_guia, id_estado, id_municipio,
                                     id_ruta)
SELECT v.titulo_exper_promo, v.fecha_activacion::DATE, v.descripcion_exper_promo, v.precio,
       v.cupo_maximo, v.porcentaje_descuento, v.fecha_vencimiento::DATE, v.codigo_promocional,
       v.rif_comercio_aliado, g.id_guia, r.id_estado, r.id_municipio,
       r.id_ruta
FROM (VALUES
    ('Caracas Colonial: Plaza, Catedral y Café', '2026-10-01', 'Recorrido guiado por el centro histórico con degustación de café y arepas.',       25.00, 12, 15.00, '2027-03-31', 'CCSCOL15', 'J-30123456-7', 'RTN-0012345', 'LIC-2019-0456', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas'),
    ('Sierra Nevada Artesanal',                  '2026-09-15', 'Caminata por Mérida con visita a talleres de artesanía andina.',                   60.00, 8,  10.00, '2027-01-31', 'MERART10', 'J-30234567-1', 'RTN-0023456', 'LIC-2018-0789', 'Mérida',           'Libertador', 'Ruta Andina de Mérida'),
    ('Coro Colonial con Posada',                 '2026-11-01', 'Visita a la Casa de las Ventanas de Hierro y los Médanos con almuerzo en posada.', 45.00, 10, 20.00, '2027-02-28', NULL,       'J-30456789-9', 'RTN-0034567', 'LIC-2021-0123', 'Falcón',           'Miranda',    'Ruta Colonial de Coro'),
    ('Chocolate y Cacao en Cumaná',              '2026-10-15', 'Taller de chocolatería artesanal y recorrido por el Castillo de San Antonio.',     30.00, 15, 12.50, '2027-06-30', 'CACAO125', 'J-30345678-5', 'RTN-0045678', 'LIC-2020-0345', 'Sucre',            'Sucre',      'Ruta del Cacao')
) AS v (titulo_exper_promo, fecha_activacion, descripcion_exper_promo, precio,
            cupo_maximo, porcentaje_descuento, fecha_vencimiento, codigo_promocional,
            rif_comercio_aliado, nro_rtn, licencia, nombre_estado,
            nombre_municipio, nombre_ruta)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R25 ENGLOBA (cada hito pertenece a la ruta de su experiencia: RX3)
INSERT INTO engloba (id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo)
SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, ex.id_exper_promo
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Catedral',    'Plaza Bolívar de Caracas',                'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('Distrito Capital', 'Libertador', 'Catedral',    'Catedral de Caracas',                     'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('Distrito Capital', 'Libertador', 'Catedral',    'Capitolio Nacional',                      'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('Mérida',           'Libertador', 'Sagrario',    'Plaza Bolívar de Mérida',                 'Sierra Nevada Artesanal',                  '2026-09-15'),
    ('Mérida',           'Libertador', 'Sagrario',    'Catedral de Mérida',                      'Sierra Nevada Artesanal',                  '2026-09-15'),
    ('Falcón',           'Miranda',    'Santa Ana',   'Casa de las Ventanas de Hierro',          'Coro Colonial con Posada',                 '2026-11-01'),
    ('Falcón',           'Miranda',    'San Antonio', 'Médanos de Coro',                         'Coro Colonial con Posada',                 '2026-11-01'),
    ('Sucre',            'Sucre',      'Santa Inés',  'Castillo de San Antonio de la Eminencia', 'Chocolate y Cacao en Cumaná',              '2026-10-15')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito,
            titulo_exper_promo, fecha_activacion)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito
JOIN experiencia_promocional ex ON ex.titulo_exper_promo = v.titulo_exper_promo
     AND ex.fecha_activacion = v.fecha_activacion::DATE;
 
COMMIT;
