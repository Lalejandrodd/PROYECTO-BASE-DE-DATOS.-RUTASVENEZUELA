// Middlewares de autenticación JWT y autorización por rol | Autor: Andrés E. Gil B. (Equipo 9)
import { verifyToken } from '../utils/jwt.js';
import { getAccount } from '../utils/credentialStore.js';
import { createHttpError } from '../utils/httpError.js';

export const ROLE_TO_PG_ROLE = {
  invitado: 'rol_invitado',
  visitante: 'rol_visitante',
  guia: 'rol_guia',
  comercio_aliado: 'rol_comercio',
  institucion: 'rol_institucion',
  administrador: 'rol_administrador',
};

function extractBearer(req) {
  const header = req.headers?.authorization ?? '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function hydrateSessionUser(payload) {
  const account = payload.identificador
    ? getAccount(payload.rol, payload.identificador)
    : null;

  if (account && account.estado !== 'Activa') {
    throw createHttpError(
      403,
      `La cuenta está en estado "${account.estado}" y no tiene sesión activa.`
    );
  }

  return {
    ...payload,
    pg_role: payload.pg_role ?? ROLE_TO_PG_ROLE[payload.rol] ?? 'rol_invitado',
  };
}

export function authenticate(req, res, next) {
  try {
    const token = extractBearer(req);
    const payload = verifyToken(token);
    req.user = hydrateSessionUser(payload);
    next();
  } catch (err) {
    next(err);
  }
}

export function optionalAuth(req, res, next) {
  const token = extractBearer(req);
  if (!token) {
    req.user = { rol: 'invitado', pg_role: ROLE_TO_PG_ROLE.invitado };
    return next();
  }

  try {
    const payload = verifyToken(token);
    req.user = hydrateSessionUser(payload);
    return next();
  } catch (err) {
    return next(err);
  }
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.rol)) {
      return next(
        createHttpError(403, 'No tienes permisos para realizar esta acción con tu rol actual.')
      );
    }
    return next();
  };
}
