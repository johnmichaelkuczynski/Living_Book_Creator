import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { VisitorProvider } from "@/contexts/VisitorContext";
import Home from "@/pages/home";
import FormatterPage from "@/pages/formatter";
import ComparePage from "@/pages/compare";
import DiagnosticPage from "@/pages/diagnostic";
import BigDocPage from "@/pages/big-doc";
import SuperFunctionsPage from "@/pages/super-functions";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/formatter" component={FormatterPage} />
      <Route path="/compare" component={ComparePage} />
      <Route path="/diagnostic" component={DiagnosticPage} />
      <Route path="/big-doc" component={BigDocPage} />
      <Route path="/super-functions" component={SuperFunctionsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <VisitorProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </VisitorProvider>
    </QueryClientProvider>
  );
}

export default App;
