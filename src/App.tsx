import { useState, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AdminRoute } from "@/components/AdminRoute";
import { WelcomeModal } from "@/components/WelcomeModal";
import { Loader2 } from "lucide-react";
import { useContentSync } from "@/hooks/useContentSync";
import { useOutboxSync } from "@/hooks/useOutboxSync";
import { SyncStatusBanner } from "@/components/SyncStatusBanner";
import HomePage from "./pages/HomePage";
import LandingPage from "./pages/LandingPage";
import LibraryPage from "./pages/LibraryPage";
import PracticePage from "./pages/PracticePage";
import DailyAdkharPage from "./pages/DailyAdkharPage";
import SettingsPage from "./pages/SettingsPage";
import JourneysPage from "./pages/JourneysPage";
import JourneyDetailPage from "./pages/JourneyDetailPage";
import SignInPage from "./pages/SignInPage";
import SignUpPage from "./pages/SignUpPage";
import PrivacyPage from "./pages/PrivacyPage";
import TermsPage from "./pages/TermsPage";
import NotFound from "./pages/NotFound";

// Admin imports
import { AdminLayout } from "@/components/admin/AdminLayout";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import DuasManagerPage from "./pages/admin/DuasManagerPage";
import JourneysManagerPage from "./pages/admin/JourneysManagerPage";
import JourneyDuasManagerPage from "./pages/admin/JourneyDuasManagerPage";
import CategoriesManagerPage from "./pages/admin/CategoriesManagerPage";
import CollectionsManagerPage from "./pages/admin/CollectionsManagerPage";
import UsersManagerPage from "./pages/admin/UsersManagerPage";

// Content never goes stale on its own (content queries set staleTime: Infinity
// and are refreshed by useContentSync). Nothing refetches on focus: every
// refetch is a Firestore read against the free daily quota.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: 1,
    },
  },
});

// Key for localStorage to track if welcome modal has been shown
const WELCOME_SHOWN_KEY = "rizq_welcome_shown";

function WelcomeModalWrapper() {
  const { user, profile, isLoading } = useAuth();
  const location = useLocation();
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    // Only show welcome modal if:
    // 1. User is authenticated and profile is loaded
    // 2. This is a new user (totalXp === 0 and streak === 0)
    // 3. We haven't shown the modal in this session yet
    // 4. We're on a protected route (not signin/signup)
    if (
      user &&
      profile &&
      !isLoading &&
      profile.totalXp === 0 &&
      profile.streak === 0 &&
      !location.pathname.startsWith("/sign") &&
      !sessionStorage.getItem(WELCOME_SHOWN_KEY)
    ) {
      // Also check localStorage for persistent "don't show again"
      const hasSeenWelcome = localStorage.getItem(WELCOME_SHOWN_KEY);
      if (!hasSeenWelcome) {
        setShowWelcome(true);
      }
    }
  }, [user, profile, isLoading, location.pathname]);

  const handleCloseWelcome = () => {
    setShowWelcome(false);
    // Mark as shown for this session and permanently
    sessionStorage.setItem(WELCOME_SHOWN_KEY, "true");
    localStorage.setItem(WELCOME_SHOWN_KEY, "true");
  };

  return (
    <WelcomeModal
      isOpen={showWelcome}
      onClose={handleCloseWelcome}
      userName={user?.name || profile?.displayName || undefined}
    />
  );
}

function RootRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary-ink" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <HomePage />;
  }

  return <LandingPage />;
}

function CloudSync() {
  const { isAuthenticated } = useAuth();
  useContentSync(isAuthenticated);
  useOutboxSync();
  return <SyncStatusBanner />;
}

function AppRoutes() {
  return (
    <>
      <CloudSync />
      <WelcomeModalWrapper />
      <Routes>
        {/* Public routes */}
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />

        {/* Root route - conditionally renders Landing or Home */}
        <Route path="/" element={<RootRoute />} />

        {/* Protected routes */}
        <Route path="/library" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
        <Route path="/adkhar" element={<ProtectedRoute><DailyAdkharPage /></ProtectedRoute>} />
        <Route path="/practice" element={<ProtectedRoute><PracticePage /></ProtectedRoute>} />
        <Route path="/practice/:duaId" element={<ProtectedRoute><PracticePage /></ProtectedRoute>} />
        <Route path="/journeys" element={<ProtectedRoute><JourneysPage /></ProtectedRoute>} />
        <Route path="/journeys/:slug" element={<ProtectedRoute><JourneyDetailPage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

        {/* Admin routes */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="duas" element={<DuasManagerPage />} />
          <Route path="journeys" element={<JourneysManagerPage />} />
          <Route path="journeys/:journeyId/duas" element={<JourneyDuasManagerPage />} />
          <Route path="categories" element={<CategoriesManagerPage />} />
          <Route path="collections" element={<CollectionsManagerPage />} />
          <Route path="users" element={<UsersManagerPage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
