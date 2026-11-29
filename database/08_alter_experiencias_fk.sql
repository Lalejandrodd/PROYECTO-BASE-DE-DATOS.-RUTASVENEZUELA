-- 08_alter_experiencias_fk.sql
-- Agrega la FK de R24 hacia GUIA
SET client_encoding TO 'UTF8';

BEGIN;

-- R24 EXPERIENCIA_PROMOCIONAL -> GUIA (no se borra un guía que dirige experiencias)
ALTER TABLE experiencia_promocional
    ADD CONSTRAINT fk_experiencia_guia
    FOREIGN KEY (id_guia) REFERENCES guia (id_guia)
    ON UPDATE CASCADE;

COMMIT;
