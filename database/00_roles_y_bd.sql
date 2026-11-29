-- 00_roles_y_bd.sql | Autor: Luis | Equipo 9 - RutasVenezuela
-- Crea los superusuarios del equipo y la base de datos rutasvenezuela si no existen.
-- Ejecutar conectado como superusuario (ej. postgres) contra la BD postgres.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'luis_admin') THEN
    CREATE ROLE luis_admin WITH LOGIN SUPERUSER PASSWORD '1010';
  ELSE
    ALTER ROLE luis_admin WITH LOGIN SUPERUSER PASSWORD '1010';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lilian_admin') THEN
    CREATE ROLE lilian_admin WITH LOGIN SUPERUSER PASSWORD '2020';
  ELSE
    ALTER ROLE lilian_admin WITH LOGIN SUPERUSER PASSWORD '2020';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'andres_admin') THEN
    CREATE ROLE andres_admin WITH LOGIN SUPERUSER PASSWORD '3030';
  ELSE
    ALTER ROLE andres_admin WITH LOGIN SUPERUSER PASSWORD '3030';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rutas_admin') THEN
    CREATE ROLE rutas_admin WITH LOGIN SUPERUSER PASSWORD '1010';
  ELSE
    ALTER ROLE rutas_admin WITH LOGIN SUPERUSER PASSWORD '1010';
  END IF;
END
$$;

SELECT 'CREATE DATABASE rutasvenezuela OWNER rutas_admin ENCODING ''UTF8'''
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'rutasvenezuela')\gexec
