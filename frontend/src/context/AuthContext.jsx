import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => localStorage.getItem('jonayota_user') || null);

  const login = (name) => {
    localStorage.setItem('jonayota_user', name);
    setUser(name);
  };

  const logout = () => {
    localStorage.removeItem('jonayota_user');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
