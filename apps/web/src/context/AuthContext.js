'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import api, { setTokens, loadTokensFromStorage } from '@/lib/api';
import { decodeJwt, getTokenExpiry } from '@/lib/jwt';

const AuthContext = createContext();

const safeDecode = (token) => {
  try {
    return decodeJwt(token);
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null); // null = not logged in
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const refreshTimerRef = useRef(null);

  // Logout is stable and clears timer via ref
  const logout = useCallback(() => {
    setTokens({ access: null, refresh: null });
    setUser(null);
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  // Schedule auto-refresh ~60s before access token expiry
  const scheduleRefresh = useCallback((access) => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    const expMs = getTokenExpiry(access);
    if (!expMs) return;

    const now = Date.now();
    const delay = Math.max(0, expMs - now - 60_000); // 60s early

    const t = setTimeout(async () => {
      try {
        const storedRefresh = localStorage.getItem('refresh');
        const res = await api.post('/auth/jwt/token/refresh/', { refresh: storedRefresh });
        const newAccess = res.data.access;

        setTokens({ access: newAccess, refresh: storedRefresh });

        const payload = safeDecode(newAccess);
        setUser(payload || null);
        scheduleRefresh(newAccess);
      } catch {
        // refresh failed -> force logout
        logout();
      }
    }, delay);

    refreshTimerRef.current = t;
  }, [logout]);


  // Initialize from storage on load
  useEffect(() => {
    const { access, refresh } = loadTokensFromStorage();

    if (access && refresh) {
      // Decode any user claims present in JWT (e.g. email if added to token)
      const payload = safeDecode(access);
      if (payload) {
        setUser(payload);
        scheduleRefresh(access);
      } else {
        // corrupted token
        setTokens({ access: null, refresh: null });
        setUser(null);
      }
    } else {
      setUser(null);
    }

    setLoading(false);

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [scheduleRefresh]);

  const login = useCallback(({ access, refresh }) => {
    setTokens({ access, refresh });
    const payload = safeDecode(access);
    setUser(payload || null);
    scheduleRefresh(access);
  }, [scheduleRefresh]);


  // fetch once after tokens are loaded / user is set
  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      try {
        if (!user) {
          setProfile(null);
          return;
        }
        const res = await api.get('/users/me/');
        if (!cancelled) setProfile(res.data);
      } catch {
        setProfile(null);
      }
    };

    loadProfile();
    return () => { cancelled = true; };
  }, [user]);


  const value = useMemo(() => ({
    user,
    loading,
    profile,
    login,
    logout
  }), [user, loading, profile, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
