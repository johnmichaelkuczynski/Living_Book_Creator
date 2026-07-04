import { createContext, useContext, type ReactNode } from 'react';

// Login has been removed from this app entirely. This context is kept only so
// legacy components that read `user`/`updateCredits` keep compiling; it never
// makes network calls and `user` is always null.

interface User {
  id: number;
  username: string;
  credits: number;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateCredits: (newBalance: number) => void;
}

const noop = async () => {};

const inertValue: AuthContextType = {
  user: null,
  isLoading: false,
  login: noop,
  register: noop,
  logout: noop,
  refreshUser: noop,
  updateCredits: () => {},
};

const AuthContext = createContext<AuthContextType>(inertValue);

export function AuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={inertValue}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
