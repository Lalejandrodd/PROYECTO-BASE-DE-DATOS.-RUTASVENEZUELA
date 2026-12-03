// Contexto de autenticación y sesión JWT por rol | Autor: Andrés E. Gil B. (Equipo 9)
// Maneja los actores del sistema (visitante, guia, comercio_aliado, institucion, administrador)
// persistiendo tanto el perfil como el token JWT real devuelto por /api/auth/login.

import { createContext, useContext, useState } from 'react';
import { authApi, DEMO_LOGIN_PAYLOADS } from '../api/andresApi.js';

const STORAGE_KEY = 'rv_sesion_activa';
const TOKEN_KEY = 'rv_token';

// Cuentas demo de referencia (alineadas con backend/src/utils/credentialStore.js)
export const CUENTAS_DEMO = {
  visitante: {
    rol: 'visitante',
    rolLabel: 'Visitante',
    id_visitante: 1,
    tipo_doc_visitante: 'cédula',
    nro_doc_visitante: '18456321',
    identificador: 'cédula:18456321',
    nombre: 'María Fernanda Rodríguez Pérez',
    pg_role: 'rol_visitante',
  },
  guia: {
    rol: 'guia',
    rolLabel: 'Guía Turístico',
    id_guia: 1,
    nro_rtn: 'RTN-0012345',
    licencia: 'LIC-2019-0456',
    identificador: 'RTN-0012345|LIC-2019-0456',
    nombre: 'Guía Nacional de Turismo',
    pg_role: 'rol_guia',
  },
  comercio_aliado: {
    rol: 'comercio_aliado',
    rolLabel: 'Comercio Aliado',
    rif_comercio_aliado: 'J-30123456-7',
    identificador: 'J-30123456-7',
    nombre: 'Arepera La Candelaria C.A.',
    pg_role: 'rol_comercio',
  },
  institucion: {
    rol: 'institucion',
    rolLabel: 'Institución Pública',
    rif_institucion: 'G-20000001-0',
    identificador: 'G-20000001-0',
    nombre: 'Instituto Nacional de Turismo',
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

function readInitialSession() {
  try {
    const savedUser = localStorage.getItem(STORAGE_KEY);
    const savedToken = localStorage.getItem(TOKEN_KEY);
    if (!savedUser || !savedToken) {
      if (savedUser) localStorage.removeItem(STORAGE_KEY);
      if (savedToken) localStorage.removeItem(TOKEN_KEY);
      return { user: null, token: null };
    }
    return { user: JSON.parse(savedUser), token: savedToken };
  } catch {
    return { user: null, token: null };
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readInitialSession);

  const login = (sessionData, jwtToken) => {
    const nextToken = jwtToken ?? session.token ?? null;
    setSession({ user: sessionData, token: nextToken });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionData));
      if (nextToken) localStorage.setItem(TOKEN_KEY, nextToken);
    } catch {
      // ignore storage errors
    }
  };

  const updateUser = (partialOrFullUser) => {
    setSession((prev) => {
      if (!prev.user) return prev;
      const nextUser =
        typeof partialOrFullUser === 'function'
          ? partialOrFullUser(prev.user)
          : partialOrFullUser?.rol
            ? partialOrFullUser
            : { ...prev.user, ...partialOrFullUser };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
      } catch {
        // ignore storage errors
      }
      return { ...prev, user: nextUser };
    });
  };

  const logout = () => {
    setSession({ user: null, token: null });
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const loginDemoRole = async (rol) => {
    const payload = DEMO_LOGIN_PAYLOADS[rol];
    if (!payload) {
      throw new Error(`No hay credenciales demo configuradas para el rol "${rol}".`);
    }
    const res = await authApi.login(payload);
    login(res.user, res.token);
    return { ok: true, user: res.user };
  };

  const { user, token } = session;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        login,
        updateUser,
        logout,
        loginDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return ctx;
}
