import React from 'react';

export function Alert({ error, success, onDismiss }) {
  if (!error && !success) return null;

  if (success) {
    return (
      <div className="alert alert-success" role="status">
        <div className="alert-body">
          <strong>Success:</strong> {success}
        </div>
        {onDismiss && (
          <button type="button" className="alert-close" onClick={onDismiss} aria-label="Dismiss">
            ×
          </button>
        )}
      </div>
    );
  }

  const message = typeof error === 'string' ? error : error?.message || 'Something went wrong';
  const fieldErrors = error?.fieldErrors ? Object.entries(error.fieldErrors) : [];

  return (
    <div className="alert alert-error" role="alert">
      <div className="alert-body">
        <strong>Error:</strong> {message}
        {fieldErrors.length > 0 && (
          <ul className="alert-fields">
            {fieldErrors.map(([field, msg]) => (
              <li key={field}>
                <code>{field}</code>: {msg}
              </li>
            ))}
          </ul>
        )}
      </div>
      {onDismiss && (
        <button type="button" className="alert-close" onClick={onDismiss} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
}
