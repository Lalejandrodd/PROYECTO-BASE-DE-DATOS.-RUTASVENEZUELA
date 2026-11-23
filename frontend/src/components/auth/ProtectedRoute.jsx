// Rutas protegidas y estados de carga, error y vacío | Autor: Andrés Gil (Equipo 9)

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function ProtectedRoute({ children, allowedRoles }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/iniciar-sesion" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.rol)) {
    return (
      <div className="wrap main--offset">
        <StatusFeedback
          type="error"
          title="Acceso restringido por rol"
          message={`Tu sesión actual es de «${user.rolLabel}» (${user.pg_role}). Esta vista requiere uno de los siguientes roles: ${allowedRoles.join(', ')}.`}
        />
      </div>
    );
  }

  return children;
}

export function StatusFeedback({ type = 'empty', title, message, onRetry }) {
  const icons = {
    loading: 'hourglass_top',
    error: 'error',
    empty: 'inbox',
    success: 'check_circle',
  };

  return (
    <div className={`status-box status-box--${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span className="icon status-box__icon">{icons[type] ?? 'info'}</span>
      <div className="status-box__body">
        {title && <h3 className="status-box__title">{title}</h3>}
        {message && <p className="status-box__msg">{message}</p>}
      </div>
      {onRetry && (
        <button type="button" className="btn btn--outline btn--sm" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}
