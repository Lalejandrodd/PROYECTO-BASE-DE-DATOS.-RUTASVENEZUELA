// Rutas de Autenticación, Perfiles y Cuentas (/api/auth) | Autor: Andrés E. Gil B. (Equipo 9)
import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.post('/login', authController.login);
router.post('/register', authController.register);
router.post('/instituciones', authenticate, authorize('administrador'), authController.registerInstitucion);

router.get('/me', authenticate, authController.getProfile);
router.patch('/me', authenticate, authController.updateProfile);
router.patch('/password', authenticate, authController.changePassword);
router.delete(
  '/me',
  authenticate,
  authorize('visitante', 'guia', 'comercio_aliado'),
  authController.deactivateOwnAccount
);

router.get('/cuentas', authenticate, authorize('administrador'), authController.listAccounts);
router.patch(
  '/cuentas/:rol/:identificador/estado',
  authenticate,
  authorize('administrador'),
  authController.updateAccountStatus
);
router.delete(
  '/cuentas/:rol/:identificador',
  authenticate,
  authorize('administrador'),
  authController.deleteAccount
);

router.get('/auditoria', authenticate, authorize('administrador'), authController.listAuditTrail);
router.post(
  '/auditoria/sincronizar',
  authenticate,
  authorize('administrador', 'institucion'),
  authController.sincronizarVigenciasCursor
);
router.get('/vistas-seguridad', authenticate, authController.getSecurityViewsOverview);

router.get('/guias', authController.listGuias);

export default router;
