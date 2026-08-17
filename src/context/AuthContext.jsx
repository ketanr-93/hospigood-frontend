import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, loadTokens, setTokens, setUnauthorizedHandler } from '../utils/api';
import { decodeJwt } from '../utils/jwt';

const AuthContext = createContext(null);

function userFromToken(accessToken) {
  if (!accessToken) return null;
  const payload = decodeJwt(accessToken);
  if (!payload) return null;
  return { userId: payload.sub, clinicId: payload.clinicId, role: payload.role, userCode: payload.userCode };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const { accessToken } = loadTokens();
    setUser(userFromToken(accessToken));
    setReady(true);
    setUnauthorizedHandler(() => {
      setTokens(null);
      setUser(null);
    });
  }, []);

  const login = useCallback(async ({ clinicCode, userCodeOrEmail, password }) => {
    const data = await api.post('/auth/login', { clinicCode, userCodeOrEmail, password }, { skipAuth: true });
    setTokens(data);
    setUser(userFromToken(data.accessToken));
    return data;
  }, []);

  const logout = useCallback(async () => {
    setTokens(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
