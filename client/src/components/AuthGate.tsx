import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import zhiLogo from "@/assets/zhi-logo.png";

export type AuthUser = {
  id: number;
  email: string | null;
  name: string;
  pictureUrl: string | null;
  isGuest: boolean;
  generatedTokens: number;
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
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm text-center">
          <a href="https://zhisystems.ai/" target="_blank" rel="noreferrer" className="inline-flex">
            <img src={zhiLogo} alt="ZHI Systems" className="h-14 w-14 rounded-lg object-cover" />
          </a>
          <h1 className="mt-5 text-2xl font-semibold text-slate-900">Living Book Creator</h1>
          <p className="mt-2 text-sm text-slate-600">We could not open the application. Try signing in to continue.</p>
          <Button asChild className="mt-7 w-full bg-blue-700 hover:bg-blue-800">
            <a href={`/api/auth/google?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`}>
              Continue with Google
            </a>
          </Button>
          {isError && (
            <button type="button" onClick={() => refetch()} className="mt-4 text-sm text-blue-700 hover:underline">
              Check login again
            </button>
          )}
          <a href="mailto:johnmichaelkuczynski@gmail.com" className="mt-6 block text-sm text-slate-500 hover:text-blue-700">
            Contact Us
          </a>
        </section>
      </main>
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