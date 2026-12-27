import type { PublicUser } from '../../shared/types';
import type { AppRoute } from '../lib/router';

interface HeaderProps {
  user: PublicUser | null;
  route: AppRoute;
  unreadCount: number;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
}

export function Header({ user, route, unreadCount, onNavigate, onLogout }: HeaderProps) {
  const dashboardLabel =
    user?.role === 'admin'
      ? 'Admin Console'
      : user?.role === 'provider'
        ? 'Provider Hub'
        : unreadCount > 0
          ? `My Bookings (${unreadCount})`
          : 'My Bookings';

  function navClass(target: AppRoute): string {
    const active = route === target;
    return `transition-colors whitespace-nowrap shrink-0 hover:text-[#0B2233] hover:underline underline-offset-4 ${
      active ? 'text-[#0D7E78] font-semibold' : ''
    }`;
  }

  return (
    <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E2E9ED]">
      <div className="max-w-[1200px] mx-auto h-full px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="font-display text-xl font-extrabold tracking-tight text-[#0B2233] whitespace-nowrap shrink-0"
        >
          ServeEase
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A6070]">
          <a
            href="/services"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/services');
            }}
            className={navClass('/services')}
          >
            Services
          </a>
          <a
            href="/providers"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/providers');
            }}
            className={navClass('/providers')}
          >
            Providers
          </a>
          <a
            href="/how-it-works"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/how-it-works');
            }}
            className={navClass('/how-it-works')}
          >
            How It Works
          </a>
          <a
            href={user ? '/dashboard' : '/login'}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(user ? '/dashboard' : '/login');
            }}
            className={navClass('/dashboard')}
          >
            {user ? dashboardLabel : 'Dashboard'}
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 text-sm font-semibold text-[#0B2233] bg-[#F6F9FA] hover:bg-[#EBF5F4] border border-[#E2E9ED] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          ) : (
            <a
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/login');
              }}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0B2233] hover:bg-[#0D7E78] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
