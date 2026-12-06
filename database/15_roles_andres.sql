-- 15_roles_andres.sql | Autor: Andrés E. Gil B. (C.I. 29.851.688) | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Seguridad lógica en PostgreSQL:
--   1. Roles de grupo (NOLOGIN) alineados con los actores del dominio y plataforma.
--   2. Principio de mínimo privilegio sobre esquema, tablas, columnas, secuencias y rutinas PL/pgSQL.
--   3. Cuentas de usuario (LOGIN) asignadas a cada rol de grupo.
--   4. Documentación COMMENT ON ROLE con autoría y trazabilidad.
--
-- NOTA: Ejecutar después de 00..14. Archivo en UTF-8 sin BOM, envuelto en BEGIN ... COMMIT.
-- Las contraseñas incluidas en este script son ÚNICAMENTE para el entorno académico local
-- de pruebas; en cualquier entorno productivo deben rotarse mediante variables de entorno.

SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- SECCIÓN 1: ROLES DE GRUPO (NOLOGIN) — IDEMPOTENTE
-- Autor: Andrés E. Gil B. | Actores: Invitado, Visitante, Guía, Comercio, Institución, Admin
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_invitado') THEN
        CREATE ROLE rol_invitado NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_visitante') THEN
        CREATE ROLE rol_visitante NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_guia') THEN
        CREATE ROLE rol_guia NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_comercio') THEN
        CREATE ROLE rol_comercio NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_institucion') THEN
        CREATE ROLE rol_institucion NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_administrador') THEN
        CREATE ROLE rol_administrador NOLOGIN;
    END IF;
END
$$;


-- ============================================================================
-- SECCIÓN 2: PRINCIPIO DE MÍNIMO PRIVILEGIO (REVOKE INICIAL)
-- ============================================================================

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA public FROM PUBLIC;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA public FROM
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;

GRANT USAGE ON SCHEMA public TO
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;


-- ============================================================================
-- SECCIÓN 3: PRIVILEGIOS GRANULARES POR ROL DE GRUPO
-- ============================================================================

-- 3.1. rol_invitado: Solo consulta del catálogo público (sin datos financieros/personales)
GRANT SELECT ON TABLE
    estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje,
    ruta, ruta_fija, incluye, encabeza,
    via, via_modos_de_recorrido, conecta, comprende,
    parada_trasbordo, parada_instalaciones, se_ubica_en, cercana_a, transborda_en,
    experiencia_promocional, engloba,
    incidencia, evaluacion,
    guia, guia_especialidades, guia_idiomas, institucion
TO rol_invitado;

GRANT SELECT (
    rif_comercio_aliado,
    razon_social,
    categoria_comercio_aliado,
    aforo,
    hora_apertura_comercio_aliado,
    hora_cierre_comercio_aliado
) ON TABLE comercio_aliado TO rol_invitado;


-- 3.2. rol_visitante: Catálogo público + rutas dinámicas, recorridos, pasos, reseñas, incidencias y credenciales
GRANT SELECT ON TABLE
    estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje,
    ruta, ruta_fija, incluye, encabeza,
    via, via_modos_de_recorrido, conecta, comprende,
    parada_trasbordo, parada_instalaciones, se_ubica_en, cercana_a, transborda_en,
    experiencia_promocional, engloba,
    incidencia, evaluacion,
    guia, guia_especialidades, guia_idiomas, institucion
TO rol_visitante;

GRANT SELECT (
    rif_comercio_aliado,
    razon_social,
    categoria_comercio_aliado,
    aforo,
    hora_apertura_comercio_aliado,
    hora_cierre_comercio_aliado
) ON TABLE comercio_aliado TO rol_visitante;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    ruta, ruta_dinamica, ruta_dinamica_preferencias, incluye,
    completa, pasa_por, evaluacion, incidencia
TO rol_visitante;

GRANT SELECT, INSERT ON TABLE
    reportante, accede_a
TO rol_visitante;

-- RF-67: El visitante puede emitir, consultar y cancelar (UPDATE), nunca borrar físicamente (sin DELETE)
GRANT SELECT, INSERT, UPDATE ON TABLE
    credencial_de_acceso
TO rol_visitante;

GRANT SELECT, UPDATE, DELETE ON TABLE
    visitante
TO rol_visitante;

GRANT USAGE, SELECT ON SEQUENCE
    ruta_id_ruta_seq,
    reportante_id_reportante_seq,
    incidencia_nro_de_reporte_seq
TO rol_visitante;

GRANT EXECUTE ON PROCEDURE sp_andres_cancelar_credencial(VARCHAR, INTEGER) TO rol_visitante;


-- 3.3. rol_guia: Catálogo + perfil de guía, rutas fijas, experiencias promocionales, reportes RG-01..05 y canje
GRANT SELECT ON TABLE
    estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje,
    ruta, ruta_fija, incluye, encabeza,
    via, via_modos_de_recorrido, conecta, comprende,
    parada_trasbordo, parada_instalaciones, se_ubica_en, cercana_a, transborda_en,
    experiencia_promocional, engloba,
    incidencia, evaluacion,
    guia, guia_especialidades, guia_idiomas, institucion,
    completa, pasa_por, accede_a
TO rol_guia;

GRANT SELECT (
    rif_comercio_aliado,
    razon_social,
    categoria_comercio_aliado,
    aforo,
    hora_apertura_comercio_aliado,
    hora_cierre_comercio_aliado
) ON TABLE comercio_aliado TO rol_guia;

-- Columnas estrictamente necesarias para RG-05 (Perfil de visitantes) sin exponer grupo sanguíneo ni teléfono
GRANT SELECT (
    id_visitante,
    pais_de_origen,
    idioma_nativo,
    accesibilidad_visitante,
    nombres_visitante,
    apellidos_visitante
) ON TABLE visitante TO rol_guia;

GRANT SELECT, UPDATE, DELETE ON TABLE
    guia
TO rol_guia;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    guia_especialidades, guia_idiomas,
    ruta, ruta_fija, incluye, comprende, transborda_en, encabeza,
    experiencia_promocional, engloba, incidencia
TO rol_guia;

GRANT SELECT, INSERT ON TABLE
    reportante
TO rol_guia;

GRANT SELECT ON TABLE credencial_de_acceso TO rol_guia;
GRANT UPDATE (estado_credencial, fecha_hora_canje) ON TABLE credencial_de_acceso TO rol_guia;

GRANT USAGE, SELECT ON SEQUENCE
    ruta_id_ruta_seq,
    experiencia_promocional_id_exper_promo_seq,
    reportante_id_reportante_seq,
    incidencia_nro_de_reporte_seq
TO rol_guia;

GRANT EXECUTE ON PROCEDURE sp_andres_canjear_credencial(VARCHAR, INTEGER, VARCHAR, TIMESTAMP) TO rol_guia;


-- 3.4. rol_comercio: Catálogo + comercio aliado, experiencias, reportes RC-01..05 y canje en taquilla
GRANT SELECT ON TABLE
    estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje,
    ruta, ruta_fija, incluye, encabeza,
    via, via_modos_de_recorrido, conecta, comprende,
    parada_trasbordo, parada_instalaciones, se_ubica_en, cercana_a, transborda_en,
    experiencia_promocional, engloba,
    incidencia, evaluacion,
    guia, guia_especialidades, guia_idiomas, institucion,
    completa, pasa_por, accede_a
TO rol_comercio;

-- Columnas necesarias para RC-02 (conciliación) y RC-04 (perfil del cliente)
GRANT SELECT (
    id_visitante,
    tipo_doc_visitante,
    nro_doc_visitante,
    nombres_visitante,
    apellidos_visitante,
    pais_de_origen,
    idioma_nativo
) ON TABLE visitante TO rol_comercio;

GRANT SELECT, UPDATE, DELETE ON TABLE
    comercio_aliado
TO rol_comercio;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    experiencia_promocional, engloba
TO rol_comercio;

GRANT SELECT ON TABLE credencial_de_acceso TO rol_comercio;
GRANT UPDATE (estado_credencial, fecha_hora_canje) ON TABLE credencial_de_acceso TO rol_comercio;

GRANT USAGE, SELECT ON SEQUENCE
    experiencia_promocional_id_exper_promo_seq
TO rol_comercio;

GRANT EXECUTE ON PROCEDURE sp_andres_canjear_credencial(VARCHAR, INTEGER, VARCHAR, TIMESTAMP) TO rol_comercio;


-- 3.5. rol_institucion: Observatorio completo (RI-01..09), verificación/prórroga/cierre de incidencias y estados operativos
GRANT SELECT ON ALL TABLES IN SCHEMA public TO rol_institucion;

GRANT UPDATE (estado_operativo_hito) ON TABLE hito TO rol_institucion;
GRANT UPDATE (estado_transitabilidad) ON TABLE via TO rol_institucion;
GRANT UPDATE (
    estado_parada,
    hora_apertura_parada,
    hora_cierre_parada,
    frecuencia_paso_min,
    capac_maxima,
    tarifa_basica,
    accesibilidad_parada
) ON TABLE parada_trasbordo TO rol_institucion;

GRANT SELECT, INSERT, UPDATE ON TABLE incidencia TO rol_institucion;
GRANT SELECT, INSERT ON TABLE reportante TO rol_institucion;

GRANT USAGE, SELECT ON SEQUENCE
    reportante_id_reportante_seq,
    incidencia_nro_de_reporte_seq
TO rol_institucion;

GRANT EXECUTE ON PROCEDURE sp_andres_verificar_incidencia(INTEGER, VARCHAR, BOOLEAN, VARCHAR, DATE) TO rol_institucion;
GRANT EXECUTE ON PROCEDURE sp_andres_prorrogar_incidencia(INTEGER, DATE, VARCHAR) TO rol_institucion;
GRANT EXECUTE ON PROCEDURE sp_andres_cerrar_incidencia(INTEGER, VARCHAR, DATE) TO rol_institucion;
GRANT EXECUTE ON FUNCTION fn_andres_vencer_incidencias() TO rol_institucion;
GRANT EXECUTE ON FUNCTION fn_andres_calcular_estado_vigencia_incidencia(INTEGER) TO rol_institucion;
GRANT EXECUTE ON PROCEDURE sp_andres_sincronizar_vigencias_cursor(INTEGER, INTEGER) TO rol_institucion;


-- 3.6. rol_administrador: Administración integral del catálogo y cuentas, respetando bloqueo RF-67
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rol_administrador;
REVOKE DELETE ON TABLE credencial_de_acceso FROM rol_administrador;

GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO rol_administrador;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO rol_administrador;
GRANT EXECUTE ON ALL PROCEDURES IN SCHEMA public TO rol_administrador;


-- 3.7. Vistas de seguridad por rol (Págs. 1 y 7 Clases.pdf) — aplicado DESPUÉS de GRANTS generales
REVOKE ALL ON TABLE
    v_andres_visitantes_publico,
    v_andres_alertas_activas_publico,
    v_andres_evaluaciones_publico,
    v_andres_credenciales_validador,
    v_andres_audit_trail_admin
FROM PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;

GRANT SELECT ON TABLE
    v_andres_alertas_activas_publico,
    v_andres_evaluaciones_publico
TO rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;

GRANT SELECT ON TABLE
    v_andres_visitantes_publico,
    v_andres_credenciales_validador
TO rol_guia, rol_comercio, rol_institucion, rol_administrador;

GRANT SELECT ON TABLE
    v_andres_audit_trail_admin
TO rol_administrador;


-- 3.8. Compatibilidad con vistas y rutinas de Luis (14_views_indices_plpgsql_luis.sql) si están presentes
DO $$
BEGIN
    IF to_regclass('public.v_hitos_publico') IS NOT NULL THEN
        EXECUTE 'GRANT SELECT ON TABLE v_hitos_publico, v_rutas_publico, v_anclajes_ar, v_recorridos_resumen TO rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.fn_distancia_3d_metros(numeric,numeric,numeric,numeric,numeric,numeric)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION fn_distancia_3d_metros(NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC) TO rol_visitante, rol_guia, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.fn_promedio_ruta(integer,integer,integer)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION fn_promedio_ruta(INTEGER, INTEGER, INTEGER) TO rol_visitante, rol_guia, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.sp_iniciar_recorrido(integer,integer,integer,integer)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE sp_iniciar_recorrido(INTEGER, INTEGER, INTEGER, INTEGER) TO rol_visitante, rol_administrador';
    END IF;
    IF to_regprocedure('public.sp_finalizar_recorrido(integer,integer,integer,integer,timestamp without time zone)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE sp_finalizar_recorrido(INTEGER, INTEGER, INTEGER, INTEGER, TIMESTAMP) TO rol_visitante, rol_administrador';
    END IF;
END
$$;


-- 3.9. Compatibilidad con vistas y rutinas de Lilian (14_triggers_views_lilian.sql) si están presentes
-- Autor del bloque: Lilian Morales (Equipo 9). Mismo patrón que 3.8.
DO $$
BEGIN
    IF to_regclass('public.v_comercios_publico') IS NOT NULL THEN
        EXECUTE 'GRANT SELECT ON TABLE v_comercios_publico, v_vias_publico, v_paradas_publico, v_experiencias_publico TO rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.fn_lilian_parada_apta_trasbordo(character varying)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION fn_lilian_parada_apta_trasbordo(VARCHAR), fn_lilian_estado_experiencia(DATE, DATE), fn_lilian_hitos_fuera_de_ruta(INTEGER) TO rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.sp_lilian_cambiar_transitabilidad(integer,character varying)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE sp_lilian_cambiar_transitabilidad(INTEGER, VARCHAR), sp_lilian_cambiar_estado_parada(VARCHAR, VARCHAR) TO rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.fn_lilian_crear_experiencia(character varying,date,character varying,numeric,integer,numeric,date,character varying,character varying,integer,integer,integer,integer,jsonb)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION fn_lilian_crear_experiencia(VARCHAR, DATE, VARCHAR, NUMERIC, INTEGER, NUMERIC, DATE, VARCHAR, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, JSONB) TO rol_guia, rol_comercio, rol_administrador';
        EXECUTE 'GRANT EXECUTE ON PROCEDURE sp_lilian_reemplazar_hitos_experiencia(INTEGER, JSONB) TO rol_guia, rol_comercio, rol_administrador';
    END IF;
END
$$;


-- ============================================================================
-- SECCIÓN 4: CUENTAS DE USUARIO (LOGIN) SIN PRIVILEGIOS DBA Y BLINDAJE DE seguridad
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_invitado') THEN
        CREATE ROLE usr_invitado LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_invitado_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_visitante_demo') THEN
        CREATE ROLE usr_visitante_demo LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_visitante_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_guia_demo') THEN
        CREATE ROLE usr_guia_demo LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_guia_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_comercio_demo') THEN
        CREATE ROLE usr_comercio_demo LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_comercio_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_institucion_demo') THEN
        CREATE ROLE usr_institucion_demo LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_institucion_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_admin_rv') THEN
        CREATE ROLE usr_admin_rv LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_admin_dev';
    END IF;
    -- Usuario gestor para crear usuarios con privilegios restringidos (Pág. 7 Clases.pdf)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_gestor_accesos') THEN
        CREATE ROLE usr_gestor_accesos LOGIN NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION PASSWORD 'rv_gestor_roles_dev';
    ELSE
        ALTER ROLE usr_gestor_accesos NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION PASSWORD 'rv_gestor_roles_dev';
    END IF;
    -- Usuario operativo de la aplicación web SIN privilegios de DBA/SUPERUSER (Pág. 7 Clases.pdf)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_app_rv') THEN
        CREATE ROLE usr_app_rv LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD 'rv_app_restringido_2026';
    ELSE
        ALTER ROLE usr_app_rv NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD 'rv_app_restringido_2026';
    END IF;
END
$$;

GRANT rol_invitado      TO usr_invitado;
GRANT rol_visitante     TO usr_visitante_demo;
GRANT rol_guia          TO usr_guia_demo;
GRANT rol_comercio      TO usr_comercio_demo;
GRANT rol_institucion   TO usr_institucion_demo;
GRANT rol_administrador TO usr_admin_rv;

-- El usuario operativo de la app puede asumir cualquiera de los 6 roles funcionales mediante SET LOCAL ROLE
GRANT rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador
   TO usr_app_rv;

-- Blindaje estricto del esquema seguridad: cero acceso directo a cuenta_usuario ni auditoria_operaciones
REVOKE ALL ON SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador, usr_app_rv, usr_gestor_accesos;
REVOKE ALL ON ALL TABLES IN SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador, usr_app_rv, usr_gestor_accesos;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador, usr_app_rv, usr_gestor_accesos;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, usr_gestor_accesos;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, usr_gestor_accesos;

GRANT USAGE ON SCHEMA seguridad TO rol_administrador, usr_app_rv;

GRANT EXECUTE ON FUNCTION
    seguridad.fn_obtener_cuenta_login(VARCHAR, VARCHAR),
    seguridad.fn_obtener_cuenta_publica(VARCHAR, VARCHAR),
    seguridad.fn_listar_cuentas_usuario(VARCHAR, VARCHAR, VARCHAR)
TO rol_administrador, usr_app_rv;

GRANT EXECUTE ON PROCEDURE
    seguridad.sp_registrar_cuenta_usuario(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR),
    seguridad.sp_registrar_acceso_usuario(VARCHAR, VARCHAR),
    seguridad.sp_cambiar_clave_usuario(VARCHAR, VARCHAR, VARCHAR),
    seguridad.sp_actualizar_estado_cuenta(VARCHAR, VARCHAR, VARCHAR),
    seguridad.sp_eliminar_cuenta_usuario(VARCHAR, VARCHAR)
TO rol_administrador, usr_app_rv;


-- ============================================================================
-- SECCIÓN 5: DOCUMENTACIÓN DE ROLES (COMMENT ON ROLE)
-- ============================================================================

COMMENT ON ROLE rol_invitado IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de solo lectura sobre catálogo público turístico (sin datos financieros ni PII).';
COMMENT ON ROLE rol_visitante IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de visitante: rutas dinámicas, recorridos, pasos, reseñas, incidencias y credenciales sin DELETE físico (RF-67).';
COMMENT ON ROLE rol_guia IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de guía turístico acreditado: rutas fijas, experiencias, reportes RG-01..05 y canje único de credenciales.';
COMMENT ON ROLE rol_comercio IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de comercio aliado: experiencias promocionales, reportes RC-01..05 y validación/canje de credenciales.';
COMMENT ON ROLE rol_institucion IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol institucional: observatorio RI-01..09, estados operativos (RF-22, RF-31, RF-37) y verificación/prórroga/cierre de incidencias.';
COMMENT ON ROLE rol_administrador IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de administración integral sobre catálogo, Audit Trail y cuentas, sujeto a RF-67 en credencial_de_acceso.';
COMMENT ON ROLE usr_app_rv IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Cuenta operativa de la aplicación Express SIN SUPERUSER (no-DBA), con acceso controlado a seguridad mediante rutinas SECURITY DEFINER.';
COMMENT ON ROLE usr_gestor_accesos IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Cuenta administrativa restringida con CREATEROLE y NOSUPERUSER para aprovisionamiento de usuarios.';

COMMIT;
