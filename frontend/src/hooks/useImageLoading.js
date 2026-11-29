import { useEffect, useState } from 'react';

/**
 * Devuelve true mientras las imágenes asignadas están cargando (con límite de seguridad de 2.5 s).
 */
export function useImageLoading(urls = []) {
  const [cargando, setCargando] = useState(false);
  const key = urls.filter(Boolean).join('|');

  useEffect(() => {
    const validas = urls.filter(Boolean);
    if (validas.length === 0) {
      setCargando(false);
      return undefined;
    }

    let cancelado = false;
    let pendientes = validas.length;
    setCargando(true);

    const terminarUno = () => {
      pendientes -= 1;
      if (!cancelado && pendientes <= 0) setCargando(false);
    };

    const timer = setTimeout(() => {
      if (!cancelado) setCargando(false);
    }, 2500);

    validas.forEach((src) => {
      const img = new Image();
      img.onload = terminarUno;
      img.onerror = terminarUno;
      img.src = src;
    });

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [key]);

  return cargando;
}
