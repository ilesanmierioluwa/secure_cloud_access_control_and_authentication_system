import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { setAuthToken, onAuthChange } from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.post('/auth/refresh');
      setAuthToken(data.accessToken);
      setUser(data.user);
      return data;
    } catch {
      setAuthToken(null);
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));

    const unsubscribe = onAuthChange(() => {
      setUser(null);
    });

    return unsubscribe;
  }, [refresh]);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    if (data.mfaRequired) return data;
    setAuthToken(data.accessToken);
    setUser(data.user);
    return data;
  };

  const register = async (userData) => {
    return api.post('/auth/register', userData);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}