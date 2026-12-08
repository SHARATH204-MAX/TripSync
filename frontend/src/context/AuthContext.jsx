import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  decodeJwtPayload,
  getStoredToken,
  setOnUnauthorized,
  setStoredToken,
} from '../api/client';
import { adminUsersApi, authApi, notificationsApi } from '../api/endpoints';

const AuthContext = createContext(null);

function isTokenExpired(payload) {
  if (!payload || !payload.exp) return false;
  return Date.now() >= payload.exp * 1000;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const existing = getStoredToken();
    const payload = decodeJwtPayload(existing);
    if (!existing || isTokenExpired(payload)) {
      setStoredToken(null);
      return null;
    }
    return existing;
  });

  const [isAdmin, setIsAdmin] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  // True until the background permission/notification lookup settles, so the
  // admin route can wait instead of bouncing an admin to the home page.
  const [metadataLoading, setMetadataLoading] = useState(() => Boolean(token));

  const payload = decodeJwtPayload(token);
  const userEmail = payload?.sub || '';

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setIsAdmin(false);
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    // client.js invokes the handler directly on a 401, so register logout itself.
    setOnUnauthorized(logout);
    return () => setOnUnauthorized(null);
  }, [logout]);

  const refreshMetadata = useCallback(async () => {
    if (!token) {
      setIsAdmin(false);
      setUnreadCount(0);
      setMetadataLoading(false);
      return;
    }
    setMetadataLoading(true);
    try {
      try {
        const notifs = await notificationsApi.list();
        if (Array.isArray(notifs)) {
          setUnreadCount(notifs.filter((n) => !n.read).length);
        }
      } catch {
        // Ignore notification fetch failure during background refresh
      }

      try {
        await adminUsersApi.list();
        setIsAdmin(true);
      } catch {
        setIsAdmin(false);
      }
    } finally {
      setMetadataLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refreshMetadata();
  }, [refreshMetadata]);

  const login = useCallback(async (email, password) => {
    const response = await authApi.login({ email, password });
    setStoredToken(response.accessToken);
    setToken(response.accessToken);
    return response;
  }, []);

  const register = useCallback(async (fullName, email, password) => {
    return authApi.register({ fullName, email, password });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        isAuthenticated: Boolean(token),
        userEmail,
        isAdmin,
        unreadCount,
        setUnreadCount,
        metadataLoading,
        refreshMetadata,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
