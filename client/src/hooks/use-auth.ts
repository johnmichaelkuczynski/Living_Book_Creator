import { useQuery } from "@tanstack/react-query";
import { useAuth as useClerkAuth, useClerk } from "@clerk/clerk-react";

export interface AuthUserWithAdmin {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  isAdmin: boolean;
}

export function useAuth() {
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const clerk = useClerk();

  const { data: user, isLoading: userLoading } = useQuery<AuthUserWithAdmin | null>({
    queryKey: ["/api/auth/user"],
    enabled: !!isLoaded && !!isSignedIn,
    retry: false,
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const token = await getToken();
      const res = await fetch("/api/auth/user", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Failed to fetch user");
      return res.json();
    },
  });

  return {
    user: user ?? null,
    isLoading: !isLoaded || (!!isSignedIn && userLoading),
    isAuthenticated: !!isSignedIn,
    getToken,
    signOut: () => clerk.signOut(),
  };
}
