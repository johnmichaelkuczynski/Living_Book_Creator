import { useEffect, useState } from "react";
import { Switch, Route, Link } from "wouter";
import { ClerkProvider, AuthenticateWithRedirectCallback } from "@clerk/clerk-react";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/hooks/use-auth";
import { ShieldCheck, LogOut } from "lucide-react";
import Home from "@/pages/home";
import FormatterPage from "@/pages/formatter";
import ComparePage from "@/pages/compare";
import DiagnosticPage from "@/pages/diagnostic";
import AdministrativePage from "@/pages/administrative";
import SignInPage from "@/pages/sign-in";
import NotFound from "@/pages/not-found";

function Router() {
  const { user, isLoading, isAuthenticated, signOut } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/sso-callback">
          <AuthenticateWithRedirectCallback signUpFallbackRedirectUrl="/" signInFallbackRedirectUrl="/" />
        </Route>
        <Route>
          <SignInPage />
        </Route>
      </Switch>
    );
  }

  return (
    <>
      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-lg pl-4 pr-1 py-1">
        <span className="text-xs text-gray-600 dark:text-gray-300 max-w-[180px] truncate" data-testid="text-account-email">
          {user?.email ?? "Signed in"}
        </span>
        <button
          onClick={() => signOut()}
          className="flex items-center gap-1 rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200"
          data-testid="button-signout"
        >
          <LogOut className="w-3 h-3" /> Sign out
        </button>
      </div>
      {user?.isAdmin && (
        <Link
          href="/administrative"
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-indigo-700"
          data-testid="link-administrative"
        >
          <ShieldCheck className="w-4 h-4" /> Administrative
        </Link>
      )}
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/formatter" component={FormatterPage} />
        <Route path="/compare" component={ComparePage} />
        <Route path="/diagnostic" component={DiagnosticPage} />
        <Route path="/administrative" component={AdministrativePage} />
        <Route path="/sign-in" component={SignInPage} />
        <Route component={NotFound} />
      </Switch>
    </>
  );
}

function fapiHostFromKey(pk: string): string | null {
  try {
    const host = atob(pk.split("_")[2]).replace(/\$$/, "");
    return host || null;
  } catch {
    return null;
  }
}

// Dev instances: if the browser carries a stale __clerk_db_jwt cookie (e.g. after
// the Clerk instance was re-provisioned), ClerkJS fails to initialize with
// "dev_browser_unauthenticated" forever. Detect and purge the stale token first.
async function purgeStaleDevBrowser(pk: string): Promise<void> {
  if (!pk.startsWith("pk_test_")) return;
  const host = fapiHostFromKey(pk);
  if (!host) return;
  const match = document.cookie.match(/(?:^|;\s*)__clerk_db_jwt=([^;]+)/);
  if (!match) return;
  try {
    const res = await fetch(
      `https://${host}/v1/environment?_clerk_js_version=5&__clerk_db_jwt=${encodeURIComponent(match[1])}`
    );
    if (res.status === 401) {
      document.cookie.split(";").forEach((c) => {
        const name = c.split("=")[0].trim();
        if (name.startsWith("__clerk") || name.startsWith("__client") || name.startsWith("__session")) {
          document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
        }
      });
      Object.keys(localStorage)
        .filter((k) => /clerk/i.test(k))
        .forEach((k) => localStorage.removeItem(k));
    }
  } catch {
    // network failure — let ClerkJS try anyway
  }
}

function App() {
  const [publishableKey, setPublishableKey] = useState<string | null>(null);
  const [configError, setConfigError] = useState(false);

  useEffect(() => {
    const init = async (key: string) => {
      await purgeStaleDevBrowser(key);
      setPublishableKey(key);
    };
    try {
      // Replit-managed Clerk: production keys are derived from the host;
      // dev falls back to the env key. FAPI traffic goes through our proxy.
      const key = publishableKeyFromHost(
        window.location.hostname,
        import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
      );
      init(key);
    } catch {
      setConfigError(true);
    }
  }, []);

  if (configError) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-600">
        Sign-in is temporarily unavailable. Please refresh the page.
      </div>
    );
  }

  if (!publishableKey) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      // Production keys are host-derived and served through our own proxy.
      // Dev instances talk to their *.clerk.accounts.dev FAPI directly.
      proxyUrl={
        publishableKey.startsWith("pk_test_")
          ? undefined
          : `${window.location.origin}/api/__clerk`
      }
      afterSignOutUrl="/"
    >
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default App;
