-- 14_triggers_views_lilian.sql | Autor: Lilian Morales | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Módulo de vías, paradas, comercios aliados y experiencias promocionales (R14-R25).
--   1. Triggers de reglas explícitas: RD5 (vía con al menos un modo), participación total de
--      PARADA_TRASBORDO en SE_UBICA_EN, RT2 (trasbordo fuera de vías con cierre total),
--      RX3 (hitos de la experiencia dentro de su ruta) y RX4 (guía de la experiencia encabeza la ruta).
--   2. Funciones y procedimientos almacenados llamados desde los controladores de Express.
--   3. Vistas de seguridad (ocultan la cuenta bancaria del comercio y calculan datos derivados).
--   4. Índices secundarios para los filtros y uniones más usados del módulo.
-- NOTA: ejecutar después de 00..13 (puede ir antes o después de los otros 14_*). Es idempotente:
-- se puede volver a ejecutar sin borrar nada. Los permisos por rol se dan en 15_roles_andres.sql (3.9).
SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- 0. VERIFICACIÓN PREVIA: los datos actuales deben cumplir las reglas antes de crear los triggers
-- ============================================================================
DO $$
DECLARE
    v_n INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_n FROM via v
     WHERE NOT EXISTS (SELECT 1 FROM via_modos_de_recorrido m WHERE m.id_via = v.id_via);
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % vía(s) sin modo de recorrido. Corrígelas antes de crear los triggers.', v_n; END IF;

    SELECT COUNT(*) INTO v_n FROM parada_trasbordo p
     WHERE NOT EXISTS (SELECT 1 FROM se_ubica_en s WHERE s.codigo_oficial = p.codigo_oficial);
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % parada(s) sin vía. Corrígelas antes de crear los triggers.', v_n; END IF;

    SELECT COUNT(*) INTO v_n
      FROM transborda_en t
      JOIN se_ubica_en s ON s.codigo_oficial = t.codigo_oficial
      JOIN via v         ON v.id_via = s.id_via
     WHERE v.estado_transitabilidad = 'cierre total';
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % trasbordo(s) en vías con cierre total (RT2).', v_n; END IF;

    SELECT COUNT(*) INTO v_n
      FROM engloba e
      JOIN experiencia_promocional x ON x.id_exper_promo = e.id_exper_promo
     WHERE NOT EXISTS (
           SELECT 1 FROM incluye i
            WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (x.id_estado, x.id_municipio, x.id_ruta)
              AND (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
                = (e.id_estado, e.id_municipio, e.id_parroquia, e.id_hito));
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % hito(s) de experiencias fuera de su ruta (RX3).', v_n; END IF;

    SELECT COUNT(*) INTO v_n FROM experiencia_promocional x
     WHERE NOT EXISTS (SELECT 1 FROM encabeza en
                        WHERE en.id_guia = x.id_guia
                          AND (en.id_estado, en.id_municipio, en.id_ruta) = (x.id_estado, x.id_municipio, x.id_ruta));
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % experiencia(s) cuyo guía no encabeza la ruta (RX4).', v_n; END IF;
END
$$;


-- ============================================================================
-- 1. FUNCIONES AUXILIARES (también las usan las vistas y los controladores)
-- ============================================================================

-- RT2: una parada solo puede ofrecerse como trasbordo si ninguna de sus vías tiene cierre total.
CREATE OR REPLACE FUNCTION fn_lilian_parada_apta_trasbordo(p_codigo VARCHAR)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
    SELECT NOT EXISTS (
        SELECT 1
          FROM se_ubica_en s
          JOIN via v ON v.id_via = s.id_via
         WHERE s.codigo_oficial = p_codigo
           AND v.estado_transitabilidad = 'cierre total');
$$;

-- Estado de una experiencia según la fecha de hoy (dato derivado: no se guarda en la tabla).
CREATE OR REPLACE FUNCTION fn_lilian_estado_experiencia(p_activacion DATE, p_vencimiento DATE)
RETURNS VARCHAR
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    IF CURRENT_DATE < p_activacion THEN
        RETURN 'por activar';
    ELSIF CURRENT_DATE <= p_vencimiento THEN
        RETURN 'vigente';
    END IF;
    RETURN 'vencida';
END;
$$;

-- RX3: nombres de los hitos de una experiencia que NO están en su ruta (NULL si todos están).
CREATE OR REPLACE FUNCTION fn_lilian_hitos_fuera_de_ruta(p_id_exper_promo INTEGER)
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
    SELECT string_agg(h.nombre_hito, ', ' ORDER BY h.nombre_hito)
      FROM engloba e
      JOIN experiencia_promocional x ON x.id_exper_promo = e.id_exper_promo
      JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                   = (e.id_estado, e.id_municipio, e.id_parroquia, e.id_hito)
     WHERE e.id_exper_promo = p_id_exper_promo
       AND NOT EXISTS (
           SELECT 1 FROM incluye i
            WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (x.id_estado, x.id_municipio, x.id_ruta)
              AND (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
                = (e.id_estado, e.id_municipio, e.id_parroquia, e.id_hito));
$$;


-- ============================================================================
-- 2. TRIGGERS DE REGLAS EXPLÍCITAS
--    Modelo evento-condición-acción (Elmasri y Navathe, cap. 24.1). Las reglas de "al menos uno"
--    se revisan al final de la transacción (consideración diferida, sec. 24.1.2), porque la fila
--    hija (modo o vía) se inserta después de la fila padre.
-- ============================================================================

-- 2.1 RD5: toda vía permite al menos un modo de recorrido (VIA_MODOS_DE_RECORRIDO 1..n)
CREATE OR REPLACE FUNCTION fn_lilian_trg_rd5_via_con_modo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_via INTEGER;
    v_nombre VARCHAR;
BEGIN
    v_id_via := CASE WHEN TG_TABLE_NAME = 'via' THEN NEW.id_via ELSE OLD.id_via END;

    SELECT nombre_via INTO v_nombre FROM via WHERE id_via = v_id_via;
    IF NOT FOUND THEN
        RETURN NULL;  -- la vía se borró completa: no queda nada que revisar
    END IF;

    IF NOT EXISTS (SELECT 1 FROM via_modos_de_recorrido WHERE id_via = v_id_via) THEN
        RAISE EXCEPTION 'La vía "%" debe permitir al menos un modo de recorrido.', v_nombre
              USING HINT = 'RD5';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rd5_via ON via;
CREATE CONSTRAINT TRIGGER trg_lilian_rd5_via
AFTER INSERT ON via
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rd5_via_con_modo();

DROP TRIGGER IF EXISTS trg_lilian_rd5_modos ON via_modos_de_recorrido;
CREATE CONSTRAINT TRIGGER trg_lilian_rd5_modos
AFTER DELETE OR UPDATE ON via_modos_de_recorrido
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rd5_via_con_modo();


-- 2.2 Participación total: toda parada de trasbordo se ubica en al menos una vía (SE_UBICA_EN 1..n)
CREATE OR REPLACE FUNCTION fn_lilian_trg_parada_con_via()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_codigo VARCHAR;
    v_nombre VARCHAR;
BEGIN
    v_codigo := CASE WHEN TG_TABLE_NAME = 'parada_trasbordo' THEN NEW.codigo_oficial ELSE OLD.codigo_oficial END;

    SELECT nombre_parada INTO v_nombre FROM parada_trasbordo WHERE codigo_oficial = v_codigo;
    IF NOT FOUND THEN
        RETURN NULL;  -- la parada se borró completa
    END IF;

    IF NOT EXISTS (SELECT 1 FROM se_ubica_en WHERE codigo_oficial = v_codigo) THEN
        RAISE EXCEPTION 'La parada "%" debe estar ubicada en al menos una vía.', v_nombre
              USING HINT = 'SE_UBICA_EN (1,n)';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_parada_con_via ON parada_trasbordo;
CREATE CONSTRAINT TRIGGER trg_lilian_parada_con_via
AFTER INSERT ON parada_trasbordo
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_parada_con_via();

DROP TRIGGER IF EXISTS trg_lilian_se_ubica_en_no_vacio ON se_ubica_en;
CREATE CONSTRAINT TRIGGER trg_lilian_se_ubica_en_no_vacio
AFTER DELETE OR UPDATE ON se_ubica_en
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_parada_con_via();


-- 2.3 RT2: una parada ubicada en una vía con "cierre total" no puede ofrecerse como trasbordo.
--     Se vigila desde los tres lados: TRANSBORDA_EN, SE_UBICA_EN y VIA.

-- a) Al agregar o cambiar un trasbordo
CREATE OR REPLACE FUNCTION fn_lilian_trg_rt2_transborda_en()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_parada VARCHAR;
    v_via    VARCHAR;
BEGIN
    SELECT p.nombre_parada, v.nombre_via
      INTO v_parada, v_via
      FROM se_ubica_en s
      JOIN via v              ON v.id_via = s.id_via
      JOIN parada_trasbordo p ON p.codigo_oficial = s.codigo_oficial
     WHERE s.codigo_oficial = NEW.codigo_oficial
       AND v.estado_transitabilidad = 'cierre total'
     LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION 'La parada "%" no puede ser de trasbordo porque la vía "%" tiene cierre total.', v_parada, v_via
              USING HINT = 'RT2';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rt2_transborda_en ON transborda_en;
CREATE TRIGGER trg_lilian_rt2_transborda_en
BEFORE INSERT OR UPDATE ON transborda_en
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rt2_transborda_en();

-- b) Al ubicar en una vía cerrada una parada que ya es trasbordo
CREATE OR REPLACE FUNCTION fn_lilian_trg_rt2_se_ubica_en()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_parada VARCHAR;
    v_via    VARCHAR;
BEGIN
    SELECT p.nombre_parada, v.nombre_via
      INTO v_parada, v_via
      FROM via v, parada_trasbordo p
     WHERE v.id_via = NEW.id_via
       AND p.codigo_oficial = NEW.codigo_oficial
       AND v.estado_transitabilidad = 'cierre total'
       AND EXISTS (SELECT 1 FROM transborda_en t WHERE t.codigo_oficial = NEW.codigo_oficial);

    IF FOUND THEN
        RAISE EXCEPTION 'La parada "%" es trasbordo de una ruta y no puede ubicarse en la vía "%", que tiene cierre total.', v_parada, v_via
              USING HINT = 'RT2';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rt2_se_ubica_en ON se_ubica_en;
CREATE TRIGGER trg_lilian_rt2_se_ubica_en
BEFORE INSERT OR UPDATE ON se_ubica_en
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rt2_se_ubica_en();

-- c) Al cerrar totalmente una vía que tiene paradas de trasbordo (trigger con cláusula WHEN)
CREATE OR REPLACE FUNCTION fn_lilian_trg_rt2_via()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_paradas TEXT;
BEGIN
    SELECT string_agg(DISTINCT p.nombre_parada, ', ')
      INTO v_paradas
      FROM se_ubica_en s
      JOIN transborda_en t    ON t.codigo_oficial = s.codigo_oficial
      JOIN parada_trasbordo p ON p.codigo_oficial = s.codigo_oficial
     WHERE s.id_via = NEW.id_via;

    IF v_paradas IS NOT NULL THEN
        RAISE EXCEPTION 'No se puede cerrar totalmente la vía "%": tiene paradas de trasbordo (%). Primero quítalas de sus rutas o cámbialas de vía.', NEW.nombre_via, v_paradas
              USING HINT = 'RT2';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rt2_via ON via;
CREATE TRIGGER trg_lilian_rt2_via
BEFORE UPDATE OF estado_transitabilidad ON via
FOR EACH ROW
WHEN (NEW.estado_transitabilidad = 'cierre total'
      AND OLD.estado_transitabilidad IS DISTINCT FROM NEW.estado_transitabilidad)
EXECUTE FUNCTION fn_lilian_trg_rt2_via();


-- 2.4 RX3: los hitos que engloba una experiencia forman parte de la ruta de esa experiencia.
--     Se revisa al final de la transacción porque la experiencia y sus hitos se guardan juntos.
CREATE OR REPLACE FUNCTION fn_lilian_trg_rx3()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    r         RECORD;
    v_fuera   TEXT;
    v_id      INTEGER;
    v_ruta    INTEGER[];
BEGIN
    -- Qué experiencias hay que revisar depende de la tabla que disparó el trigger
    IF TG_TABLE_NAME = 'incluye' THEN
        v_ruta := ARRAY[OLD.id_estado_ruta, OLD.id_municipio_ruta, OLD.id_ruta];
    ELSE
        v_id := NEW.id_exper_promo;  -- engloba o experiencia_promocional
    END IF;

    FOR r IN
        SELECT x.id_exper_promo, x.titulo_exper_promo
          FROM experiencia_promocional x
         WHERE x.id_exper_promo = v_id
            OR ARRAY[x.id_estado, x.id_municipio, x.id_ruta] = v_ruta
    LOOP
        v_fuera := fn_lilian_hitos_fuera_de_ruta(r.id_exper_promo);
        IF v_fuera IS NOT NULL THEN
            RAISE EXCEPTION 'La experiencia "%" incluye hitos que no forman parte de su ruta: %.', r.titulo_exper_promo, v_fuera
                  USING HINT = 'RX3';
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rx3_engloba ON engloba;
CREATE CONSTRAINT TRIGGER trg_lilian_rx3_engloba
AFTER INSERT OR UPDATE ON engloba
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx3();

DROP TRIGGER IF EXISTS trg_lilian_rx3_experiencia ON experiencia_promocional;
CREATE CONSTRAINT TRIGGER trg_lilian_rx3_experiencia
AFTER UPDATE OF id_estado, id_municipio, id_ruta ON experiencia_promocional
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx3();

DROP TRIGGER IF EXISTS trg_lilian_rx3_incluye ON incluye;
CREATE CONSTRAINT TRIGGER trg_lilian_rx3_incluye
AFTER DELETE OR UPDATE ON incluye
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx3();


-- 2.5 RX4: el guía que dirige una experiencia encabeza la ruta de esa experiencia.
-- a) Al crear la experiencia o cambiar su guía o su ruta
CREATE OR REPLACE FUNCTION fn_lilian_trg_rx4_experiencia()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_guia VARCHAR;
    v_ruta VARCHAR;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM encabeza en
         WHERE en.id_guia = NEW.id_guia
           AND (en.id_estado, en.id_municipio, en.id_ruta) = (NEW.id_estado, NEW.id_municipio, NEW.id_ruta)
    ) THEN
        SELECT acreditacion INTO v_guia FROM guia WHERE id_guia = NEW.id_guia;
        SELECT nombre_ruta  INTO v_ruta FROM ruta
         WHERE (id_estado, id_municipio, id_ruta) = (NEW.id_estado, NEW.id_municipio, NEW.id_ruta);
        RAISE EXCEPTION 'El guía "%" no encabeza la ruta "%". Elige un guía que encabece esa ruta.',
              COALESCE(v_guia, NEW.id_guia::TEXT), COALESCE(v_ruta, 'indicada')
              USING HINT = 'RX4';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rx4_experiencia ON experiencia_promocional;
CREATE TRIGGER trg_lilian_rx4_experiencia
BEFORE INSERT OR UPDATE OF id_guia, id_estado, id_municipio, id_ruta ON experiencia_promocional
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx4_experiencia();

-- b) Al quitar a un guía de una ruta (ENCABEZA) que todavía tiene experiencias con él
CREATE OR REPLACE FUNCTION fn_lilian_trg_rx4_encabeza()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_titulos TEXT;
BEGIN
    IF EXISTS (SELECT 1 FROM encabeza en
                WHERE en.id_guia = OLD.id_guia
                  AND (en.id_estado, en.id_municipio, en.id_ruta) = (OLD.id_estado, OLD.id_municipio, OLD.id_ruta)) THEN
        RETURN NULL;  -- la fila sigue existiendo (por ejemplo, un UPDATE que no cambió la clave)
    END IF;

    SELECT string_agg(x.titulo_exper_promo, ', ' ORDER BY x.titulo_exper_promo)
      INTO v_titulos
      FROM experiencia_promocional x
     WHERE x.id_guia = OLD.id_guia
       AND (x.id_estado, x.id_municipio, x.id_ruta) = (OLD.id_estado, OLD.id_municipio, OLD.id_ruta);

    IF v_titulos IS NOT NULL THEN
        RAISE EXCEPTION 'El guía no puede dejar de encabezar la ruta: dirige las experiencias %.', v_titulos
              USING HINT = 'RX4';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rx4_encabeza ON encabeza;
CREATE CONSTRAINT TRIGGER trg_lilian_rx4_encabeza
AFTER DELETE OR UPDATE ON encabeza
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx4_encabeza();


-- ============================================================================
-- 3. PROCEDIMIENTOS Y FUNCIONES QUE LLAMAN LOS CONTROLADORES
-- ============================================================================

-- RF-31: la institución o el administrador cambia la transitabilidad de una vía.
-- Si la vía pasa a "cierre total" y tiene trasbordos, el trigger 2.3 c) lo impide (RT2).
CREATE OR REPLACE PROCEDURE sp_lilian_cambiar_transitabilidad(
    p_id_via INTEGER,
    p_estado VARCHAR
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_estado NOT IN ('abierta', 'cierre parcial', 'cierre total') THEN
        RAISE EXCEPTION 'El estado de transitabilidad "%" no es válido.', p_estado
              USING ERRCODE = '22023', HINT = 'RD5b';
    END IF;

    UPDATE via SET estado_transitabilidad = p_estado WHERE id_via = p_id_via;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La vía % no existe.', p_id_via USING ERRCODE = 'P0002';
    END IF;
END;
$$;

-- RF-37: la institución o el administrador cambia el estado operativo de una parada.
CREATE OR REPLACE PROCEDURE sp_lilian_cambiar_estado_parada(
    p_codigo VARCHAR,
    p_estado VARCHAR
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_estado NOT IN ('activa', 'en mantenimiento', 'fuera de servicio') THEN
        RAISE EXCEPTION 'El estado de parada "%" no es válido.', p_estado
              USING ERRCODE = '22023', HINT = 'RD6';
    END IF;

    UPDATE parada_trasbordo SET estado_parada = p_estado WHERE codigo_oficial = p_codigo;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La parada % no existe.', p_codigo USING ERRCODE = 'P0002';
    END IF;
END;
$$;

-- RF-57: crea una experiencia con sus hitos (ENGLOBA) en un solo paso y devuelve su id.
-- p_hitos es una lista JSON: [{"id_estado":1,"id_municipio":1,"id_parroquia":3,"id_hito":5}, ...]
-- RX1, RX2 y RD7 los cuidan los CHECK/UNIQUE de la tabla; RX3 y RX4, los triggers 2.4 y 2.5.
CREATE OR REPLACE FUNCTION fn_lilian_crear_experiencia(
    p_titulo        VARCHAR,
    p_activacion    DATE,
    p_descripcion   VARCHAR,
    p_precio        NUMERIC,
    p_cupo          INTEGER,
    p_descuento     NUMERIC,
    p_vencimiento   DATE,
    p_codigo        VARCHAR,
    p_rif           VARCHAR,
    p_id_guia       INTEGER,
    p_id_estado     INTEGER,
    p_id_municipio  INTEGER,
    p_id_ruta       INTEGER,
    p_hitos         JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id INTEGER;
BEGIN
    IF p_hitos IS NULL OR jsonb_typeof(p_hitos) <> 'array' OR jsonb_array_length(p_hitos) = 0 THEN
        RAISE EXCEPTION 'La experiencia debe incluir al menos un hito.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO experiencia_promocional (
        titulo_exper_promo, fecha_activacion, descripcion_exper_promo, precio, cupo_maximo,
        porcentaje_descuento, fecha_vencimiento, codigo_promocional, rif_comercio_aliado,
        id_guia, id_estado, id_municipio, id_ruta)
    VALUES (
        p_titulo, p_activacion, p_descripcion, p_precio, p_cupo,
        p_descuento, p_vencimiento, NULLIF(p_codigo, ''), p_rif,
        p_id_guia, p_id_estado, p_id_municipio, p_id_ruta)
    RETURNING id_exper_promo INTO v_id;

    INSERT INTO engloba (id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo)
    SELECT DISTINCT x.id_estado, x.id_municipio, x.id_parroquia, x.id_hito, v_id
      FROM jsonb_to_recordset(p_hitos) AS x(id_estado INTEGER, id_municipio INTEGER, id_parroquia INTEGER, id_hito INTEGER);

    RETURN v_id;
END;
$$;

-- RF-59: reemplaza los hitos de una experiencia existente.
CREATE OR REPLACE PROCEDURE sp_lilian_reemplazar_hitos_experiencia(
    p_id_exper_promo INTEGER,
    p_hitos          JSONB
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_hitos IS NULL OR jsonb_typeof(p_hitos) <> 'array' OR jsonb_array_length(p_hitos) = 0 THEN
        RAISE EXCEPTION 'La experiencia debe incluir al menos un hito.' USING ERRCODE = '22023';
    END IF;

    DELETE FROM engloba WHERE id_exper_promo = p_id_exper_promo;

    INSERT INTO engloba (id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo)
    SELECT DISTINCT x.id_estado, x.id_municipio, x.id_parroquia, x.id_hito, p_id_exper_promo
      FROM jsonb_to_recordset(p_hitos) AS x(id_estado INTEGER, id_municipio INTEGER, id_parroquia INTEGER, id_hito INTEGER);
END;
$$;


-- ============================================================================
-- 4. VISTAS DE SEGURIDAD Y DE CONSULTA
-- ============================================================================

-- Comercios sin la cuenta bancaria completa (solo los 4 últimos dígitos)
CREATE OR REPLACE VIEW v_comercios_publico AS
SELECT c.rif_comercio_aliado,
       c.razon_social,
       c.categoria_comercio_aliado,
       c.aforo,
       c.nro_permiso_sanitario,
       to_char(c.hora_apertura_comercio_aliado, 'HH24:MI') AS hora_apertura_comercio_aliado,
       to_char(c.hora_cierre_comercio_aliado, 'HH24:MI')   AS hora_cierre_comercio_aliado,
       '****' || right(c.cuenta_bancaria, 4)               AS cuenta_bancaria_enmascarada,
       (SELECT COUNT(*)::int FROM experiencia_promocional ex
         WHERE ex.rif_comercio_aliado = c.rif_comercio_aliado) AS total_experiencias,
       (SELECT COUNT(*)::int FROM experiencia_promocional ex
         WHERE ex.rif_comercio_aliado = c.rif_comercio_aliado
           AND fn_lilian_estado_experiencia(ex.fecha_activacion, ex.fecha_vencimiento) = 'vigente') AS experiencias_vigentes
  FROM comercio_aliado c;

-- Vías con sus modos, sus conexiones y cuántas paradas tienen
CREATE OR REPLACE VIEW v_vias_publico AS
SELECT v.id_via,
       v.nombre_via,
       v.tipo_de_infraestructura,
       v.condiciones_de_terreno,
       v.tridimensionalidad,
       v.estado_transitabilidad,
       COALESCE((SELECT json_agg(m.modos_de_recorrido ORDER BY m.modos_de_recorrido)
                   FROM via_modos_de_recorrido m WHERE m.id_via = v.id_via), '[]') AS modos_de_recorrido,
       COALESCE((SELECT json_agg(json_build_object('id_via', s.id_via, 'nombre_via', s.nombre_via) ORDER BY s.nombre_via)
                   FROM conecta c JOIN via s ON s.id_via = c.id_via_siguiente
                  WHERE c.id_via_anterior = v.id_via), '[]') AS vias_siguientes,
       COALESCE((SELECT json_agg(json_build_object('id_via', a.id_via, 'nombre_via', a.nombre_via) ORDER BY a.nombre_via)
                   FROM conecta c JOIN via a ON a.id_via = c.id_via_anterior
                  WHERE c.id_via_siguiente = v.id_via), '[]') AS vias_anteriores,
       (SELECT COUNT(*)::int FROM se_ubica_en su WHERE su.id_via = v.id_via) AS total_paradas
  FROM via v;

-- Paradas con territorio, instalaciones, vías y si pueden ofrecerse como trasbordo (RT2)
CREATE OR REPLACE VIEW v_paradas_publico AS
SELECT p.codigo_oficial,
       p.nombre_parada,
       p.modalidad_transporte,
       p.tarifa_basica,
       p.capac_maxima,
       p.frecuencia_paso_min,
       p.accesibilidad_parada,
       p.latitud_parada,
       p.longitud_parada,
       p.elevacion_parada,
       to_char(p.hora_apertura_parada, 'HH24:MI') AS hora_apertura_parada,
       to_char(p.hora_cierre_parada, 'HH24:MI')   AS hora_cierre_parada,
       p.estado_parada,
       p.tiene_estacionamiento,
       p.id_estado,
       p.id_municipio,
       p.id_parroquia,
       pq.nombre_parroquia,
       m.nombre_municipio,
       e.nombre_estado,
       COALESCE((SELECT json_agg(i.instalaciones ORDER BY i.instalaciones)
                   FROM parada_instalaciones i WHERE i.codigo_oficial = p.codigo_oficial), '[]') AS instalaciones,
       COALESCE((SELECT json_agg(json_build_object('id_via', v.id_via, 'nombre_via', v.nombre_via,
                                                   'estado_transitabilidad', v.estado_transitabilidad)
                                 ORDER BY v.nombre_via)
                   FROM se_ubica_en s JOIN via v ON v.id_via = s.id_via
                  WHERE s.codigo_oficial = p.codigo_oficial), '[]') AS vias,
       fn_lilian_parada_apta_trasbordo(p.codigo_oficial) AS apta_trasbordo
  FROM parada_trasbordo p
  JOIN parroquia pq ON (pq.id_estado, pq.id_municipio, pq.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
  JOIN municipio m  ON (m.id_estado, m.id_municipio) = (p.id_estado, p.id_municipio)
  JOIN estado e     ON e.id_estado = p.id_estado;

-- Experiencias con estado, precio final, días para vencer, cupo disponible y sus hitos
CREATE OR REPLACE VIEW v_experiencias_publico AS
SELECT ex.id_exper_promo,
       ex.titulo_exper_promo,
       to_char(ex.fecha_activacion, 'YYYY-MM-DD')  AS fecha_activacion,
       to_char(ex.fecha_vencimiento, 'YYYY-MM-DD') AS fecha_vencimiento,
       ex.descripcion_exper_promo,
       ex.precio,
       ex.cupo_maximo,
       ex.porcentaje_descuento,
       ex.codigo_promocional,
       ROUND(ex.precio * (1 - ex.porcentaje_descuento / 100), 2) AS precio_final,
       fn_lilian_estado_experiencia(ex.fecha_activacion, ex.fecha_vencimiento) AS estado_promo,
       (ex.fecha_vencimiento - CURRENT_DATE) AS dias_para_vencer,
       (ex.cupo_maximo - COALESCE((SELECT SUM(c.nro_beneficiarios) FROM credencial_de_acceso c
                                    WHERE c.id_exper_promo = ex.id_exper_promo
                                      AND c.estado_credencial IN ('emitido', 'canjeado')), 0))::int AS cupo_disponible,
       ex.rif_comercio_aliado,
       ca.razon_social,
       ca.categoria_comercio_aliado,
       ex.id_guia,
       g.nro_rtn,
       g.licencia,
       g.acreditacion AS guia_acreditacion,
       ex.id_estado,
       ex.id_municipio,
       ex.id_ruta,
       r.nombre_ruta,
       m.nombre_municipio,
       e.nombre_estado,
       COALESCE((SELECT json_agg(json_build_object(
                          'id_estado', h.id_estado, 'id_municipio', h.id_municipio,
                          'id_parroquia', h.id_parroquia, 'id_hito', h.id_hito, 'nombre_hito', h.nombre_hito)
                        ORDER BY h.nombre_hito)
                   FROM engloba eg
                   JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                                = (eg.id_estado, eg.id_municipio, eg.id_parroquia, eg.id_hito)
                  WHERE eg.id_exper_promo = ex.id_exper_promo), '[]') AS hitos
  FROM experiencia_promocional ex
  JOIN comercio_aliado ca ON ca.rif_comercio_aliado = ex.rif_comercio_aliado
  JOIN guia g             ON g.id_guia = ex.id_guia
  JOIN ruta r      ON (r.id_estado, r.id_municipio, r.id_ruta) = (ex.id_estado, ex.id_municipio, ex.id_ruta)
  JOIN municipio m ON (m.id_estado, m.id_municipio) = (ex.id_estado, ex.id_municipio)
  JOIN estado e    ON e.id_estado = ex.id_estado;


-- ============================================================================
-- 5. ÍNDICES SECUNDARIOS (filtros y uniones frecuentes del módulo)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_lilian_via_transitabilidad   ON via (estado_transitabilidad);
CREATE INDEX IF NOT EXISTS idx_lilian_se_ubica_en_via       ON se_ubica_en (id_via);
CREATE INDEX IF NOT EXISTS idx_lilian_conecta_siguiente     ON conecta (id_via_siguiente);
CREATE INDEX IF NOT EXISTS idx_lilian_comprende_via         ON comprende (id_via);
CREATE INDEX IF NOT EXISTS idx_lilian_parada_territorio     ON parada_trasbordo (id_estado, id_municipio, id_parroquia);
CREATE INDEX IF NOT EXISTS idx_lilian_parada_modalidad_est  ON parada_trasbordo (modalidad_transporte, estado_parada);
CREATE INDEX IF NOT EXISTS idx_lilian_cercana_a_hito        ON cercana_a (id_estado, id_municipio, id_parroquia, id_hito);
CREATE INDEX IF NOT EXISTS idx_lilian_transborda_en_ruta    ON transborda_en (id_estado, id_municipio, id_ruta);
CREATE INDEX IF NOT EXISTS idx_lilian_experiencia_ruta      ON experiencia_promocional (id_estado, id_municipio, id_ruta);
CREATE INDEX IF NOT EXISTS idx_lilian_experiencia_guia      ON experiencia_promocional (id_guia);
CREATE INDEX IF NOT EXISTS idx_lilian_experiencia_comercio  ON experiencia_promocional (rif_comercio_aliado);
CREATE INDEX IF NOT EXISTS idx_lilian_experiencia_vigencia  ON experiencia_promocional (fecha_activacion, fecha_vencimiento);
CREATE INDEX IF NOT EXISTS idx_lilian_engloba_experiencia   ON engloba (id_exper_promo);


-- ============================================================================
-- 6. DOCUMENTACIÓN EN EL CATÁLOGO (COMMENT ON)
-- ============================================================================
COMMENT ON FUNCTION fn_lilian_parada_apta_trasbordo(VARCHAR) IS
    'Autor: Lilian Morales (Equipo 9) | RT2: true si ninguna vía de la parada tiene cierre total.';
COMMENT ON FUNCTION fn_lilian_estado_experiencia(DATE, DATE) IS
    'Autor: Lilian Morales (Equipo 9) | Estado derivado de una experiencia: por activar, vigente o vencida.';
COMMENT ON FUNCTION fn_lilian_hitos_fuera_de_ruta(INTEGER) IS
    'Autor: Lilian Morales (Equipo 9) | RX3: hitos de la experiencia que no están en su ruta.';
COMMENT ON PROCEDURE sp_lilian_cambiar_transitabilidad(INTEGER, VARCHAR) IS
    'Autor: Lilian Morales (Equipo 9) | RF-31: cambia la transitabilidad de una vía (RT2 lo vigila un trigger).';
COMMENT ON PROCEDURE sp_lilian_cambiar_estado_parada(VARCHAR, VARCHAR) IS
    'Autor: Lilian Morales (Equipo 9) | RF-37: cambia el estado operativo de una parada.';
COMMENT ON FUNCTION fn_lilian_crear_experiencia(VARCHAR, DATE, VARCHAR, NUMERIC, INTEGER, NUMERIC, DATE, VARCHAR, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, JSONB) IS
    'Autor: Lilian Morales (Equipo 9) | RF-57: crea una experiencia con sus hitos y devuelve su id.';
COMMENT ON PROCEDURE sp_lilian_reemplazar_hitos_experiencia(INTEGER, JSONB) IS
    'Autor: Lilian Morales (Equipo 9) | RF-59: reemplaza los hitos (ENGLOBA) de una experiencia.';
COMMENT ON VIEW v_comercios_publico IS
    'Autor: Lilian Morales (Equipo 9) | Comercios aliados con la cuenta bancaria enmascarada.';
COMMENT ON VIEW v_vias_publico IS
    'Autor: Lilian Morales (Equipo 9) | Vías con modos, conexiones y total de paradas.';
COMMENT ON VIEW v_paradas_publico IS
    'Autor: Lilian Morales (Equipo 9) | Paradas con territorio, instalaciones, vías y aptitud de trasbordo (RT2).';
COMMENT ON VIEW v_experiencias_publico IS
    'Autor: Lilian Morales (Equipo 9) | Experiencias con estado, precio final, cupo disponible e hitos.';

COMMIT;
