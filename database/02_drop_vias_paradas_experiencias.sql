-- 02_drop_vias_paradas_experiencias.sql | Autor: Lilian
-- Elimina las tablas vias, paradas, comercios y experiencias.
SET client_encoding TO 'UTF8';
 
BEGIN;

-- Vistas de 14_triggers_views_lilian.sql (borrado en cascade)
DROP VIEW IF EXISTS v_experiencias_publico CASCADE;
DROP VIEW IF EXISTS v_paradas_publico      CASCADE;
DROP VIEW IF EXISTS v_vias_publico         CASCADE;
DROP VIEW IF EXISTS v_comercios_publico    CASCADE;

DROP TABLE IF EXISTS engloba                  CASCADE;  -- R25
DROP TABLE IF EXISTS experiencia_promocional  CASCADE;  -- R24
DROP TABLE IF EXISTS comercio_aliado          CASCADE;  -- R23
DROP TABLE IF EXISTS transborda_en            CASCADE;  -- R22
DROP TABLE IF EXISTS cercana_a                CASCADE;  -- R21
DROP TABLE IF EXISTS se_ubica_en              CASCADE;  -- R20
DROP TABLE IF EXISTS parada_instalaciones     CASCADE;  -- R19
DROP TABLE IF EXISTS parada_trasbordo         CASCADE;  -- R18
DROP TABLE IF EXISTS comprende                CASCADE;  -- R17
DROP TABLE IF EXISTS conecta                  CASCADE;  -- R16
DROP TABLE IF EXISTS via_modos_de_recorrido   CASCADE;  -- R15
DROP TABLE IF EXISTS via                      CASCADE;  -- R14
COMMIT;
