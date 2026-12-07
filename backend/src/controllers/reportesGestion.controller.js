// Reportes de la institución (RI-01 a RI-09) y del administrador (RA-01 a RA-03) | Autor: Lilian
import { ok } from '../utils/http.js';
import { catalogoParaRol, generarReporte, generarReportePdf } from '../services/reportesLilian.service.js';

// GET /api/reportes-gestion  -> los reportes que puede ver el rol de la sesión
export async function listarCatalogo(req, res) {
  ok(res, catalogoParaRol(req.user.rol));
}

// GET /api/reportes-gestion/:codigo?filtros...  -> datos del reporte en JSON
export async function obtenerReporte(req, res) {
  ok(res, await generarReporte(req.params.codigo, req.query, req.user));
}

// GET /api/reportes-gestion/:codigo/pdf?filtros...  -> el mismo reporte en PDF (jsreport)
export async function exportarPdf(req, res) {
  const { buffer, contentType, filename } = await generarReportePdf(req.params.codigo, req.query, req.user);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}