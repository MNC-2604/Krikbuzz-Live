import React, { createContext, useContext, useState } from 'react';
import { apiClient, AuthUser } from '@/services/apiClient';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  signup: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => apiClient.getStoredUser());
  const [token, setToken] = useState<string | null>(() => apiClient.getToken());
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const login = async (email: string, password: string) => {
    const res = await apiClient.login(email, password);
    setUser(res.user);
    setToken(res.token);
    setAuthModalOpen(false);
  };

  const signup = async (username: string, email: string, password: string) => {
    const res = await apiClient.signup(username, email, password);
    setUser(res.user);
    setToken(res.token);
    setAuthModalOpen(false);
  };

  const logout = () => {
    apiClient.logout();
    setUser(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        authModalOpen,
        setAuthModalOpen,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
