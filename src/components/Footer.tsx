import type { AppRoute } from '../lib/router';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-white border-t border-[#E2E9ED]">
      <div className="max-w-[1200px] mx-auto px-6 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-sm text-[#4A6070]">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="font-display text-lg font-extrabold text-[#0B2233]"
          >
            ServeEase
          </button>
          <p className="text-xs">
            Local service booking for Indian homes · Fixed 2-hour slots · Pay after service (UPI / Cash)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
          <button type="button" onClick={() => onNavigate('/services')} className="hover:text-[#0B2233]">
            Services
          </button>
          <button type="button" onClick={() => onNavigate('/providers')} className="hover:text-[#0B2233]">
            Providers
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/how-it-works')}
            className="hover:text-[#0B2233]"
          >
            How It Works
          </button>
          <button type="button" onClick={() => onNavigate('/login')} className="hover:text-[#0B2233]">
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin-login')}
            className="hover:text-[#0B2233]"
          >
            Admin
          </button>
        </div>
      </div>
    </footer>
  );
}
