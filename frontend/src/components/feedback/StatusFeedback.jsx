// Componentes reutilizables de estados de carga, error, éxito y vacío | Autor: Andrés Gil (Equipo 9)
import './StatusFeedback.css';

export function StatusFeedback({
  type = 'empty',
  title,
  message,
  actionLabel,
  onAction,
  onRetry,
}) {
  const icons = {
    loading: 'hourglass_top',
    error: 'error',
    empty: 'inbox',
    success: 'check_circle',
  };

  return (
    <div
      className={`rv-status rv-status--${type}`}
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'loading' ? 'polite' : undefined}
    >
      <span className={`icon rv-status__icon${type === 'loading' ? ' is-spinning' : ''}`}>
        {icons[type] ?? 'info'}
      </span>

      <div className="rv-status__body">
        {title && <h3 className="rv-status__title">{title}</h3>}
        {message && <p className="rv-status__msg">{message}</p>}
      </div>

      <div className="rv-status__actions">
        {onRetry && (
          <button type="button" className="btn btn--outline btn--sm" onClick={onRetry}>
            <span className="icon">refresh</span> Reintentar
          </button>
        )}
        {actionLabel && onAction && (
          <button type="button" className="btn btn--forest btn--sm" onClick={onAction}>
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function LoadingState({
  title = 'Cargando información...',
  message = 'Consultando los datos de RutasVenezuela.',
}) {
  return <StatusFeedback type="loading" title={title} message={message} />;
}

export function ErrorState({
  title = 'Ocurrió un error al cargar los datos',
  message = 'Verifica tu conexión o intenta nuevamente.',
  onRetry,
}) {
  return <StatusFeedback type="error" title={title} message={message} onRetry={onRetry} />;
}

export function EmptyState({
  title = 'Sin resultados',
  message = 'No se encontraron registros con los filtros seleccionados.',
  actionLabel,
  onAction,
}) {
  return (
    <StatusFeedback
      type="empty"
      title={title}
      message={message}
      actionLabel={actionLabel}
      onAction={onAction}
    />
  );
}
