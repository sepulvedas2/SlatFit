import { useQuery } from '@tanstack/react-query'
import VisualEditAgent from '@/lib/VisualEditAgent'
import NavigationTracker from '@/lib/NavigationTracker'
import { Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { setupIframeMessaging } from './lib/iframe-messaging';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import LoginScreen from '@/components/auth/LoginScreen';
import Layout from './Layout';
import { api } from '@/api/client';
import ErrorBoundary from '@/components/ErrorBoundary';

// Import pages
import Dashboard from './pages/Dashboard';
import FoodScanner from './pages/FoodScanner';
import Habits from './pages/Habits';
import Learning from './pages/Learning';
import MealPlans from './pages/MealPlans';
import Progresso from './pages/Progresso';
import SmartNutrition from './pages/SmartNutrition';
import WorkoutProgress from './pages/WorkoutProgress';
import Workouts from './pages/Workouts';
import Profile from './pages/Profile';
import AdminSetup from './pages/AdminSetup';
import Subscription from './pages/Subscription';

setupIframeMessaging();

const AuthenticatedApp = () => {
  const { isLoading, isAuthenticated, logout } = useAuth();
  const location = useLocation();

  const billingQuery = useQuery({
    queryKey: ['billing', 'subscription'],
    queryFn: api.billing.getSubscription,
    enabled: isAuthenticated,
    retry: false,
  });

  // Show loading spinner while validating the stored session
  if (isLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center" style={{ backgroundColor: '#0B3936' }}>
        <div className="w-10 h-10 border-2 border-[#CEF17B] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Single source of truth: no valid session -> show the login screen
  if (!isAuthenticated) {
    return (
      <div style={{ backgroundColor: '#0F1C1B', minHeight: '100vh' }}>
        <LoginScreen />
      </div>
    );
  }

  if (billingQuery.isLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center" style={{ backgroundColor: '#0B3936' }}>
        <div className="w-10 h-10 border-2 border-[#CEF17B] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Without an answer we don't know whether they paid, so don't send them to
  // the plans page as if they hadn't.
  if (billingQuery.isError && !billingQuery.data) {
    return (
      <div role="alert" className="fixed inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-white" style={{ backgroundColor: '#0B3936' }}>
        <p>Não foi possível conectar agora. Sua conta continua conectada.</p>
        <button type="button" onClick={() => billingQuery.refetch()} className="h-11 rounded-lg bg-[#CEF17B] px-6 font-bold text-[#080626]">
          Tentar novamente
        </button>
        <button type="button" onClick={logout} className="text-sm underline">Sair</button>
      </div>
    );
  }

  const isSubscriptionRoute = location.pathname.toLowerCase() === '/subscription';
  const hasPaidAccess = billingQuery.data?.hasAccess === true;

  if (!hasPaidAccess && !isSubscriptionRoute) {
    return <Navigate to="/Subscription" replace />;
  }

  // Render the main app
  return (
    <Layout>
      <ErrorBoundary resetKey={location.pathname}>
      <Routes>
        <Route path="/" element={<Navigate to="/Dashboard" replace />} />
        <Route path="/Subscription" element={<Subscription />} />
        <Route path="/Dashboard" element={<Dashboard />} />
        <Route path="/FoodScanner" element={<FoodScanner />} />
        <Route path="/Habits" element={<Habits />} />
        <Route path="/Learning" element={<Learning />} />
        <Route path="/MealPlans" element={<MealPlans />} />
        <Route path="/Progresso" element={<Progresso />} />
        <Route path="/SmartNutrition" element={<SmartNutrition />} />
        <Route path="/WorkoutProgress" element={<WorkoutProgress />} />
        <Route path="/Workouts" element={<Workouts />} />
        <Route path="/Profile" element={<Profile />} />
        <Route path="/AdminSetup" element={<AdminSetup />} />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
      </ErrorBoundary>
    </Layout>
  );
};


function ProtectedApp() {
  return (
    <>
      <style>{`
        body {
          background-color: #0B3936 !important;
        }
      `}</style>
      <AuthProvider>
        <NavigationTracker />
        <AuthenticatedApp />
        <VisualEditAgent />
      </AuthProvider>
    </>
  )
}

export default ProtectedApp
