// Rutas protegidas por sesión y rol | Autor: Andrés Gil (Equipo 9)

import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { StatusFeedback } from '../feedback/StatusFeedback';

export { StatusFeedback };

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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem' }}>
          <Link to="/panel" className="btn btn--forest btn--sm">
            <span className="icon">dashboard</span> Ir a Mi Panel
          </Link>
          <Link to="/iniciar-sesion" className="btn btn--outline btn--sm">
            <span className="icon">switch_account</span> Cambiar de cuenta o rol
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
