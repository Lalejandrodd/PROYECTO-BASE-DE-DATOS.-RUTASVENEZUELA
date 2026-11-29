// Hook para pedir datos a la API con estados de carga, error y recarga | Autor: Lilian
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';

// const { data, cargando, error, recargar } = useApi('/vias?estado=abierta');
// Si path es null no pide nada (útil cuando falta elegir algo antes).
export function useApi(path) {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(Boolean(path));
  const [error, setError] = useState(null);

  const recargar = useCallback(async () => {
    if (!path) return;
    setCargando(true);
    setError(null);
    try {
      setData(await api(path));
    } catch (e) {
      setError(e);
    } finally {
      setCargando(false);
    }
  }, [path]);

  useEffect(() => { recargar(); }, [recargar]);

  return { data, cargando, error, recargar };
}