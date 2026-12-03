-- 14_triggers_andres.sql | Autor: Andrés E. Gil B. (C.I. 29.851.688) | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Automatización PL/pgSQL para el Bloque 3 (R26-R36):
--   1. Categoría REPORTANTE (R26): exclusividad entre VISITANTE, GUIA e INSTITUCION.
--   2. INCIDENCIA (R33): RI1, RI2, RI4, RI4b, RF-68, RF-70..RF-74 + procedimientos institucionales.
--   3. EVALUACION (R34): RV2, RV2b, RV3, RF-75.
--   4. CREDENCIAL_DE_ACCESO y ACCEDE_A (R35-R36): RX5, RC3, RC4, participación total (1,n), RF-64..RF-67.
--   5. Comentarios de trazabilidad académica.
--
-- NOTA: Ejecutar después de 00..13. Este archivo está en UTF-8 sin BOM y envuelto en BEGIN ... COMMIT.

SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- SECCIÓN 1: CATEGORÍA REPORTANTE (R26) — EXCLUSIVIDAD ENTRE SUPERCLASES
-- Autor: Andrés E. Gil B. | Cobertura: R26 (Categorización ∪ visitante / guia / institucion)
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_reportante_exclusivo()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_colision BOOLEAN := FALSE;
BEGIN
    IF NEW.id_reportante IS NULL THEN
        RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'visitante' THEN
        v_colision := EXISTS (SELECT 1 FROM guia g WHERE g.id_reportante = NEW.id_reportante)
                   OR EXISTS (SELECT 1 FROM institucion i WHERE i.id_reportante = NEW.id_reportante);
    ELSIF TG_TABLE_NAME = 'guia' THEN
        v_colision := EXISTS (SELECT 1 FROM visitante v WHERE v.id_reportante = NEW.id_reportante)
                   OR EXISTS (SELECT 1 FROM institucion i WHERE i.id_reportante = NEW.id_reportante);
    ELSIF TG_TABLE_NAME = 'institucion' THEN
        v_colision := EXISTS (SELECT 1 FROM visitante v WHERE v.id_reportante = NEW.id_reportante)
                   OR EXISTS (SELECT 1 FROM guia g WHERE g.id_reportante = NEW.id_reportante);
    END IF;

    IF v_colision THEN
        RAISE EXCEPTION 'R26: El id_reportante % ya está asignado a otro tipo de actor (visitante, guía o institución).', NEW.id_reportante;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_visitante_reportante_exclusivo ON visitante;
CREATE TRIGGER trg_andres_visitante_reportante_exclusivo
BEFORE INSERT OR UPDATE OF id_reportante ON visitante
FOR EACH ROW
EXECUTE FUNCTION fn_andres_reportante_exclusivo();

DROP TRIGGER IF EXISTS trg_andres_guia_reportante_exclusivo ON guia;
CREATE TRIGGER trg_andres_guia_reportante_exclusivo
BEFORE INSERT OR UPDATE OF id_reportante ON guia
FOR EACH ROW
EXECUTE FUNCTION fn_andres_reportante_exclusivo();

DROP TRIGGER IF EXISTS trg_andres_institucion_reportante_exclusivo ON institucion;
CREATE TRIGGER trg_andres_institucion_reportante_exclusivo
BEFORE INSERT OR UPDATE OF id_reportante ON institucion
FOR EACH ROW
EXECUTE FUNCTION fn_andres_reportante_exclusivo();


-- ============================================================================
-- SECCIÓN 2: INCIDENCIAS (R33) — RI1, RI2, RI4, RI4b, RF-68, RF-70..RF-74
-- Autor: Andrés E. Gil B. | Cobertura: R33, RI1, RI2, RI4, RI4b, RI5, RI7, RF-68..RF-74
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_validar_incidencia()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_es_institucion BOOLEAN;
    v_es_usuario     BOOLEAN;
    v_fecha_limite   DATE;
BEGIN
    v_es_institucion := EXISTS (
        SELECT 1 FROM institucion i WHERE i.id_reportante = NEW.id_reportante
    );
    v_es_usuario := EXISTS (
        SELECT 1 FROM visitante v WHERE v.id_reportante = NEW.id_reportante
    ) OR EXISTS (
        SELECT 1 FROM guia g WHERE g.id_reportante = NEW.id_reportante
    );

    IF NOT v_es_institucion AND NOT v_es_usuario THEN
        RAISE EXCEPTION 'R26: El reportante % no corresponde a ningún visitante, guía ni institución registrada.', NEW.id_reportante;
    END IF;

    -- RI1 y RI2: estado inicial según tipo de reportante y exigencia de verificación institucional
    IF NOT v_es_institucion THEN
        IF NEW.estado_incidencia = 'preliminar' AND NEW.rif_institucion_verifica IS NOT NULL THEN
            RAISE EXCEPTION 'RI1: Una incidencia en estado preliminar no puede tener institución verificadora asignada.';
        END IF;

        IF NEW.estado_incidencia IN ('activo', 'vencido', 'resuelto', 'rechazado')
           AND NEW.rif_institucion_verifica IS NULL THEN
            RAISE EXCEPTION 'RI2: Toda incidencia reportada por un visitante o guía requiere verificación institucional (rif_institucion_verifica) para pasar al estado %.', NEW.estado_incidencia;
        END IF;
    ELSE
        IF NEW.estado_incidencia = 'preliminar' THEN
            RAISE EXCEPTION 'RI1: Una incidencia reportada directamente por una institución nace en estado activo, no preliminar.';
        END IF;
    END IF;

    -- RI4 y RI4b: vigencia de incidencias activas vs. vencidas
    v_fecha_limite := COALESCE(NEW.fecha_prorroga, NEW.fecha_estimada_resolucion);

    IF NEW.estado_incidencia = 'activo' AND v_fecha_limite < CURRENT_DATE THEN
        RAISE EXCEPTION 'RI4: La incidencia no puede mantenerse activa porque superó su fecha límite de resolución (%).', v_fecha_limite;
    END IF;

    IF NEW.estado_incidencia = 'vencido'
       AND (v_fecha_limite >= CURRENT_DATE OR NEW.rif_institucion_cierra IS NOT NULL) THEN
        RAISE EXCEPTION 'RI4b: Una incidencia solo puede estar vencida si superó su fecha límite (%) y no tiene cierre institucional.', v_fecha_limite;
    END IF;

    -- Reglas de transición y protección post-preliminar en UPDATE (RF-70, RF-72)
    IF TG_OP = 'UPDATE' THEN
        IF OLD.estado_incidencia IN ('resuelto', 'rechazado')
           AND NEW.estado_incidencia IS DISTINCT FROM OLD.estado_incidencia THEN
            RAISE EXCEPTION 'RI2/RI5: La incidencia % se encuentra en estado terminal (%) y no puede cambiar de estado.', OLD.nro_de_reporte, OLD.estado_incidencia;
        END IF;

        IF OLD.estado_incidencia <> 'preliminar' AND NEW.estado_incidencia = 'preliminar' THEN
            RAISE EXCEPTION 'RI2: Una incidencia verificada o cerrada (%) no puede retroceder a estado preliminar.', OLD.nro_de_reporte;
        END IF;

        IF OLD.estado_incidencia <> 'preliminar' AND (
               NEW.id_reportante IS DISTINCT FROM OLD.id_reportante
            OR NEW.fecha_deteccion IS DISTINCT FROM OLD.fecha_deteccion
            OR NEW.hora_deteccion IS DISTINCT FROM OLD.hora_deteccion
            OR NEW.id_estado IS DISTINCT FROM OLD.id_estado
            OR NEW.id_municipio IS DISTINCT FROM OLD.id_municipio
            OR NEW.id_parroquia IS DISTINCT FROM OLD.id_parroquia
            OR NEW.id_hito IS DISTINCT FROM OLD.id_hito
            OR NEW.id_via IS DISTINCT FROM OLD.id_via
        ) THEN
            RAISE EXCEPTION 'RF-70: Solo se puede modificar el elemento afectado o los datos de detección mientras la incidencia esté en estado preliminar.';
        END IF;
    END IF;

    IF NEW.fecha_prorroga IS NOT NULL AND NEW.estado_incidencia IN ('preliminar', 'rechazado') THEN
        RAISE EXCEPTION 'RF-72: Solo se puede registrar prórroga sobre incidencias verificadas (activo, vencido o resuelto).';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_andres_bloquear_delete_incidencia()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF OLD.estado_incidencia <> 'preliminar' THEN
        RAISE EXCEPTION 'RF-74: Solo se pueden retirar incidencias en estado preliminar (el reporte % está en estado %).', OLD.nro_de_reporte, OLD.estado_incidencia;
    END IF;
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_validar_incidencia ON incidencia;
CREATE TRIGGER trg_andres_validar_incidencia
BEFORE INSERT OR UPDATE ON incidencia
FOR EACH ROW
EXECUTE FUNCTION fn_andres_validar_incidencia();

DROP TRIGGER IF EXISTS trg_andres_bloquear_delete_incidencia ON incidencia;
CREATE TRIGGER trg_andres_bloquear_delete_incidencia
BEFORE DELETE ON incidencia
FOR EACH ROW
EXECUTE FUNCTION fn_andres_bloquear_delete_incidencia();

-- Procedimiento RF-71 / RI2: Verificar o rechazar incidencia preliminar con bloqueo de fila
CREATE OR REPLACE PROCEDURE sp_andres_verificar_incidencia(
    p_nro_reporte        INTEGER,
    p_rif_institucion    VARCHAR,
    p_aprobar            BOOLEAN,
    p_severidad          VARCHAR DEFAULT NULL,
    p_fecha_verificacion DATE DEFAULT CURRENT_DATE
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_incidencia incidencia%ROWTYPE;
BEGIN
    SELECT *
    INTO v_incidencia
    FROM incidencia
    WHERE nro_de_reporte = p_nro_reporte
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-71: No existe la incidencia N.º %.', p_nro_reporte;
    END IF;

    IF v_incidencia.estado_incidencia <> 'preliminar' THEN
        RAISE EXCEPTION 'RF-71: La incidencia % está en estado % y solo las preliminares pueden verificarse.', p_nro_reporte, v_incidencia.estado_incidencia;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM institucion i WHERE i.rif_institucion = p_rif_institucion) THEN
        RAISE EXCEPTION 'RI2: La institución con RIF % no existe.', p_rif_institucion;
    END IF;

    UPDATE incidencia
    SET estado_incidencia        = CASE WHEN p_aprobar THEN 'activo' ELSE 'rechazado' END,
        nivel_de_severidad       = COALESCE(p_severidad, nivel_de_severidad),
        rif_institucion_verifica = p_rif_institucion,
        fecha_de_verificacion    = COALESCE(p_fecha_verificacion, CURRENT_DATE)
    WHERE nro_de_reporte = p_nro_reporte;
END;
$$;

-- Procedimiento RF-72 / RI7: Conceder prórroga a incidencia activa o vencida (reactivándola si extiende plazo)
CREATE OR REPLACE PROCEDURE sp_andres_prorrogar_incidencia(
    p_nro_reporte   INTEGER,
    p_fecha_prorroga DATE,
    p_justificacion VARCHAR
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_incidencia incidencia%ROWTYPE;
BEGIN
    SELECT *
    INTO v_incidencia
    FROM incidencia
    WHERE nro_de_reporte = p_nro_reporte
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-72: No existe la incidencia N.º %.', p_nro_reporte;
    END IF;

    IF v_incidencia.estado_incidencia NOT IN ('activo', 'vencido') THEN
        RAISE EXCEPTION 'RF-72: Solo se puede conceder prórroga a incidencias activas o vencidas (estado actual: %).', v_incidencia.estado_incidencia;
    END IF;

    IF p_fecha_prorroga IS NULL OR p_justificacion IS NULL OR BTRIM(p_justificacion) = '' THEN
        RAISE EXCEPTION 'RI7: Toda prórroga requiere fecha_prorroga y justificacion_prorroga no vacías.';
    END IF;

    IF p_fecha_prorroga <= v_incidencia.fecha_estimada_resolucion THEN
        RAISE EXCEPTION 'RI7: La fecha de prórroga (%) debe ser posterior a la fecha estimada de resolución (%).', p_fecha_prorroga, v_incidencia.fecha_estimada_resolucion;
    END IF;

    IF p_fecha_prorroga < CURRENT_DATE THEN
        RAISE EXCEPTION 'RI4: La nueva fecha de prórroga (%) no puede estar vencida respecto a hoy (%).', p_fecha_prorroga, CURRENT_DATE;
    END IF;

    UPDATE incidencia
    SET fecha_prorroga         = p_fecha_prorroga,
        justificacion_prorroga = BTRIM(p_justificacion),
        estado_incidencia      = 'activo'
    WHERE nro_de_reporte = p_nro_reporte;
END;
$$;

-- Procedimiento RF-73 / RI5: Cerrar formalmente una incidencia activa o vencida
CREATE OR REPLACE PROCEDURE sp_andres_cerrar_incidencia(
    p_nro_reporte     INTEGER,
    p_rif_institucion VARCHAR,
    p_fecha_cierre    DATE DEFAULT CURRENT_DATE
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_incidencia incidencia%ROWTYPE;
BEGIN
    SELECT *
    INTO v_incidencia
    FROM incidencia
    WHERE nro_de_reporte = p_nro_reporte
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-73: No existe la incidencia N.º %.', p_nro_reporte;
    END IF;

    IF v_incidencia.estado_incidencia NOT IN ('activo', 'vencido') THEN
        RAISE EXCEPTION 'RF-73: La incidencia % debe estar en estado activo o vencido para cerrarse (estado actual: %).', p_nro_reporte, v_incidencia.estado_incidencia;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM institucion i WHERE i.rif_institucion = p_rif_institucion) THEN
        RAISE EXCEPTION 'RI5: La institución con RIF % no existe.', p_rif_institucion;
    END IF;

    UPDATE incidencia
    SET estado_incidencia      = 'resuelto',
        rif_institucion_cierra = p_rif_institucion,
        fecha_cierre           = COALESCE(p_fecha_cierre, CURRENT_DATE)
    WHERE nro_de_reporte = p_nro_reporte;
END;
$$;

-- Función RI4b: Vencimiento automático de incidencias activas sin cierre institucional cuya fecha límite expiró
CREATE OR REPLACE FUNCTION fn_andres_vencer_incidencias()
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actualizadas INTEGER := 0;
BEGIN
    UPDATE incidencia
    SET estado_incidencia = 'vencido'
    WHERE estado_incidencia = 'activo'
      AND rif_institucion_cierra IS NULL
      AND COALESCE(fecha_prorroga, fecha_estimada_resolucion) < CURRENT_DATE;

    GET DIAGNOSTICS v_actualizadas = ROW_COUNT;
    RETURN v_actualizadas;
END;
$$;


-- ============================================================================
-- SECCIÓN 3: EVALUACIONES (R34) — RV2, RV2b, RV3, RF-75
-- Autor: Andrés E. Gil B. | Cobertura: R34, RV1, RV2, RV2b, RV3, RF-75
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_validar_evaluacion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_verificado BOOLEAN := FALSE;
BEGIN
    IF NEW.id_ruta IS NOT NULL THEN
        -- RV2: El visitante completó la ruta en COMPLETA en o antes de la fecha de emisión
        v_verificado := EXISTS (
            SELECT 1
            FROM completa c
            WHERE c.id_visitante = NEW.id_visitante
              AND c.id_estado    = NEW.id_estado_ruta
              AND c.id_municipio = NEW.id_municipio_ruta
              AND c.id_ruta      = NEW.id_ruta
              AND c.fecha_hora_fin IS NOT NULL
              AND c.fecha_hora_fin::DATE <= NEW.fecha_emision
        );

        IF NOT v_verificado THEN
            RAISE EXCEPTION 'RV2: El visitante % no ha completado la ruta (%, %, %) en o antes del %.',
                NEW.id_visitante, NEW.id_estado_ruta, NEW.id_municipio_ruta, NEW.id_ruta, NEW.fecha_emision;
        END IF;
    ELSIF NEW.id_hito IS NOT NULL THEN
        -- RV2b: El visitante registró su paso por el hito en PASA_POR en o antes de la fecha de emisión
        v_verificado := EXISTS (
            SELECT 1
            FROM pasa_por p
            WHERE p.id_visitante = NEW.id_visitante
              AND p.id_estado    = NEW.id_estado_hito
              AND p.id_municipio = NEW.id_municipio_hito
              AND p.id_parroquia = NEW.id_parroquia
              AND p.id_hito      = NEW.id_hito
              AND p.fecha_hora_paso::DATE <= NEW.fecha_emision
        );

        IF NOT v_verificado THEN
            RAISE EXCEPTION 'RV2b: El visitante % no registra paso por el hito (%, %, %, %) en o antes del %.',
                NEW.id_visitante, NEW.id_estado_hito, NEW.id_municipio_hito, NEW.id_parroquia, NEW.id_hito, NEW.fecha_emision;
        END IF;
    END IF;

    -- RV3: Marca verificada garantizada tras superar RV2 / RV2b
    NEW.marca_verificada_recorr := TRUE;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_validar_evaluacion ON evaluacion;
CREATE TRIGGER trg_andres_validar_evaluacion
BEFORE INSERT OR UPDATE ON evaluacion
FOR EACH ROW
EXECUTE FUNCTION fn_andres_validar_evaluacion();


-- ============================================================================
-- SECCIÓN 4: CREDENCIALES DE ACCESO Y ACCEDE_A (R35, R36)
-- Autor: Andrés E. Gil B. | Cobertura: RX5, RC1..RC4, RF-61..RF-67
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_validar_credencial()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_exp              RECORD;
    v_comercio         RECORD;
    v_ocupados         INTEGER := 0;
    v_hito_fuera_hora  RECORD;
    v_hito_no_englobado RECORD;
BEGIN
    -- RX5: Reglas de experiencia promocional (vigencia, validador y cupo máximo)
    IF NEW.id_exper_promo IS NOT NULL THEN
        SELECT fecha_activacion, fecha_vencimiento, cupo_maximo, id_guia, rif_comercio_aliado
        INTO v_exp
        FROM experiencia_promocional
        WHERE id_exper_promo = NEW.id_exper_promo;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'RX5: La experiencia promocional % no existe.', NEW.id_exper_promo;
        END IF;

        IF NEW.fecha_hora_visita::DATE < v_exp.fecha_activacion
           OR NEW.fecha_hora_visita::DATE > v_exp.fecha_vencimiento THEN
            RAISE EXCEPTION 'RX5: La fecha de visita (%) debe estar dentro de la vigencia de la experiencia (% a %).',
                NEW.fecha_hora_visita::DATE, v_exp.fecha_activacion, v_exp.fecha_vencimiento;
        END IF;

        IF NOT (
               (NEW.id_guia IS NOT NULL AND NEW.id_guia = v_exp.id_guia)
            OR (NEW.rif_comercio_aliado IS NOT NULL AND NEW.rif_comercio_aliado = v_exp.rif_comercio_aliado)
        ) THEN
            RAISE EXCEPTION 'RX5: El validador de la credencial % debe corresponder al guía o comercio aliado de la experiencia promocional %.',
                NEW.codigo_verificacion, NEW.id_exper_promo;
        END IF;

        IF NEW.estado_credencial IN ('emitido', 'canjeado') THEN
            SELECT COALESCE(SUM(ca.nro_beneficiarios), 0)
            INTO v_ocupados
            FROM credencial_de_acceso ca
            WHERE ca.id_exper_promo = NEW.id_exper_promo
              AND ca.estado_credencial IN ('emitido', 'canjeado')
              AND ca.codigo_verificacion <> NEW.codigo_verificacion;

            IF v_ocupados + NEW.nro_beneficiarios > v_exp.cupo_maximo THEN
                RAISE EXCEPTION 'RX5: La experiencia promocional % supera su cupo máximo (%): ocupados %, solicitados %.',
                    NEW.id_exper_promo, v_exp.cupo_maximo, v_ocupados, NEW.nro_beneficiarios;
            END IF;
        END IF;

        IF TG_OP = 'UPDATE' AND NEW.id_exper_promo IS DISTINCT FROM OLD.id_exper_promo THEN
            SELECT a.id_estado, a.id_municipio, a.id_parroquia, a.id_hito
            INTO v_hito_no_englobado
            FROM accede_a a
            WHERE a.codigo_verificacion = NEW.codigo_verificacion
              AND NOT EXISTS (
                  SELECT 1
                  FROM engloba en
                  WHERE en.id_exper_promo = NEW.id_exper_promo
                    AND en.id_estado      = a.id_estado
                    AND en.id_municipio   = a.id_municipio
                    AND en.id_parroquia   = a.id_parroquia
                    AND en.id_hito        = a.id_hito
              )
            LIMIT 1;

            IF FOUND THEN
                RAISE EXCEPTION 'RX5: Existen hitos asociados en accede_a para la credencial % que no pertenecen a la experiencia promocional %.',
                    NEW.codigo_verificacion, NEW.id_exper_promo;
            END IF;
        END IF;
    END IF;

    -- RC3 / RF-64 / RF-65: Canje único e inmutabilidad de estados terminales
    IF TG_OP = 'UPDATE' THEN
        IF OLD.estado_credencial = 'canjeado' THEN
            RAISE EXCEPTION 'RC3: La credencial % ya fue canjeada el % y no puede volver a canjearse ni modificarse.',
                OLD.codigo_verificacion, OLD.fecha_hora_canje;
        END IF;

        IF OLD.estado_credencial IN ('cancelado', 'vencido')
           AND (NEW.estado_credencial IS DISTINCT FROM OLD.estado_credencial
                OR NEW.fecha_hora_canje IS NOT NULL) THEN
            RAISE EXCEPTION 'RC3: La credencial % está en estado % y no admite nuevas transiciones.',
                OLD.codigo_verificacion, OLD.estado_credencial;
        END IF;
    END IF;

    -- RC3: Validación de fecha exacta y horarios operativos al momento de canjear
    IF NEW.estado_credencial = 'canjeado' THEN
        IF NEW.fecha_hora_canje::DATE <> NEW.fecha_hora_visita::DATE THEN
            RAISE EXCEPTION 'RC3: La credencial % solo puede canjearse en la fecha programada de visita (%), no el %.',
                NEW.codigo_verificacion, NEW.fecha_hora_visita::DATE, NEW.fecha_hora_canje::DATE;
        END IF;

        IF NEW.rif_comercio_aliado IS NOT NULL THEN
            SELECT hora_apertura_comercio_aliado, hora_cierre_comercio_aliado, razon_social
            INTO v_comercio
            FROM comercio_aliado
            WHERE rif_comercio_aliado = NEW.rif_comercio_aliado;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'RC1: No existe el comercio aliado con RIF %.', NEW.rif_comercio_aliado;
            END IF;

            IF NEW.fecha_hora_canje::TIME < v_comercio.hora_apertura_comercio_aliado
               OR NEW.fecha_hora_canje::TIME > v_comercio.hora_cierre_comercio_aliado THEN
                RAISE EXCEPTION 'RC3: El canje (%) está fuera del horario operativo del comercio % (% a %).',
                    NEW.fecha_hora_canje::TIME, v_comercio.razon_social,
                    v_comercio.hora_apertura_comercio_aliado, v_comercio.hora_cierre_comercio_aliado;
            END IF;
        END IF;

        SELECT h.nombre_hito, h.hora_apertura_hito, h.horario_cierre_hito
        INTO v_hito_fuera_hora
        FROM accede_a a
        JOIN hito h
          ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
           = (a.id_estado, a.id_municipio, a.id_parroquia, a.id_hito)
        WHERE a.codigo_verificacion = NEW.codigo_verificacion
          AND NOT h.es_libre_acceso
          AND (NEW.fecha_hora_canje::TIME < h.hora_apertura_hito
               OR NEW.fecha_hora_canje::TIME > h.horario_cierre_hito)
        LIMIT 1;

        IF FOUND THEN
            RAISE EXCEPTION 'RC3: El canje (%) está fuera del horario de visita del hito "%" (% a %).',
                NEW.fecha_hora_canje::TIME, v_hito_fuera_hora.nombre_hito,
                v_hito_fuera_hora.hora_apertura_hito, v_hito_fuera_hora.horario_cierre_hito;
        END IF;
    END IF;

    -- RC4: Coherencia temporal del estado vencido
    IF NEW.estado_credencial = 'vencido' AND NEW.fecha_hora_visita >= CURRENT_TIMESTAMP THEN
        RAISE EXCEPTION 'RC4: No se puede marcar como vencida la credencial % cuya fecha de visita (%) aún no ha transcurrido.',
            NEW.codigo_verificacion, NEW.fecha_hora_visita;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_andres_bloquear_delete_credencial()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    RAISE EXCEPTION 'RF-67: Prohibido el borrado físico de credenciales de acceso (código %). Utilice el estado cancelado o vencido.',
        OLD.codigo_verificacion;
END;
$$;

CREATE OR REPLACE FUNCTION fn_andres_validar_accede_a()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_cred RECORD;
    v_hito RECORD;
BEGIN
    SELECT id_exper_promo, estado_credencial, fecha_hora_canje
    INTO v_cred
    FROM credencial_de_acceso
    WHERE codigo_verificacion = NEW.codigo_verificacion;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'R36: No existe la credencial %.', NEW.codigo_verificacion;
    END IF;

    -- RX5: Si proviene de experiencia promocional, todo hito en accede_a debe estar englobado por dicha experiencia
    IF v_cred.id_exper_promo IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM engloba en
            WHERE en.id_exper_promo = v_cred.id_exper_promo
              AND en.id_estado      = NEW.id_estado
              AND en.id_municipio   = NEW.id_municipio
              AND en.id_parroquia   = NEW.id_parroquia
              AND en.id_hito        = NEW.id_hito
        ) THEN
            RAISE EXCEPTION 'RX5: El hito (%, %, %, %) no forma parte de los hitos englobados por la experiencia promocional %.',
                NEW.id_estado, NEW.id_municipio, NEW.id_parroquia, NEW.id_hito, v_cred.id_exper_promo;
        END IF;
    END IF;

    -- RC3: Si la credencial ya figura canjeada, verificar horario del hito agregado
    IF v_cred.estado_credencial = 'canjeado' AND v_cred.fecha_hora_canje IS NOT NULL THEN
        SELECT nombre_hito, es_libre_acceso, hora_apertura_hito, horario_cierre_hito
        INTO v_hito
        FROM hito
        WHERE (id_estado, id_municipio, id_parroquia, id_hito)
            = (NEW.id_estado, NEW.id_municipio, NEW.id_parroquia, NEW.id_hito);

        IF FOUND AND NOT v_hito.es_libre_acceso
           AND (v_cred.fecha_hora_canje::TIME < v_hito.hora_apertura_hito
                OR v_cred.fecha_hora_canje::TIME > v_hito.horario_cierre_hito) THEN
            RAISE EXCEPTION 'RC3: El canje (%) de la credencial % queda fuera del horario operativo del hito "%" (% a %).',
                v_cred.fecha_hora_canje::TIME, NEW.codigo_verificacion, v_hito.nombre_hito,
                v_hito.hora_apertura_hito, v_hito.horario_cierre_hito;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- Participación total (1,n) de CREDENCIAL_DE_ACCESO en ACCEDE_A mediante constraint triggers diferidos
CREATE OR REPLACE FUNCTION fn_andres_credencial_tiene_hito()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM credencial_de_acceso ca WHERE ca.codigo_verificacion = NEW.codigo_verificacion
    ) AND NOT EXISTS (
        SELECT 1 FROM accede_a a WHERE a.codigo_verificacion = NEW.codigo_verificacion
    ) THEN
        RAISE EXCEPTION 'R35/R36: Toda credencial de acceso (%) debe dar acceso al menos a un hito en accede_a.',
            NEW.codigo_verificacion;
    END IF;

    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION fn_andres_accede_a_no_vacio()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM credencial_de_acceso ca WHERE ca.codigo_verificacion = OLD.codigo_verificacion
    ) AND NOT EXISTS (
        SELECT 1 FROM accede_a a WHERE a.codigo_verificacion = OLD.codigo_verificacion
    ) THEN
        RAISE EXCEPTION 'R35/R36: No se puede dejar la credencial % sin al menos un hito asociado en accede_a.',
            OLD.codigo_verificacion;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_validar_credencial ON credencial_de_acceso;
CREATE TRIGGER trg_andres_validar_credencial
BEFORE INSERT OR UPDATE ON credencial_de_acceso
FOR EACH ROW
EXECUTE FUNCTION fn_andres_validar_credencial();

DROP TRIGGER IF EXISTS trg_andres_bloquear_delete_credencial ON credencial_de_acceso;
CREATE TRIGGER trg_andres_bloquear_delete_credencial
BEFORE DELETE ON credencial_de_acceso
FOR EACH ROW
EXECUTE FUNCTION fn_andres_bloquear_delete_credencial();

DROP TRIGGER IF EXISTS trg_andres_credencial_tiene_hito ON credencial_de_acceso;
CREATE CONSTRAINT TRIGGER trg_andres_credencial_tiene_hito
AFTER INSERT ON credencial_de_acceso
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_andres_credencial_tiene_hito();

DROP TRIGGER IF EXISTS trg_andres_validar_accede_a ON accede_a;
CREATE TRIGGER trg_andres_validar_accede_a
BEFORE INSERT OR UPDATE ON accede_a
FOR EACH ROW
EXECUTE FUNCTION fn_andres_validar_accede_a();

DROP TRIGGER IF EXISTS trg_andres_accede_a_no_vacio ON accede_a;
CREATE CONSTRAINT TRIGGER trg_andres_accede_a_no_vacio
AFTER DELETE ON accede_a
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_andres_accede_a_no_vacio();

-- Procedimiento RF-64 / RC3: Canje único atómico con bloqueo SELECT ... FOR UPDATE y verificación de validador asignado
CREATE OR REPLACE PROCEDURE sp_andres_canjear_credencial(
    p_codigo_verificacion VARCHAR,
    p_id_guia             INTEGER DEFAULT NULL,
    p_rif_comercio        VARCHAR DEFAULT NULL,
    p_fecha_hora_canje    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_cred credencial_de_acceso%ROWTYPE;
BEGIN
    IF (p_id_guia IS NULL) = (p_rif_comercio IS NULL) THEN
        RAISE EXCEPTION 'RC1/RF-64: Debe indicar exactamente un validador (p_id_guia o p_rif_comercio) para canjear la credencial.';
    END IF;

    SELECT *
    INTO v_cred
    FROM credencial_de_acceso
    WHERE codigo_verificacion = p_codigo_verificacion
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-63: No existe la credencial con código %.', p_codigo_verificacion;
    END IF;

    IF v_cred.estado_credencial <> 'emitido' THEN
        RAISE EXCEPTION 'RC3: La credencial % no puede canjearse porque su estado actual es %.',
            p_codigo_verificacion, v_cred.estado_credencial;
    END IF;

    IF (p_id_guia IS NOT NULL AND v_cred.id_guia IS DISTINCT FROM p_id_guia)
       OR (p_rif_comercio IS NOT NULL AND v_cred.rif_comercio_aliado IS DISTINCT FROM p_rif_comercio) THEN
        RAISE EXCEPTION 'RF-63: La credencial % no está asignada al validador indicado.', p_codigo_verificacion;
    END IF;

    UPDATE credencial_de_acceso
    SET estado_credencial = 'canjeado',
        fecha_hora_canje  = COALESCE(p_fecha_hora_canje, CURRENT_TIMESTAMP)
    WHERE codigo_verificacion = p_codigo_verificacion;
END;
$$;

-- Procedimiento RF-65: Cancelación por el visitante titular únicamente mientras siga emitida
CREATE OR REPLACE PROCEDURE sp_andres_cancelar_credencial(
    p_codigo_verificacion VARCHAR,
    p_id_visitante        INTEGER
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_cred credencial_de_acceso%ROWTYPE;
BEGIN
    SELECT *
    INTO v_cred
    FROM credencial_de_acceso
    WHERE codigo_verificacion = p_codigo_verificacion
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-65: No existe la credencial %.', p_codigo_verificacion;
    END IF;

    IF v_cred.id_visitante <> p_id_visitante THEN
        RAISE EXCEPTION 'RF-65: El visitante % no es titular de la credencial %.', p_id_visitante, p_codigo_verificacion;
    END IF;

    IF v_cred.estado_credencial <> 'emitido' THEN
        RAISE EXCEPTION 'RF-65: Solo se pueden cancelar credenciales en estado emitido (estado actual: %).',
            v_cred.estado_credencial;
    END IF;

    UPDATE credencial_de_acceso
    SET estado_credencial = 'cancelado'
    WHERE codigo_verificacion = p_codigo_verificacion;
END;
$$;

-- Función RF-66 / RC4: Vencimiento automático de credenciales emitidas cuya fecha/hora de visita expiró
CREATE OR REPLACE FUNCTION fn_andres_vencer_credenciales()
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actualizadas INTEGER := 0;
BEGIN
    UPDATE credencial_de_acceso
    SET estado_credencial = 'vencido'
    WHERE estado_credencial = 'emitido'
      AND fecha_hora_visita < CURRENT_TIMESTAMP;

    GET DIAGNOSTICS v_actualizadas = ROW_COUNT;
    RETURN v_actualizadas;
END;
$$;


-- ============================================================================
-- SECCIÓN 5: COMENTARIOS DE TRAZABILIDAD Y AUTORÍA
-- ============================================================================

COMMENT ON FUNCTION fn_andres_reportante_exclusivo() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R26: Garantiza exclusividad del id_reportante entre visitante, guia e institucion.';
COMMENT ON FUNCTION fn_andres_validar_incidencia() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R33 (RI1, RI2, RI4, RI4b, RF-68, RF-70, RF-72): Valida ciclo de vida, verificación institucional y vigencia de incidencias.';
COMMENT ON FUNCTION fn_andres_bloquear_delete_incidencia() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-74: Permite eliminar incidencias únicamente mientras permanecen en estado preliminar.';
COMMENT ON PROCEDURE sp_andres_verificar_incidencia(INTEGER, VARCHAR, BOOLEAN, VARCHAR, DATE) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-71 / RI2: Verifica o rechaza una incidencia preliminar mediante bloqueo FOR UPDATE.';
COMMENT ON PROCEDURE sp_andres_prorrogar_incidencia(INTEGER, DATE, VARCHAR) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-72 / RI7: Registra prórroga justificada posterior a la fecha estimada de resolución.';
COMMENT ON PROCEDURE sp_andres_cerrar_incidencia(INTEGER, VARCHAR, DATE) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-73 / RI5: Cierra formalmente una incidencia asignando institución y fecha de cierre.';
COMMENT ON FUNCTION fn_andres_vencer_incidencias() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RI4b: Marca como vencido toda incidencia activa sin cierre cuyo plazo ya expiró.';
COMMENT ON FUNCTION fn_andres_validar_evaluacion() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R34 (RV2, RV2b, RV3, RF-75): Exige recorrido completado en completa o paso registrado en pasa_por antes de evaluar.';
COMMENT ON FUNCTION fn_andres_validar_credencial() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R35 (RX5, RC3, RC4, RF-64, RF-65): Valida vigencia y cupo de experiencia, canje único en fecha/horario y vencimiento.';
COMMENT ON FUNCTION fn_andres_bloquear_delete_credencial() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-67: Bloquea el borrado físico de registros en credencial_de_acceso.';
COMMENT ON FUNCTION fn_andres_validar_accede_a() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R36 (RX5, RC3): Exige que los hitos de una credencial promocional estén englobados en su experiencia y cumplan horario al canjear.';
COMMENT ON FUNCTION fn_andres_credencial_tiene_hito() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R35/R36: Constraint trigger diferido que exige al menos un hito en accede_a por cada credencial.';
COMMENT ON FUNCTION fn_andres_accede_a_no_vacio() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R35/R36: Constraint trigger diferido que impide dejar una credencial sin hitos en accede_a.';
COMMENT ON PROCEDURE sp_andres_canjear_credencial(VARCHAR, INTEGER, VARCHAR, TIMESTAMP) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-64 / RC3: Canje único atómico con SELECT ... FOR UPDATE y verificación del validador asignado.';
COMMENT ON PROCEDURE sp_andres_cancelar_credencial(VARCHAR, INTEGER) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-65: Cancela una credencial emitida verificando su titular.';
COMMENT ON FUNCTION fn_andres_vencer_credenciales() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-66 / RC4: Pasa automáticamente a vencido las credenciales emitidas cuya fecha de visita expiró.';

COMMIT;
