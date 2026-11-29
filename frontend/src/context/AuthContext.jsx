// Contexto de autenticación y sesión por rol | Autor: Andrés Gil (Equipo 9)
// Maneja los actores del sistema (visitante, guia, comercio_aliado, institucion, administrador)
// con persistencia local mientras se conecta el backend real.

import { createContext, useContext, useState } from 'react';

const STORAGE_KEY = 'rv_sesion_activa';

// Cuentas demo tomadas de 09_insert_andres_actores.sql y 11_insert_vias_paradas_experiencias.sql
export const CUENTAS_DEMO = {
  visitante: {
    rol: 'visitante',
    rolLabel: 'Visitante',
    id_visitante: 1,
    tipo_doc_visitante: 'cédula',
    nro_doc_visitante: '18456321',
    identificador: 'Cédula · 18456321',
    nombre: 'María Fernanda Rodríguez Pérez',
    pais_de_origen: 'Venezuela',
    idioma_nativo: 'español',
    grupo_sanguineo: 'O+',
    accesibilidad_visitante: 'ninguna',
    telefono_visitante: '+58-412-5551234',
    pg_role: 'rol_visitante',
  },
  guia: {
    rol: 'guia',
    rolLabel: 'Guía Turístico',
    id_guia: 1,
    nro_rtn: 'RTN-0012345',
    licencia: 'LIC-2019-0456',
    identificador: 'RTN-0012345 · LIC-2019-0456',
    nombre: 'Guía Nacional de Turismo',
    acreditacion: 'Guía Nacional de Turismo',
    zona: 'Distrito Capital',
    anos_de_trayectoria: 8,
    tarifa_horaria: 15.0,
    especialidades: ['historia colonial', 'patrimonio urbano'],
    idiomas: ['español', 'inglés'],
    pg_role: 'rol_guia',
  },
  comercio_aliado: {
    rol: 'comercio_aliado',
    rolLabel: 'Comercio Aliado',
    rif_comercio_aliado: 'J-30123456-7',
    identificador: 'RIF · J-30123456-7',
    nombre: 'Arepera La Candelaria C.A.',
    categoria_comercio_aliado: 'restaurante',
    aforo: 40,
    nro_permiso_sanitario: 'PS-DC-2024-0156',
    hora_apertura_comercio_aliado: '07:00',
    hora_cierre_comercio_aliado: '21:00',
    cuenta_bancaria: '01340123456789012345',
    pg_role: 'rol_comercio',
  },
  institucion: {
    rol: 'institucion',
    rolLabel: 'Institución Pública',
    rif_institucion: 'G-20000002-5',
    identificador: 'RIF · G-20000002-5',
    nombre: 'Instituto del Patrimonio Cultural',
    nivel_de_competencia: 'nacional',
    funcionario_designado: 'Lic. Marta Quintero',
    decreto_de_adscripcion: 'Decreto N.º 2.345, Gaceta Oficial 40.215',
    pg_role: 'rol_institucion',
  },
  administrador: {
    rol: 'administrador',
    rolLabel: 'Administrador',
    identificador: 'ADMIN-RV-01',
    nombre: 'Administrador de Plataforma',
    pg_role: 'rol_administrador',
  },
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const login = (sessionData) => {
    setUser(sessionData);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionData));
    } catch {
      // ignore storage errors
    }
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: Boolean(user), login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return ctx;
}
