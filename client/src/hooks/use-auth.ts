import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";

export interface AuthUserWithAdmin {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  isAdmin: boolean;
}

export function useAuth() {
  const { data: user, isLoading } = useQuery<AuthUserWithAdmin | null>({
    queryKey: ["/api/auth/user"],
    retry: false,
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const res = await fetch("/api/auth/user", { credentials: "include" });
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Failed to fetch user");
      return res.json();
    },
  });

  const signOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    } finally {
      queryClient.setQueryData(["/api/auth/user"], null);
      window.location.href = "/";
    }
  };

  return {
    user: user ?? null,
    isLoading,
    isAuthenticated: !!user,
    signOut,
  };
}
