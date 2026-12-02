// Controlador de Reportes Estratégicos (RG-01..05 y RC-01..05) | Autor: Andrés E. Gil B. (Equipo 9)
import * as reportesService from '../services/reportesAndres.service.js';
import { asyncHandler } from '../utils/httpError.js';

export const listCatalogo = asyncHandler(async (req, res) => {
  const data = reportesService.getCatalogoForRole(req.user.rol);
  res.json({ data });
});

export const getReporte = asyncHandler(async (req, res) => {
  const result = await reportesService.generarReporteData(
    req.params.codigo,
    req.query,
    req.user
  );
  res.json(result);
});

export const exportPdf = asyncHandler(async (req, res) => {
  const overrideData = req.method === 'POST' ? req.body?.data ?? req.body : null;
  const { buffer, contentType, filename } = await reportesService.generarReportePdf(
    req.params.codigo,
    req.query,
    req.user,
    overrideData
  );
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
});
