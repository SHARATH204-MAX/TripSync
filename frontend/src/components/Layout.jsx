import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

export function Layout({ children }) {
  const { userEmail, isAdmin, unreadCount, logout } = useAuth();
  const { pathname, navigate } = useRouter();

  const handleNav = (e, to) => {
    e.preventDefault();
    navigate(to);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a href="/" className="brand" onClick={(e) => handleNav(e, '/')}>
            <span className="brand-mark">TS</span>
            <span className="brand-text">TripSync</span>
          </a>

          <nav className="nav-links" aria-label="Main navigation">
            <a
              href="/"
              className={`nav-link ${pathname === '/' || pathname.startsWith('/trips') ? 'active' : ''}`}
              onClick={(e) => handleNav(e, '/')}
            >
              My Trips
            </a>
            <a
              href="/notifications"
              className={`nav-link ${pathname === '/notifications' ? 'active' : ''}`}
              onClick={(e) => handleNav(e, '/notifications')}
            >
              Notifications
              {unreadCount > 0 && <span className="badge-pill">{unreadCount}</span>}
            </a>
            <a
              href="/invitations/accept"
              className={`nav-link ${pathname === '/invitations/accept' ? 'active' : ''}`}
              onClick={(e) => handleNav(e, '/invitations/accept')}
            >
              Invitations
            </a>
            {isAdmin && (
              <a
                href="/admin/users"
                className={`nav-link ${pathname === '/admin/users' ? 'active' : ''}`}
                onClick={(e) => handleNav(e, '/admin/users')}
              >
                Admin Users
              </a>
            )}
            <a
              href="/account"
              className={`nav-link ${pathname === '/account' ? 'active' : ''}`}
              onClick={(e) => handleNav(e, '/account')}
            >
              Account
            </a>
          </nav>

          <div className="topbar-user">
            <span className="user-chip" title={userEmail}>
              {userEmail || 'Signed in'}
              {isAdmin && <span className="role-tag">ADMIN</span>}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                logout();
                navigate('/auth');
              }}
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">{children}</main>
    </div>
  );
}
