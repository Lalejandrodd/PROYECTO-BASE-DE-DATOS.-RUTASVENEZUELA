// Hook para pedir datos a la API con estados de carga, error y recarga | Autor: Lilian
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';

// const { data, cargando, error, recargar } = useApi('/vias?estado=abierta');
// Si path es null no pide nada (útil cuando falta elegir algo antes).
// Para datos que exigen sesión: useApi('/reportes-gestion', { token })
export function useApi(path, { token } = {}) {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(Boolean(path));
  const [error, setError] = useState(null);

  const recargar = useCallback(async () => {
    if (!path) return;
    setCargando(true);
    setError(null);
    try {
      setData(await api(path, { token }));
    } catch (e) {
      setError(e);
    } finally {
      setCargando(false);
    }
  }, [path, token]);

  useEffect(() => { recargar(); }, [recargar]);

  return { data, cargando, error, recargar };
}