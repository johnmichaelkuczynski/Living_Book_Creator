import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";

export interface AuthUserInfo {
  id: number;
  username: string;
  email: string | null;
  displayName: string | null;
}

interface AuthResponse {
  authenticated: boolean;
  user: AuthUserInfo | null;
}

export function useAuth() {
  const { data, isLoading } = useQuery<AuthResponse>({
    queryKey: ["/api/auth/user"],
    queryFn: async () => {
      const res = await fetch("/api/auth/user", { credentials: "include" });
      if (!res.ok) return { authenticated: false, user: null };
      return res.json();
    },
    staleTime: 60 * 1000,
    retry: false,
  });

  const signIn = () => {
    // Break out of the Replit preview iframe if present so Google's page loads top-level
    try {
      if (window.top && window.top !== window.self) {
        window.top.location.href = "/api/auth/google";
        return;
      }
    } catch {
      // cross-origin top — fall through
    }
    window.location.href = "/api/auth/google";
  };

  const signOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    } finally {
      queryClient.setQueryData(["/api/auth/user"], { authenticated: false, user: null });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    }
  };

  return {
    user: data?.user ?? null,
    isAuthenticated: !!data?.authenticated,
    isLoading,
    signIn,
    signOut,
  };
}
