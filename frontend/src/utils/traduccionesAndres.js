// Diccionario centralizado de traducciones y títulos legibles para la UI | Autor: Andrés E. Gil B. (Equipo 9)

export const VIEW_LABELS = {
  v_andres_alertas_activas_publico: 'Alertas Activas e Incidencias Verificadas',
  v_andres_evaluaciones_publico: 'Reseñas y Evaluaciones Verificadas',
  v_andres_visitantes_publico: 'Directorio Público de Visitantes',
  v_andres_credenciales_validador: 'Credenciales de Acceso para Validación',
  v_andres_audit_trail_admin: 'Bitácora de Auditoría del Sistema',
};

export const ROLE_LABELS = {
  invitado: 'Invitado',
  visitante: 'Visitante',
  guia: 'Guía Turístico',
  comercio_aliado: 'Comercio Aliado',
  institucion: 'Institución Pública',
  administrador: 'Administrador',
};

export const PG_ROLE_LABELS = {
  rol_invitado: 'Perfil Invitado',
  rol_visitante: 'Perfil Visitante',
  rol_guia: 'Perfil Guía',
  rol_comercio: 'Perfil Comercio',
  rol_institucion: 'Perfil Institución',
  rol_administrador: 'Perfil Administrador',
};

export const DB_USER_LABELS = {
  usr_app_rv: 'Cuenta de Aplicación Restringida',
  usr_gestor_accesos: 'Gestor de Cuentas y Roles',
  rutas_admin: 'Administrador de Base de Datos',
};

export const AUDIT_OP_LABELS = {
  LOGIN: 'Inicio de sesión',
  INSERT: 'Creación de registro',
  UPDATE: 'Actualización',
  DELETE: 'Eliminación',
  PASSWORD: 'Cambio de contraseña',
  ESTADO_CUENTA: 'Cambio de estado',
  CURSOR_SYNC: 'Sincronización de vigencias',
};

export const TABLE_LABELS = {
  'seguridad.cuenta_usuario': 'Cuentas de Usuario',
  'seguridad.auditoria_operaciones': 'Bitácora de Auditoría',
  'public.incidencia': 'Incidencias',
  'public.evaluacion': 'Evaluaciones y Reseñas',
  'public.credencial_de_acceso': 'Credenciales de Acceso',
  'public.incidencia+credencial_de_acceso': 'Incidencias y Credenciales',
};

export function translateView(name) {
  return VIEW_LABELS[name] ?? name;
}

export function translateRole(role) {
  return ROLE_LABELS[role] ?? role;
}

export function translatePgRole(pgRole) {
  return PG_ROLE_LABELS[pgRole] ?? pgRole;
}

export function translateDbUser(dbUser) {
  return DB_USER_LABELS[dbUser] ?? dbUser;
}

export function translateAuditOp(op) {
  return AUDIT_OP_LABELS[op] ?? op;
}

export function translateTable(tableName) {
  return TABLE_LABELS[tableName] ?? tableName;
}
