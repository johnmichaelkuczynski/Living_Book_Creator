import { LogIn, LogOut } from "lucide-react";
import { useGoogleAuth } from "@/contexts/GoogleAuthContext";

export function GoogleAccountControl() {
  const { user, isLoading, loginAvailable, signIn, signOut } = useGoogleAuth();

  if (isLoading || (!user && !loginAvailable)) return null;

  return (
    <div className="fixed right-4 top-4 z-[100]">
      {user ? (
        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 p-1.5 pl-2.5 shadow-md backdrop-blur">
          {user.picture ? (
            <img
              src={user.picture}
              alt=""
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-full"
            />
          ) : null}
          <span className="hidden max-w-40 truncate text-sm font-medium text-slate-700 sm:block">
            {user.name || user.email}
          </span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm text-slate-600 hover:bg-slate-100"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={signIn}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-4 text-sm font-semibold text-slate-700 shadow-md backdrop-blur hover:bg-slate-50"
        >
          <LogIn className="h-4 w-4" />
          Continue with Google
        </button>
      )}
    </div>
  );
}