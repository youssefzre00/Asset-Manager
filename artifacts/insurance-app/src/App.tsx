import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import Employees from "@/pages/employees";
import Providers from "@/pages/providers";
import InitialBalances from "@/pages/initial-balances";
import Factures from "@/pages/factures";
import Remboursements from "@/pages/remboursements";
import Deductions from "@/pages/deductions";

const queryClient = new QueryClient();

function Router() {
  return (
    <SidebarLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/employees" component={Employees} />
        <Route path="/providers" component={Providers} />
        <Route path="/initial-balances" component={InitialBalances} />
        <Route path="/factures" component={Factures} />
        <Route path="/remboursements" component={Remboursements} />
        <Route path="/deductions" component={Deductions} />
        <Route component={NotFound} />
      </Switch>
    </SidebarLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
