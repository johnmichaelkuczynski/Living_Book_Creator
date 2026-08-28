import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface Visitor {
  id: number;
  username: string;
  credits: number;
}

interface VisitorContextType {
  user: Visitor | null;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  updateCredits: (newBalance: number) => void;
}

const VisitorContext = createContext<VisitorContextType | undefined>(undefined);

async function initializeWorkspace() {
  const token = localStorage.getItem('sessionToken');
  const response = await fetch('/api/session', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) throw new Error('Could not initialize visitor workspace');
  return response.json();
}

export function VisitorProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Visitor | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initializeWorkspace()
      .then((data) => {
        localStorage.setItem('sessionToken', data.sessionToken);
        setUser(data.user);
      })
      .catch((error) => console.error('Failed to initialize visitor workspace:', error))
      .finally(() => setIsLoading(false));
  }, []);

  const refreshUser = async () => {
    try {
      const data = await initializeWorkspace();
      localStorage.setItem('sessionToken', data.sessionToken);
      setUser(data.user);
    } catch (error) {
      console.error('Failed to refresh visitor workspace:', error);
    }
  };

  const updateCredits = (newBalance: number) => {
    setUser((current) => current ? { ...current, credits: newBalance } : current);
  };

  return (
    <VisitorContext.Provider value={{ user, isLoading, refreshUser, updateCredits }}>
      {children}
    </VisitorContext.Provider>
  );
}

export function useVisitor() {
  const context = useContext(VisitorContext);
  if (context === undefined) {
    throw new Error('useVisitor must be used within a VisitorProvider');
  }
  return context;
}