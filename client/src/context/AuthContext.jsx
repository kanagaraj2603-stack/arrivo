import { createContext, useContext, useEffect, useState } from 'react';
import { api, clearAuth, disconnectSocket, getStoredUser, getToken, storeAuth } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (getToken() ? getStoredUser() : null));
  const [theme, setTheme] = useState(() => localStorage.getItem('arrivo_theme') || 'dark');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('arrivo_theme', theme);
  }, [theme]);

  const login = async (email, password) => {
    const data = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    const token = data.token || data.accessToken;
    const loggedInUser = data.user || data;
    if (!token) throw new Error('Login response did not include a token.');
    storeAuth(token, loggedInUser);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const logout = () => {
    clearAuth();
    disconnectSocket();
    setUser(null);
  };

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <AuthContext.Provider value={{ user, login, logout, theme, toggleTheme }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
export const homeForRole = (role) =>
  role === 'admin' ? '/admin' : role === 'driver' ? '/driver' : '/student';
