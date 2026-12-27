import { useCallback, useEffect, useState } from 'react';
import type { EnrichedService, ProviderProfile, PublicUser } from '../shared/types';
import { SERVICE_AREAS } from '../shared/types';
import type { CategoryWithCount } from './lib/api';
import { api, setAuthToken } from './lib/api';
import { useRouter } from './lib/router';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ServiceDrawer } from './components/ServiceDrawer';
import { HomePage } from './pages/HomePage';
import { ServicesPage } from './pages/ServicesPage';
import { ProvidersPage } from './pages/ProvidersPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { AuthPage } from './pages/AuthPage';
import { CustomerDashboard } from './components/dashboards/CustomerDashboard';
import { ProviderDashboard } from './components/dashboards/ProviderDashboard';
import { AdminDashboard } from './components/dashboards/AdminDashboard';

export default function App() {
  const { route, navigate } = useRouter();

  const [user, setUser] = useState<PublicUser | null>(null);
  const [, setProviderProfile] = useState<ProviderProfile | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [areas, setAreas] = useState<string[]>([...SERVICE_AREAS]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerProviderId, setDrawerProviderId] = useState<string | null>(null);
  const [drawerServiceId, setDrawerServiceId] = useState<string | null>(null);

  const loadCategories = useCallback(() => {
    api
      .getCategories()
      .then((res) => {
        setCategories(res.categories);
        setAreas(res.areas);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Redirect unauthenticated visitors away from /dashboard to /login
  useEffect(() => {
    if (route === '/dashboard' && !user) {
      navigate('/login', { replace: true });
    }
  }, [route, user, navigate]);

  function handleAuthenticated(
    token: string,
    nextUser: PublicUser,
    nextProvider: ProviderProfile | null
  ) {
    setAuthToken(token);
    setUser(nextUser);
    setProviderProfile(nextProvider);
    api
      .getNotifications()
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => setUnreadCount(0));
    navigate('/dashboard');
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setProviderProfile(null);
    setUnreadCount(0);
    setDrawerOpen(false);
    navigate('/');
  }

  function handleSelectService(service: EnrichedService) {
    setDrawerProviderId(service.providerId);
    setDrawerServiceId(service.id);
    setDrawerOpen(true);
  }

  function handleSelectProvider(providerId: string) {
    setDrawerProviderId(providerId);
    setDrawerServiceId(null);
    setDrawerOpen(true);
  }

  function handleBooked() {
    api
      .getNotifications()
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => {});
  }

  const showFooter =
    route !== '/login' && route !== '/register' && route !== '/admin-login';

  return (
    <div className="min-h-screen bg-[#F6F9FA] text-[#0B2233] flex flex-col">
      <Header
        user={user}
        route={route}
        unreadCount={unreadCount}
        onNavigate={navigate}
        onLogout={handleLogout}
      />

      <div className="flex-1">
        {route === '/services' ? (
          <ServicesPage
            categories={categories}
            areas={areas}
            onSelectService={handleSelectService}
          />
        ) : route === '/providers' ? (
          <ProvidersPage
            categories={categories}
            areas={areas}
            onSelectProvider={handleSelectProvider}
          />
        ) : route === '/how-it-works' ? (
          <HowItWorksPage onNavigate={navigate} />
        ) : route === '/login' ? (
          <AuthPage
            variant="login"
            onNavigate={navigate}
            onAuthenticated={handleAuthenticated}
          />
        ) : route === '/register' ? (
          <AuthPage
            variant="register"
            onNavigate={navigate}
            onAuthenticated={handleAuthenticated}
          />
        ) : route === '/admin-login' ? (
          <AuthPage
            variant="admin"
            onNavigate={navigate}
            onAuthenticated={handleAuthenticated}
          />
        ) : route === '/dashboard' && user ? (
          user.role === 'admin' ? (
            <AdminDashboard
              user={user}
              categories={categories}
              onRefreshCategories={loadCategories}
              onBackToMarket={() => navigate('/services')}
            />
          ) : user.role === 'provider' ? (
            <ProviderDashboard
              user={user}
              categories={categories}
              onBackToMarket={() => navigate('/services')}
              onUnreadChange={setUnreadCount}
            />
          ) : (
            <CustomerDashboard
              user={user}
              onBackToMarket={() => navigate('/services')}
              onUnreadChange={setUnreadCount}
            />
          )
        ) : (
          <HomePage
            user={user}
            categories={categories}
            onNavigate={navigate}
            onSelectService={handleSelectService}
            onSelectProvider={handleSelectProvider}
          />
        )}
      </div>

      {showFooter && <Footer onNavigate={navigate} />}

      <ServiceDrawer
        open={drawerOpen}
        providerId={drawerProviderId}
        initialServiceId={drawerServiceId}
        user={user}
        onClose={() => setDrawerOpen(false)}
        onRequireAuth={() => {
          setDrawerOpen(false);
          navigate('/login');
        }}
        onBooked={handleBooked}
        onViewBookings={() => {
          setDrawerOpen(false);
          navigate('/dashboard');
        }}
      />
    </div>
  );
}
