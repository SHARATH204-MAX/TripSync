import React from 'react';

export function LoadingScreen({ message = 'Loading...' }) {
  return (
    <div className="app-loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p className="muted">{message}</p>
    </div>
  );
}
