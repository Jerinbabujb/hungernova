import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, loadSettings, setToken } from './api';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const me = await api('/me');
      setUser(me.user);
      setNotifications(me.notifications || []);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const { token } = await loadSettings();
      if (token) await refresh();
      setReady(true);
    })();
  }, [refresh]);

  const login = async (email, password) => {
    const r = await api('/auth/login', { method: 'POST', body: { email, password } });
    await setToken(r.token);
    setUser(r.user);
    refresh();
  };
  const register = async (form) => {
    const r = await api('/auth/register', { method: 'POST', body: form });
    await setToken(r.token);
    setUser(r.user);
  };
  const logout = async () => {
    await setToken(null);
    setUser(null);
    setNotifications([]);
  };
  const has = (...roles) => !!user && (user.roles.includes('admin') || roles.some((r) => user.roles.includes(r)));

  return <Ctx.Provider value={{ user, ready, login, register, logout, refresh, notifications, has }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
