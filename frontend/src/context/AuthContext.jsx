import { createContext, useContext, useEffect, useState } from 'react';
import { signIn } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() =>
    localStorage.getItem('jonayota_token') ? localStorage.getItem('jonayota_user') : null
  );

  const login = async (name, password) => {
    const r = await signIn(password);
    localStorage.setItem('jonayota_token', r.data.token);
    localStorage.setItem('jonayota_user', name);
    setUser(name);
  };

  const logout = () => {
    localStorage.removeItem('jonayota_token');
    localStorage.removeItem('jonayota_user');
    setUser(null);
  };

  useEffect(() => {
    window.addEventListener('jonayota:signed-out', logout);
    return () => window.removeEventListener('jonayota:signed-out', logout);
  }, []);

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
