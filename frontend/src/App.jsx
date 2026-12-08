import React from 'react';
import { Layout } from './components/Layout';
import { LoadingScreen } from './components/LoadingScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { AccountPage } from './pages/AccountPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AuthPage } from './pages/AuthPage';
import { InvitationsPage } from './pages/InvitationsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { TripDetailPage } from './pages/TripDetailPage';
import { TripsPage } from './pages/TripsPage';

const TRIP_ROUTE = /^\/trips\/(\d+)\/?$/;

function matchTripId(pathname) {
  const match = pathname.match(TRIP_ROUTE);
  return match ? Number(match[1]) : null;
}

function isKnownRoute(pathname) {
  return (
    pathname === '/' ||
    pathname === '/trips' ||
    pathname === '/trips/' ||
    pathname === '/notifications' ||
    pathname === '/invitations/accept' ||
    pathname === '/admin/users' ||
    pathname === '/account' ||
    matchTripId(pathname) !== null
  );
}

function Redirect({ to, replace = true }) {
  const { navigate } = useRouter();
  React.useEffect(() => {
    navigate(to, { replace });
  }, [to, replace, navigate]);
  return null;
}

function AppRoutes() {
  const { pathname, search, searchParams } = useRouter();
  const { isAuthenticated, isAdmin, metadataLoading } = useAuth();

  // ---- Public: sign in / register ----
  if (pathname === '/auth' || pathname === '/auth/') {
    if (isAuthenticated) {
      return <Redirect to={searchParams.get('redirect') || '/'} />;
    }
    return <AuthPage />;
  }

  // ---- Unauthenticated: known app routes bounce to sign-in with a return path ----
  if (!isAuthenticated) {
    if (isKnownRoute(pathname)) {
      return <Redirect to={`/auth?redirect=${encodeURIComponent(pathname + search)}`} />;
    }
    return <NotFoundPage />;
  }

  const tripId = matchTripId(pathname);
  let page;

  if (pathname === '/' || pathname === '/trips' || pathname === '/trips/') {
    page = <TripsPage />;
  } else if (tripId !== null) {
    page = <TripDetailPage tripId={tripId} />;
  } else if (pathname === '/notifications') {
    page = <NotificationsPage />;
  } else if (pathname === '/invitations/accept') {
    page = <InvitationsPage />;
  } else if (pathname === '/account') {
    page = <AccountPage />;
  } else if (pathname === '/admin/users') {
    if (metadataLoading) {
      return <LoadingScreen message="Checking your permissions..." />;
    }
    if (!isAdmin) {
      return <Redirect to="/" />;
    }
    page = <AdminUsersPage />;
  } else {
    page = <NotFoundPage />;
  }

  return <Layout>{page}</Layout>;
}

export function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </RouterProvider>
  );
}
