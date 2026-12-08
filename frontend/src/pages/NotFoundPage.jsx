import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

export function NotFoundPage() {
  const { navigate } = useRouter();
  const { isAuthenticated } = useAuth();

  return (
    <div className="empty-state card notfound">
      <span className="notfound-code">404</span>
      <h3>Page not found</h3>
      <p className="muted">
        We couldn&apos;t find that page. The link may be out of date, or the trip may have been
        removed.
      </p>
      <div className="inline-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate(isAuthenticated ? '/' : '/auth')}
        >
          {isAuthenticated ? 'Back to My Trips' : 'Go to Sign In'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => window.history.back()}>
          Go back
        </button>
      </div>
    </div>
  );
}
