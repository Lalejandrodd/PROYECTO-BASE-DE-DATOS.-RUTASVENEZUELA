import { env } from '../config/env.js';

// Envía los datos a jsreport y devuelve el documento generado (PDF, XLSX, etc.).
export async function renderReport(templateName, data) {
  const res = await fetch(`${env.jsreportUrl}/api/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ template: { name: templateName }, data }),
  });

  if (!res.ok) {
    throw new Error(`jsreport respondió ${res.status}: ${await res.text()}`);
  }

  return {
    buffer: Buffer.from(await res.arrayBuffer()),
    contentType: res.headers.get('content-type'),
  };
}
