import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export interface GoogleAccount {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
}

interface GoogleAuthState {
  user: GoogleAccount | null;
  authenticated: boolean;
  loginAvailable: boolean;
  isLoading: boolean;
  signIn: () => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const GoogleAuthContext = createContext<GoogleAuthState | undefined>(undefined);

export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<GoogleAccount | null>(null);
  const [loginAvailable, setLoginAvailable] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = async () => {
    try {
      const response = await fetch("/api/auth/session", {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Google session unavailable");
      const data = await response.json();
      setUser(data.authenticated ? data.user : null);
      setLoginAvailable(Boolean(data.loginAvailable));
    } catch {
      setUser(null);
      setLoginAvailable(false);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const signIn = () => {
    const returnTo = `${window.location.pathname}${window.location.search}`;
    window.location.assign(`/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`);
  };

  const signOut = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    setUser(null);
  };

  return (
    <GoogleAuthContext.Provider
      value={{
        user,
        authenticated: Boolean(user),
        loginAvailable,
        isLoading,
        signIn,
        signOut,
        refresh,
      }}
    >
      {children}
    </GoogleAuthContext.Provider>
  );
}

export function useGoogleAuth(): GoogleAuthState {
  const context = useContext(GoogleAuthContext);
  if (!context) throw new Error("useGoogleAuth must be used within GoogleAuthProvider");
  return context;
}