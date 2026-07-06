import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { BookOpen, LogIn } from "lucide-react";
import Home from "@/pages/home";
import FormatterPage from "@/pages/formatter";
import ComparePage from "@/pages/compare";
import DiagnosticPage from "@/pages/diagnostic";
import AdministrativePage from "@/pages/administrative";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/formatter" component={FormatterPage} />
      <Route path="/compare" component={ComparePage} />
      <Route path="/diagnostic" component={DiagnosticPage} />
      <Route path="/administrative" component={AdministrativePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function LoginWall() {
  const { signIn } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-6">
      <div className="w-full max-w-md text-center space-y-6 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm p-10">
        <div className="flex justify-center">
          <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
            <BookOpen className="w-7 h-7 text-primary" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100" data-testid="text-login-title">
            Living Book Creator
          </h1>
          <p className="text-gray-500 dark:text-gray-400" data-testid="text-login-subtitle">
            Sign in with Google to access the site.
          </p>
        </div>
        <Button size="lg" className="w-full" onClick={signIn} data-testid="button-login-google">
          <LogIn className="w-4 h-4 mr-2" />
          Sign in with Google
        </Button>
      </div>
    </div>
  );
}

function AuthGate() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" data-testid="loader-auth" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginWall />;
  }

  return <Router />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <AuthGate />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
