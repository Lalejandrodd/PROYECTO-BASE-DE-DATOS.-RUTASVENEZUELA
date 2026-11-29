export function notFound(req, res) {
  res.status(404).json({
    ok: false,
    error: { code: 'RUTA_NO_ENCONTRADA', message: `Ruta no encontrada: ${req.method} ${req.originalUrl}` },
  });
}