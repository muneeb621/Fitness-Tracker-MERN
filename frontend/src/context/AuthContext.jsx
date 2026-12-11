import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

const TOKEN_KEY = 'fittrack_token';
const USER_KEY = 'fittrack_user';

const getStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

const readStoredUser = () => {
  try {
    const token = getStoredToken();
    if (!token) return null;
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const clearAuthStorage = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore storage errors */
    }
    setUser(null);
  }, []);

  const persist = useCallback((nextUser, token) => {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      }
      if (nextUser) {
        localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      } else {
        localStorage.removeItem(USER_KEY);
      }
    } catch {
      /* ignore storage errors */
    }
    setUser(nextUser ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    const token = getStoredToken();

    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then(({ data }) => {
        if (!active) return;
        if (data?.user) {
          persist(data.user, token);
        } else {
          clearAuthStorage();
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error?.response?.status === 401 || error?.response?.status === 403) {
          clearAuthStorage();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [persist, clearAuthStorage]);

  useEffect(() => {
    const theme = user?.preferences?.theme === 'light' ? 'light' : 'dark';
    document.documentElement.classList.toggle('light', theme === 'light');
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
  }, [user?.preferences?.theme]);

  const login = useCallback(
    async (identifier, password) => {
      const { data } = await api.post('/auth/login', { identifier, password });
      if (!data?.user || !data?.token) {
        throw new Error('Invalid login response from server');
      }
      persist(data.user, data.token);
      return data.user;
    },
    [persist]
  );

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    if (!data?.requiresVerification) {
      throw new Error('Invalid registration response from server');
    }
    return data;
  }, []);

  const verifyOtp = useCallback(
    async (email, otp) => {
      const { data } = await api.post('/auth/verify-otp', { email, otp });
      if (!data?.user || !data?.token) {
        throw new Error('Invalid verification response from server');
      }
      persist(data.user, data.token);
      return data.user;
    },
    [persist]
  );

  const resendOtp = useCallback(async (email) => {
    const { data } = await api.post('/auth/resend-otp', { email });
    return data;
  }, []);

  const logout = useCallback(() => {
    clearAuthStorage();
  }, [clearAuthStorage]);

  const updateUser = useCallback(
    (nextUser) => {
      persist(nextUser);
    },
    [persist]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      verifyOtp,
      resendOtp,
      logout,
      updateUser,
      setUser: updateUser,
    }),
    [user, loading, login, register, verifyOtp, resendOtp, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};