import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BookOpen } from "lucide-react";
import NotFound from "@/pages/NotFound";
import { Redirect, Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { FirebaseAuthProvider } from "./contexts/FirebaseAuthContext";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Home from "./pages/Home";
import { useFirebaseAuth } from "./contexts/FirebaseAuthContext";

function ProtectedDashboard() {
  const { user, loading } = useFirebaseAuth();
  if (loading) return <div className="auth-loading"><span className="brand-glyph"><BookOpen size={17} /></span><span>Loading your study space…</span></div>;
  if (!user) return <Redirect to="/auth" />;
  return <Dashboard />;
}

function Router() {
  return <Switch><Route path="/" component={Home} /><Route path="/auth" component={Auth} /><Route path="/dashboard" component={ProtectedDashboard} /><Route path="/404" component={NotFound} /><Route component={NotFound} /></Switch>;
}

export default function App() {
  return <ErrorBoundary><FirebaseAuthProvider><ThemeProvider defaultTheme="light" switchable><TooltipProvider><Toaster /><Router /></TooltipProvider></ThemeProvider></FirebaseAuthProvider></ErrorBoundary>;
}
