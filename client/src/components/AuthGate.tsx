import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export type AuthUser = {
  id: number;
  email: string | null;
  name: string;
  pictureUrl: string | null;
  isGuest: boolean;
  generatedWords: number;
};

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { data: user, isLoading, isError, refetch } = useQuery<AuthUser | null>({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const response = await fetch("/api/auth/me", { credentials: "include" });
      if (response.status === 401) return null;
      if (!response.ok) throw new Error("Unable to check login");
      return response.json();
    },
    retry: false,
    staleTime: 5 * 60_000,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-slate-300 border-t-blue-700 animate-spin" aria-label="Checking login" />
      </div>
    );
  }

  if (!user || isError) {
    return (
      <>
        {children}
        <button type="button" onClick={() => refetch()} className="fixed bottom-4 right-4 z-50 rounded-full bg-red-700 px-4 py-2 text-sm font-medium text-white shadow-md">
          Reconnect
        </button>
      </>
    );
  }

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    window.location.assign("/");
  };

  return (
    <>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 py-1.5 pl-3 pr-1.5 shadow-md backdrop-blur">
        {user.isGuest ? <span className="text-xs font-medium text-slate-700">Free sample</span> : null}
        {user.pictureUrl ? <img src={user.pictureUrl} alt="" className="h-7 w-7 rounded-full" referrerPolicy="no-referrer" /> : null}
        {!user.isGuest ? <span className="max-w-36 truncate text-xs font-medium text-slate-700">{user.name}</span> : null}
        {user.isGuest ? (
          <Button asChild size="sm" className="h-7 rounded-full bg-blue-700 px-3 text-xs hover:bg-blue-800">
            <a href={`/api/auth/google?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`}>Sign in with Google</a>
          </Button>
        ) : (
          <Button type="button" variant="ghost" size="sm" onClick={logout} className="h-7 rounded-full px-2 text-xs">
            <LogOut className="mr-1 h-3.5 w-3.5" /> Logout
          </Button>
        )}
      </div>
    </>
  );
}