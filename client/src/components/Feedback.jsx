// Small presentational components used on every page.
import { Link } from 'react-router-dom';

export function LoadingSpinnerInline({ label }) {
  return (
    <span className="d-inline-flex align-items-center gap-2">
      <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
      {label}
    </span>
  );
}

export function ErrorMessage({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="notice notice-error" role="alert">
      <i className="bi bi-exclamation-triangle-fill" />
      <div className="flex-grow-1">{message}</div>
      {onRetry && <button type="button" className="btn btn-sm btn-light-outline" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Notice({ type = 'info', icon = 'bi-info-circle-fill', children }) {
  return (
    <div className={`notice notice-${type}`}>
      <i className={`bi ${icon}`} />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ icon = 'bi-basket', title, text, actionLabel, actionTo, onAction }) {
  return (
    <div className="empty-state">
      <div className="icon"><i className={`bi ${icon}`} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {actionLabel && actionTo && <Link to={actionTo} className="btn btn-primary">{actionLabel}</Link>}
      {actionLabel && onAction && <button type="button" className="btn btn-primary" onClick={onAction}>{actionLabel}</button>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, text, children }) {
  return (
    <header className="page-header">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end gap-3">
        <div>
          {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
          <h1>{title}</h1>
          {text && <p>{text}</p>}
        </div>
        {children && <div className="d-flex flex-wrap gap-2">{children}</div>}
      </div>
    </header>
  );
}

export function ConfirmDialog({ open, title, text, confirmLabel = 'Delete', onConfirm, onCancel, busy }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop-custom" role="dialog" aria-modal="true" onClick={onCancel}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h5 className="mb-2">{title}</h5>
        <p className="text-muted mb-4">{text}</p>
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-light-outline" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? <LoadingSpinnerInline label="Deleting…" /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
