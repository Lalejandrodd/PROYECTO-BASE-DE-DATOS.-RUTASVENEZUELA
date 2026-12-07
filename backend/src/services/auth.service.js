// Servicio de Autenticación, Registro, Perfil y Cuentas (RF-01..RF-12) | Autor: Andrés E. Gil B. (Equipo 9)
import { query, withTransaction } from '../config/db.js';
import { ROLE_TO_PG_ROLE } from '../middlewares/auth.middleware.js';
import {
  changeAccountPasswordDb,
  deleteAccountDb,
  getAccountDb,
  listAccountsDb,
  registerAccountDb,
  updateAccountStatusDb,
  verifyAccountPasswordDb,
} from '../utils/credentialStore.js';
import { createHttpError, parsePagination } from '../utils/httpError.js';
import { signToken } from '../utils/jwt.js';

const GRUPOS_SANGUINEOS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const TIPOS_DOC = ['cédula', 'pasaporte'];
const NIVELES_INSTITUCION = ['nacional', 'estadal', 'municipal'];
const CEDULA_REGEX = /^[0-9]*[1-9][0-9]*$/;

const ROLE_LABELS = {
  visitante: 'Visitante',
  guia: 'Guía Turístico',
  comercio_aliado: 'Comercio Aliado',
  institucion: 'Institución Pública',
  administrador: 'Administrador',
};

export function buildIdentifier(rol, body = {}) {
  switch (rol) {
    case 'visitante': {
      const tipo = String(body.tipo_doc_visitante ?? '').trim().toLowerCase();
      const nro = String(body.nro_doc_visitante ?? '').trim();
      if (!tipo || !nro) {
        throw createHttpError(400, 'Debes indicar tipo_doc_visitante y nro_doc_visitante.');
      }
      return `${tipo}:${nro}`;
    }
    case 'guia': {
      const rtn = String(body.nro_rtn ?? '').trim();
      const lic = String(body.licencia ?? '').trim();
      if (!rtn || !lic) {
        throw createHttpError(400, 'Debes indicar nro_rtn y licencia.');
      }
      return `${rtn}|${lic}`;
    }
    case 'comercio_aliado': {
      const rif = String(body.rif_comercio_aliado ?? '').trim();
      if (!rif) throw createHttpError(400, 'Debes indicar rif_comercio_aliado.');
      return rif;
    }
    case 'institucion': {
      const rif = String(body.rif_institucion ?? '').trim();
      if (!rif) throw createHttpError(400, 'Debes indicar rif_institucion.');
      return rif;
    }
    case 'administrador': {
      const cod = String(body.codigo_admin ?? body.identificador ?? '').trim();
      if (!cod) throw createHttpError(400, 'Debes indicar codigo_admin o identificador.');
      return cod;
    }
    default:
      throw createHttpError(400, `Rol inválido: "${rol}".`);
  }
}

function formatVisitanteUser(row, identificador) {
  return {
    rol: 'visitante',
    rolLabel: ROLE_LABELS.visitante,
    identificador,
    id_visitante: row.id_visitante,
    tipo_doc_visitante: row.tipo_doc_visitante,
    nro_doc_visitante: row.nro_doc_visitante,
    nombre: `${row.nombres_visitante} ${row.apellidos_visitante}`,
    nombres_visitante: row.nombres_visitante,
    apellidos_visitante: row.apellidos_visitante,
    pais_de_origen: row.pais_de_origen,
    idioma_nativo: row.idioma_nativo,
    grupo_sanguineo: row.grupo_sanguineo,
    accesibilidad_visitante: row.accesibilidad_visitante,
    telefono_visitante: row.telefono_visitante,
    id_reportante: row.id_reportante,
    pg_role: ROLE_TO_PG_ROLE.visitante,
  };
}

function formatGuiaUser(row, especialidades, idiomas, identificador) {
  return {
    rol: 'guia',
    rolLabel: ROLE_LABELS.guia,
    identificador,
    id_guia: row.id_guia,
    nro_rtn: row.nro_rtn,
    licencia: row.licencia,
    nombre: row.acreditacion,
    acreditacion: row.acreditacion,
    zona: row.zona,
    anos_de_trayectoria: row.anos_de_trayectoria,
    tarifa_horaria: row.tarifa_horaria,
    especialidades,
    idiomas,
    id_reportante: row.id_reportante,
    pg_role: ROLE_TO_PG_ROLE.guia,
  };
}

function formatComercioUser(row) {
  return {
    rol: 'comercio_aliado',
    rolLabel: ROLE_LABELS.comercio_aliado,
    identificador: row.rif_comercio_aliado,
    rif_comercio_aliado: row.rif_comercio_aliado,
    nombre: row.razon_social,
    razon_social: row.razon_social,
    categoria_comercio_aliado: row.categoria_comercio_aliado,
    aforo: row.aforo,
    nro_permiso_sanitario: row.nro_permiso_sanitario,
    hora_apertura_comercio_aliado: row.hora_apertura_comercio_aliado,
    hora_cierre_comercio_aliado: row.hora_cierre_comercio_aliado,
    cuenta_bancaria: row.cuenta_bancaria,
    pg_role: ROLE_TO_PG_ROLE.comercio_aliado,
  };
}

function formatInstitucionUser(row) {
  return {
    rol: 'institucion',
    rolLabel: ROLE_LABELS.institucion,
    identificador: row.rif_institucion,
    rif_institucion: row.rif_institucion,
    nombre: row.denominacion_oficial,
    denominacion_oficial: row.denominacion_oficial,
    nivel_de_competencia: row.nivel_de_competencia,
    funcionario_designado: row.funcionario_designado,
    decreto_de_adscripcion: row.decreto_de_adscripcion,
    id_reportante: row.id_reportante,
    pg_role: ROLE_TO_PG_ROLE.institucion,
  };
}

async function fetchGuiaArrays(idGuia) {
  const [espRes, idiRes] = await Promise.all([
    query('SELECT especialidades FROM guia_especialidades WHERE id_guia = $1 ORDER BY especialidades', [idGuia]),
    query('SELECT idiomas FROM guia_idiomas WHERE id_guia = $1 ORDER BY idiomas', [idGuia]),
  ]);
  return {
    especialidades: espRes.rows.map((r) => r.especialidades),
    idiomas: idiRes.rows.map((r) => r.idiomas),
  };
}

async function fetchActorProfileFromDb(rol, identificador) {
  if (rol === 'administrador') {
    const account = await getAccountDb('administrador', identificador);
    return {
      rol: 'administrador',
      rolLabel: ROLE_LABELS.administrador,
      identificador,
      nombre: account?.nombre ?? 'Administrador de Plataforma',
      pg_role: ROLE_TO_PG_ROLE.administrador,
    };
  }

  if (rol === 'visitante') {
    const [tipo, ...rest] = identificador.split(':');
    const nro = rest.join(':');
    const { rows } = await query(
      'SELECT * FROM visitante WHERE tipo_doc_visitante = $1 AND nro_doc_visitante = $2',
      [tipo, nro]
    );
    if (!rows.length) throw createHttpError(404, 'Visitante no encontrado en la base de datos.');
    return formatVisitanteUser(rows[0], identificador);
  }

  if (rol === 'guia') {
    const [rtn, ...rest] = identificador.split('|');
    const licencia = rest.join('|');
    const { rows } = await query('SELECT * FROM guia WHERE nro_rtn = $1 AND licencia = $2', [
      rtn,
      licencia,
    ]);
    if (!rows.length) throw createHttpError(404, 'Guía turístico no encontrado en la base de datos.');
    const { especialidades, idiomas } = await fetchGuiaArrays(rows[0].id_guia);
    return formatGuiaUser(rows[0], especialidades, idiomas, identificador);
  }

  if (rol === 'comercio_aliado') {
    const { rows } = await query('SELECT * FROM comercio_aliado WHERE rif_comercio_aliado = $1', [
      identificador,
    ]);
    if (!rows.length) throw createHttpError(404, 'Comercio aliado no encontrado en la base de datos.');
    return formatComercioUser(rows[0]);
  }

  if (rol === 'institucion') {
    const { rows } = await query('SELECT * FROM institucion WHERE rif_institucion = $1', [
      identificador,
    ]);
    if (!rows.length) throw createHttpError(404, 'Institución no encontrada en la base de datos.');
    return formatInstitucionUser(rows[0]);
  }

  throw createHttpError(400, `Rol inválido: "${rol}".`);
}

export async function login(body = {}) {
  const { rol, password } = body;
  if (!rol || !password) {
    throw createHttpError(400, 'Debes indicar rol, identificador y contraseña.');
  }

  const identificador = buildIdentifier(rol, body);
  await verifyAccountPasswordDb(rol, identificador, password);

  const user = await fetchActorProfileFromDb(rol, identificador);
  const token = signToken(user);
  return { token, user };
}

export async function register(body = {}) {
  const { rol, password } = body;
  if (!['visitante', 'guia', 'comercio_aliado'].includes(rol)) {
    throw createHttpError(400, 'El registro público solo admite visitante, guia o comercio_aliado.');
  }
  if (!password || String(password).length < 6) {
    throw createHttpError(400, 'La contraseña debe tener al menos 6 caracteres.');
  }

  const identificador = buildIdentifier(rol, body);
  if (await getAccountDb(rol, identificador)) {
    throw createHttpError(409, 'Ya existe una cuenta registrada con ese identificador.');
  }

  if (rol === 'visitante') {
    const tipo = String(body.tipo_doc_visitante).trim().toLowerCase();
    const nro = String(body.nro_doc_visitante).trim();
    if (!TIPOS_DOC.includes(tipo)) {
      throw createHttpError(400, 'RU6: tipo_doc_visitante debe ser "cédula" o "pasaporte".');
    }
    if (tipo === 'cédula' && !CEDULA_REGEX.test(nro)) {
      throw createHttpError(400, 'RU7: Una cédula solo debe contener dígitos y ser mayor que cero.');
    }
    if (!GRUPOS_SANGUINEOS.includes(body.grupo_sanguineo)) {
      throw createHttpError(400, 'RD11: Grupo sanguíneo inválido.');
    }
    for (const field of [
      'nombres_visitante',
      'apellidos_visitante',
      'pais_de_origen',
      'idioma_nativo',
      'accesibilidad_visitante',
      'telefono_visitante',
    ]) {
      if (!body[field] || !String(body[field]).trim()) {
        throw createHttpError(400, `El campo obligatorio "${field}" es requerido.`);
      }
    }

    const { rows } = await query(
      `INSERT INTO visitante (
        tipo_doc_visitante, nro_doc_visitante, nombres_visitante, apellidos_visitante,
        pais_de_origen, idioma_nativo, grupo_sanguineo, accesibilidad_visitante, telefono_visitante
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        tipo,
        nro,
        body.nombres_visitante.trim(),
        body.apellidos_visitante.trim(),
        body.pais_de_origen.trim(),
        body.idioma_nativo.trim(),
        body.grupo_sanguineo,
        body.accesibilidad_visitante.trim(),
        body.telefono_visitante.trim(),
      ]
    );

    const user = formatVisitanteUser(rows[0], identificador);
    await registerAccountDb({
      rol: 'visitante',
      rolBd: ROLE_TO_PG_ROLE.visitante,
      identificador,
      nombre: user.nombre,
      password,
      estado: 'Activa',
    });
    const token = signToken(user);
    return { token, user };
  }

  if (rol === 'guia') {
    const especialidades = Array.isArray(body.especialidades)
      ? body.especialidades.map((e) => String(e).trim()).filter(Boolean)
      : [];
    const idiomas = Array.isArray(body.idiomas)
      ? body.idiomas.map((i) => String(i).trim()).filter(Boolean)
      : [];

    if (!especialidades.length || !idiomas.length) {
      throw createHttpError(400, 'RF-02: El guía debe indicar al menos una especialidad y un idioma.');
    }
    const anos = Number(body.anos_de_trayectoria);
    const tarifa = Number(body.tarifa_horaria);
    if (!Number.isInteger(anos) || anos < 0) {
      throw createHttpError(400, 'RD11: anos_de_trayectoria debe ser un entero mayor o igual a 0.');
    }
    if (!Number.isFinite(tarifa) || tarifa <= 0) {
      throw createHttpError(400, 'RD11: tarifa_horaria debe ser mayor que cero.');
    }

    const row = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO guia (
          nro_rtn, licencia, acreditacion, zona, anos_de_trayectoria, tarifa_horaria
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
          body.nro_rtn.trim(),
          body.licencia.trim(),
          String(body.acreditacion ?? '').trim(),
          String(body.zona ?? '').trim(),
          anos,
          tarifa,
        ]
      );
      const guiaRow = rows[0];

      for (const esp of [...new Set(especialidades)]) {
        await client.query(
          'INSERT INTO guia_especialidades (id_guia, especialidades) VALUES ($1, $2)',
          [guiaRow.id_guia, esp]
        );
      }
      for (const idi of [...new Set(idiomas)]) {
        await client.query(
          'INSERT INTO guia_idiomas (id_guia, idiomas) VALUES ($1, $2)',
          [guiaRow.id_guia, idi]
        );
      }
      return guiaRow;
    });

    const user = formatGuiaUser(row, [...new Set(especialidades)], [...new Set(idiomas)], identificador);
    await registerAccountDb({
      rol: 'guia',
      rolBd: ROLE_TO_PG_ROLE.guia,
      identificador,
      nombre: user.nombre,
      password,
      estado: 'Pendiente',
    });
    return {
      mensaje: 'Solicitud de registro de guía recibida. Queda Pendiente hasta aprobación del Administrador.',
      estado: 'Pendiente',
      user,
    };
  }

  // comercio_aliado (RF-03)
  const aforo = Number(body.aforo);
  if (!Number.isInteger(aforo) || aforo <= 0) {
    throw createHttpError(400, 'RD11: El aforo debe ser un entero positivo.');
  }
  if (
    !body.hora_apertura_comercio_aliado ||
    !body.hora_cierre_comercio_aliado ||
    body.hora_apertura_comercio_aliado >= body.hora_cierre_comercio_aliado
  ) {
    throw createHttpError(400, 'RD12: La hora de apertura debe ser menor que la hora de cierre.');
  }

  const { rows } = await query(
    `INSERT INTO comercio_aliado (
      rif_comercio_aliado, razon_social, categoria_comercio_aliado, aforo,
      nro_permiso_sanitario, hora_apertura_comercio_aliado, hora_cierre_comercio_aliado, cuenta_bancaria
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *`,
    [
      body.rif_comercio_aliado.trim(),
      String(body.razon_social ?? '').trim(),
      String(body.categoria_comercio_aliado ?? '').trim(),
      aforo,
      String(body.nro_permiso_sanitario ?? '').trim(),
      body.hora_apertura_comercio_aliado,
      body.hora_cierre_comercio_aliado,
      String(body.cuenta_bancaria ?? '').trim(),
    ]
  );

  const user = formatComercioUser(rows[0]);
  await registerAccountDb({
    rol: 'comercio_aliado',
    rolBd: ROLE_TO_PG_ROLE.comercio_aliado,
    identificador,
    nombre: user.nombre,
    password,
    estado: 'Pendiente',
  });
  return {
    mensaje: 'Solicitud de registro de comercio aliado recibida. Queda Pendiente hasta aprobación del Administrador.',
    estado: 'Pendiente',
    user,
  };
}

export async function registerInstitucion(body = {}) {
  const {
    rif_institucion,
    denominacion_oficial,
    nivel_de_competencia,
    funcionario_designado,
    decreto_de_adscripcion,
    password,
  } = body;

  if (!rif_institucion || !denominacion_oficial || !funcionario_designado || !decreto_de_adscripcion) {
    throw createHttpError(400, 'Todos los campos institucionales son obligatorios (RF-04).');
  }
  if (!NIVELES_INSTITUCION.includes(nivel_de_competencia)) {
    throw createHttpError(400, 'RD11: nivel_de_competencia debe ser nacional, estadal o municipal.');
  }
  if (!password || String(password).length < 6) {
    throw createHttpError(400, 'La contraseña inicial debe tener al menos 6 caracteres.');
  }

  const rif = rif_institucion.trim();
  if (await getAccountDb('institucion', rif)) {
    throw createHttpError(409, 'Ya existe una cuenta registrada para ese RIF institucional.');
  }

  const { rows } = await query(
    `INSERT INTO institucion (
      rif_institucion, denominacion_oficial, nivel_de_competencia,
      funcionario_designado, decreto_de_adscripcion
    ) VALUES ($1, $2, $3, $4, $5)
    RETURNING *`,
    [
      rif,
      denominacion_oficial.trim(),
      nivel_de_competencia,
      funcionario_designado.trim(),
      decreto_de_adscripcion.trim(),
    ]
  );

  const user = formatInstitucionUser(rows[0]);
  await registerAccountDb({
    rol: 'institucion',
    rolBd: ROLE_TO_PG_ROLE.institucion,
    identificador: rif,
    nombre: user.nombre,
    password,
    estado: 'Activa',
  });
  return { user };
}

export async function getProfile(user) {
  return fetchActorProfileFromDb(user.rol, user.identificador);
}

export async function updateProfile(user, patch = {}) {
  if (user.rol === 'institucion') {
    throw createHttpError(
      403,
      'W05: Una institución solo consulta su perfil y cambia contraseña; la edición la realiza el Administrador.'
    );
  }
  if (user.rol === 'administrador') {
    throw createHttpError(403, 'El perfil administrativo no es editable desde esta ruta.');
  }

  if (user.rol === 'visitante') {
    if (patch.grupo_sanguineo && !GRUPOS_SANGUINEOS.includes(patch.grupo_sanguineo)) {
      throw createHttpError(400, 'RD11: Grupo sanguíneo inválido.');
    }
    const { rows } = await query(
      `UPDATE visitante
       SET nombres_visitante       = COALESCE($1, nombres_visitante),
           apellidos_visitante     = COALESCE($2, apellidos_visitante),
           pais_de_origen          = COALESCE($3, pais_de_origen),
           idioma_nativo           = COALESCE($4, idioma_nativo),
           grupo_sanguineo         = COALESCE($5, grupo_sanguineo),
           accesibilidad_visitante = COALESCE($6, accesibilidad_visitante),
           telefono_visitante      = COALESCE($7, telefono_visitante)
       WHERE id_visitante = $8
       RETURNING *`,
      [
        patch.nombres_visitante?.trim() ?? null,
        patch.apellidos_visitante?.trim() ?? null,
        patch.pais_de_origen?.trim() ?? null,
        patch.idioma_nativo?.trim() ?? null,
        patch.grupo_sanguineo ?? null,
        patch.accesibilidad_visitante?.trim() ?? null,
        patch.telefono_visitante?.trim() ?? null,
        user.id_visitante,
      ]
    );
    if (!rows.length) throw createHttpError(404, 'Visitante no encontrado.');
    return formatVisitanteUser(rows[0], user.identificador);
  }

  if (user.rol === 'guia') {
    const updatedRow = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE guia
         SET acreditacion        = COALESCE($1, acreditacion),
             zona                = COALESCE($2, zona),
             anos_de_trayectoria = COALESCE($3, anos_de_trayectoria),
             tarifa_horaria      = COALESCE($4, tarifa_horaria)
         WHERE id_guia = $5
         RETURNING *`,
        [
          patch.acreditacion?.trim() ?? null,
          patch.zona?.trim() ?? null,
          patch.anos_de_trayectoria ?? null,
          patch.tarifa_horaria ?? null,
          user.id_guia,
        ]
      );
      if (!rows.length) throw createHttpError(404, 'Guía no encontrado.');

      if (Array.isArray(patch.especialidades)) {
        const esps = [...new Set(patch.especialidades.map((e) => String(e).trim()).filter(Boolean))];
        if (!esps.length) throw createHttpError(400, 'Debe mantener al menos una especialidad.');
        await client.query('DELETE FROM guia_especialidades WHERE id_guia = $1', [user.id_guia]);
        for (const esp of esps) {
          await client.query('INSERT INTO guia_especialidades (id_guia, especialidades) VALUES ($1, $2)', [
            user.id_guia,
            esp,
          ]);
        }
      }

      if (Array.isArray(patch.idiomas)) {
        const idis = [...new Set(patch.idiomas.map((i) => String(i).trim()).filter(Boolean))];
        if (!idis.length) throw createHttpError(400, 'Debe mantener al menos un idioma.');
        await client.query('DELETE FROM guia_idiomas WHERE id_guia = $1', [user.id_guia]);
        for (const idi of idis) {
          await client.query('INSERT INTO guia_idiomas (id_guia, idiomas) VALUES ($1, $2)', [
            user.id_guia,
            idi,
          ]);
        }
      }

      return rows[0];
    });
    const { especialidades, idiomas } = await fetchGuiaArrays(updatedRow.id_guia);
    return formatGuiaUser(updatedRow, especialidades, idiomas, user.identificador);
  }

  // comercio_aliado
  const { rows } = await query(
    `UPDATE comercio_aliado
     SET razon_social                  = COALESCE($1, razon_social),
         categoria_comercio_aliado     = COALESCE($2, categoria_comercio_aliado),
         aforo                         = COALESCE($3, aforo),
         nro_permiso_sanitario         = COALESCE($4, nro_permiso_sanitario),
         hora_apertura_comercio_aliado = COALESCE($5, hora_apertura_comercio_aliado),
         hora_cierre_comercio_aliado   = COALESCE($6, hora_cierre_comercio_aliado),
         cuenta_bancaria               = COALESCE($7, cuenta_bancaria)
     WHERE rif_comercio_aliado = $8
     RETURNING *`,
    [
      patch.razon_social?.trim() ?? null,
      patch.categoria_comercio_aliado?.trim() ?? null,
      patch.aforo ?? null,
      patch.nro_permiso_sanitario?.trim() ?? null,
      patch.hora_apertura_comercio_aliado ?? null,
      patch.hora_cierre_comercio_aliado ?? null,
      patch.cuenta_bancaria?.trim() ?? null,
      user.rif_comercio_aliado,
    ]
  );
  if (!rows.length) throw createHttpError(404, 'Comercio aliado no encontrado.');
  return formatComercioUser(rows[0]);
}

export async function changePassword(user, { actual, nueva } = {}) {
  if (!actual || !nueva || String(nueva).length < 6) {
    throw createHttpError(400, 'Debes indicar tu contraseña actual y una nueva de al menos 6 caracteres.');
  }
  await changeAccountPasswordDb(user.rol, user.identificador, actual, nueva);
  return { mensaje: 'Contraseña actualizada correctamente (RF-08).' };
}

export async function deactivateOwnAccount(user) {
  const updated = await updateAccountStatusDb(user.rol, user.identificador, 'Baja');
  return {
    mensaje: 'Cuenta dada de baja correctamente (RF-09). Ya no podrás iniciar sesión con este identificador.',
    cuenta: updated,
  };
}

export async function listAccounts(queryParams = {}) {
  const all = await listAccountsDb({
    rol: queryParams.rol,
    estado: queryParams.estado,
    q: queryParams.q,
  });

  const { page, limit, offset } = parsePagination(queryParams);
  const sortField = ['rol', 'identificador', 'nombre', 'estado', 'createdAt'].includes(queryParams.sort)
    ? queryParams.sort
    : 'rol';
  const dirFactor = String(queryParams.dir ?? 'ASC').toUpperCase() === 'DESC' ? -1 : 1;

  all.sort((a, b) => String(a[sortField] ?? '').localeCompare(String(b[sortField] ?? '')) * dirFactor);

  return {
    data: all.slice(offset, offset + limit),
    pagination: {
      page,
      limit,
      total: all.length,
      totalPages: Math.max(1, Math.ceil(all.length / limit)),
    },
  };
}

export async function changeAccountStatus(rol, identificador, estado) {
  return updateAccountStatusDb(rol, identificador, estado);
}

export async function removeAccount(rol, identificador) {
  if (rol === 'administrador' && identificador === 'ADMIN-RV-01') {
    throw createHttpError(409, 'No se puede eliminar la cuenta administrativa principal.');
  }
  return deleteAccountDb(rol, identificador);
}

export async function listGuias() {
  const { rows } = await query(
    `SELECT id_guia, nro_rtn, licencia, acreditacion, zona, tarifa_horaria
     FROM guia
     ORDER BY id_guia ASC`
  );
  return rows;
}

const VALID_PG_ROLES = [
  'rol_invitado',
  'rol_visitante',
  'rol_guia',
  'rol_comercio',
  'rol_institucion',
  'rol_administrador',
];

const SECURITY_VIEWS = [
  {
    nombre: 'v_andres_alertas_activas_publico',
    descripcion: 'Incidencias verificadas activas/vencidas sin reportante ni preliminares',
  },
  {
    nombre: 'v_andres_evaluaciones_publico',
    descripcion: 'Reseñas verificadas con autor anónimo (inicial y país)',
  },
  {
    nombre: 'v_andres_visitantes_publico',
    descripcion: 'Directorio de visitantes con documento enmascarado y sin datos médicos ni teléfono',
  },
  {
    nombre: 'v_andres_credenciales_validador',
    descripcion: 'Credenciales para validación en taquilla o por guía sin monto abonado',
  },
  {
    nombre: 'v_andres_audit_trail_admin',
    descripcion: 'Bitácora administrativa de acciones y cuentas (sin contraseñas)',
  },
];

export async function listAuditTrail(queryParams = {}) {
  const conditions = [];
  const params = [];

  if (queryParams.operacion) {
    params.push(String(queryParams.operacion).trim().toUpperCase());
    conditions.push(`operacion = $${params.length}`);
  }
  if (queryParams.tabla) {
    params.push(`%${String(queryParams.tabla).trim()}%`);
    conditions.push(`esquema_tabla ILIKE $${params.length}`);
  }
  if (queryParams.q) {
    params.push(`%${String(queryParams.q).trim()}%`);
    const idx = params.length;
    conditions.push(
      `(COALESCE(usuario_app, '') ILIKE $${idx} OR clave_registro ILIKE $${idx} OR resumen_cambio ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { page, limit, offset } = parsePagination(queryParams);

  const countRes = await query(
    `SELECT COUNT(*)::INTEGER AS total FROM v_andres_audit_trail_admin ${whereClause}`,
    params
  );
  const total = countRes.rows[0]?.total ?? 0;

  const listParams = [...params, limit, offset];
  const { rows } = await query(
    `SELECT *
     FROM v_andres_audit_trail_admin
     ${whereClause}
     ORDER BY fecha_hora DESC, id_evento DESC
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams
  );

  return {
    data: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function sincronizarVigenciasCursor() {
  const { rows } = await query('CALL sp_andres_sincronizar_vigencias_cursor($1::INTEGER, $2::INTEGER)', [
    0,
    0,
  ]);
  const res = rows[0] ?? { p_incidencias_vencidas: 0, p_credenciales_vencidas: 0 };
  return {
    incidencias_vencidas: res.p_incidencias_vencidas ?? 0,
    credenciales_vencidas: res.p_credenciales_vencidas ?? 0,
    mensaje: `Cursor ejecutado en PostgreSQL: ${res.p_incidencias_vencidas ?? 0} incidencia(s) y ${res.p_credenciales_vencidas ?? 0} credencial(es) actualizadas.`,
  };
}

export async function getSecurityViewsOverview(user) {
  const pgRole = VALID_PG_ROLES.includes(user?.pg_role) ? user.pg_role : 'rol_invitado';

  return withTransaction(async (client) => {
    await client.query(`SET LOCAL ROLE ${pgRole}`);
    const views = [];

    for (const viewDef of SECURITY_VIEWS) {
      await client.query('SAVEPOINT sp_check_view');
      try {
        const { rows } = await client.query(
          `SELECT COUNT(*)::INTEGER AS total FROM ${viewDef.nombre}`
        );
        await client.query('RELEASE SAVEPOINT sp_check_view');
        views.push({
          ...viewDef,
          autorizada: true,
          registros: rows[0]?.total ?? 0,
        });
      } catch {
        await client.query('ROLLBACK TO SAVEPOINT sp_check_view');
        await client.query('RELEASE SAVEPOINT sp_check_view');
        views.push({
          ...viewDef,
          autorizada: false,
          registros: null,
        });
      }
    }

    const { rows: roleInfo } = await client.query(
      'SELECT SESSION_USER AS session_user, CURRENT_USER AS current_role'
    );
    return {
      sessionUser: roleInfo[0]?.session_user ?? null,
      activePgRole: roleInfo[0]?.current_role ?? pgRole,
      views,
    };
  });
}
