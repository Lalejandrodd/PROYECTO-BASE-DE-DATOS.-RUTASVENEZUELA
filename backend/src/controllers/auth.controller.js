// Controlador de Autenticación, Perfiles y Cuentas | Autor: Andrés E. Gil B. (Equipo 9)
import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/httpError.js';

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  res.json(result);
});

export const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json(result);
});

export const registerInstitucion = asyncHandler(async (req, res) => {
  const result = await authService.registerInstitucion(req.body);
  res.status(201).json(result);
});

export const getProfile = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.user);
  res.json({ user });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user, req.body);
  res.json({ user });
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(req.user, req.body);
  res.json(result);
});

export const deactivateOwnAccount = asyncHandler(async (req, res) => {
  const result = await authService.deactivateOwnAccount(req.user);
  res.json(result);
});

export const listAccounts = asyncHandler(async (req, res) => {
  const result = await authService.listAccounts(req.query);
  res.json(result);
});

export const updateAccountStatus = asyncHandler(async (req, res) => {
  const { rol, identificador } = req.params;
  const cuenta = await authService.changeAccountStatus(rol, identificador, req.body?.estado);
  res.json({ cuenta });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  const { rol, identificador } = req.params;
  const result = await authService.removeAccount(rol, identificador);
  res.json(result);
});

export const listGuias = asyncHandler(async (_req, res) => {
  const data = await authService.listGuias();
  res.json({ data });
});

export const listAuditTrail = asyncHandler(async (req, res) => {
  const result = await authService.listAuditTrail(req.query);
  res.json(result);
});

export const sincronizarVigenciasCursor = asyncHandler(async (_req, res) => {
  const result = await authService.sincronizarVigenciasCursor();
  res.json(result);
});

export const getSecurityViewsOverview = asyncHandler(async (req, res) => {
  const result = await authService.getSecurityViewsOverview(req.user);
  res.json(result);
});
