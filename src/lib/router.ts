import { useCallback, useEffect, useState } from 'react';

export type AppRoute =
  | '/'
  | '/services'
  | '/providers'
  | '/how-it-works'
  | '/login'
  | '/register'
  | '/admin-login'
  | '/dashboard';

const VALID_ROUTES: readonly AppRoute[] = [
  '/',
  '/services',
  '/providers',
  '/how-it-works',
  '/login',
  '/register',
  '/admin-login',
  '/dashboard',
];

function normalizePath(pathname: string): AppRoute {
  const cleaned = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (VALID_ROUTES.includes(cleaned as AppRoute)) {
    return cleaned as AppRoute;
  }
  return '/';
}

export function useRouter() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );

  useEffect(() => {
    function handlePopState() {
      setRoute(normalizePath(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((next: AppRoute, options?: { replace?: boolean }) => {
    const target = normalizePath(next);
    if (window.location.pathname !== target) {
      if (options?.replace) {
        window.history.replaceState({}, '', target);
      } else {
        window.history.pushState({}, '', target);
      }
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return { route, navigate };
}
