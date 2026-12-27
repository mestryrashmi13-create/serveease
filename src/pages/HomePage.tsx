import { useEffect, useState } from 'react';
import { ArrowRight, Star, Clock, MapPin, ShieldCheck } from 'lucide-react';
import type { EnrichedService, PublicUser } from '../../shared/types';
import { formatCurrency } from '../../shared/types';
import type { CategoryWithCount, ProviderDirectoryItem } from '../lib/api';
import { api } from '../lib/api';
import type { AppRoute } from '../lib/router';
import { ServiceImage } from '../components/ServiceImage';

const HERO_IMAGE = '/src/assets/images/hero_home_services_1798343544511.jpg';

interface HomePageProps {
  user: PublicUser | null;
  categories: CategoryWithCount[];
  onNavigate: (route: AppRoute) => void;
  onSelectService: (service: EnrichedService) => void;
  onSelectProvider: (providerId: string) => void;
}

export function HomePage({
  user,
  categories,
  onNavigate,
  onSelectService,
  onSelectProvider,
}: HomePageProps) {
  const [featuredServices, setFeaturedServices] = useState<EnrichedService[]>([]);
  const [featuredProviders, setFeaturedProviders] = useState<ProviderDirectoryItem[]>([]);

  useEffect(() => {
    api
      .getServices({ sort: 'recommended', limit: 3, page: 1 })
      .then((res) => setFeaturedServices(res.services))
      .catch(() => setFeaturedServices([]));
    api
      .getProviders()
      .then((res) => setFeaturedProviders(res.providers.slice(0, 3)))
      .catch(() => setFeaturedProviders([]));
  }, []);

  return (
    <main className="min-h-screen">
      {/* Hero Split */}
      <section className="bg-white border-b border-[#E2E9ED]">
        <div className="max-w-[1200px] mx-auto px-6 py-12 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-semibold tracking-wider text-[#0D7E78] uppercase">
                Discover · Book · Track · Review
              </p>
              <h1
                className="font-display font-extrabold text-[#0B2233] tracking-tight leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Reliable local home services, booked on fixed slots.
              </h1>
              <p className="text-base text-[#4A6070] leading-relaxed max-w-[52ch]">
                Compare vetted electricians, plumbers, home cleaners, and appliance technicians in
                your neighborhood. Pick a confirmed 2-hour window, track every status change, and
                pay only after the job is done.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] rounded-md transition-colors whitespace-nowrap"
                >
                  Explore Services
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(user ? '/dashboard' : '/login')}
                  className="text-sm font-semibold text-[#0B2233] hover:text-[#0D7E78] underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  {user ? 'Go to Dashboard' : 'Sign In or Register'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-[#E2E9ED] bg-[#F6F9FA]">
                <ServiceImage
                  src={HERO_IMAGE}
                  alt="ServeEase technician inspecting a smart thermostat in a modern living room"
                  categorySlug="electrical"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-column commitment strip */}
      <section className="bg-[#F6F9FA] border-b border-[#E2E9ED]">
        <div className="max-w-[1200px] mx-auto px-6 py-7 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          <div className="lg:border-r lg:border-[#E2E9ED] lg:pr-6">
            <p className="font-mono text-2xl font-semibold text-[#0B2233] tabular-nums">
              {categories.length || 4} Trades
            </p>
            <p className="text-xs text-[#4A6070] mt-1">Electrical, plumbing, cleaning & appliances</p>
          </div>
          <div className="lg:border-r lg:border-[#E2E9ED] lg:pr-6">
            <p className="font-mono text-2xl font-semibold text-[#0B2233] tabular-nums">2-Hour</p>
            <p className="text-xs text-[#4A6070] mt-1">Fixed appointment arrival windows</p>
          </div>
          <div className="lg:border-r lg:border-[#E2E9ED] lg:pr-6">
            <p className="font-mono text-2xl font-semibold text-[#0B2233] tabular-nums">0 Overlap</p>
            <p className="text-xs text-[#4A6070] mt-1">Atomic conflict protection on acceptance</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-[#0B2233] tabular-nums">100%</p>
            <p className="text-xs text-[#4A6070] mt-1">Pay after service completion</p>
          </div>
        </div>
      </section>

      {/* Featured Services Preview */}
      <section className="max-w-[1200px] mx-auto px-6 py-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0D7E78]">Popular bookings</p>
            <h2 className="font-display text-3xl font-bold text-[#0B2233] tracking-tight mt-1">
              Featured local services
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D7E78] hover:underline whitespace-nowrap"
          >
            View all services
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {featuredServices.map((srv) => (
            <article
              key={srv.id}
              onClick={() => onSelectService(srv)}
              className="group bg-white border border-[#E2E9ED] hover:border-[#0D7E78]/60 rounded-xl overflow-hidden flex flex-col transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#F6F9FA]">
                <ServiceImage
                  src={srv.imageUrl}
                  alt={srv.title}
                  categorySlug={srv.categorySlug}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center gap-1.5 text-xs text-[#4A6070]">
                  <span className="font-semibold text-[#0D7E78]">{srv.categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{srv.providerAreas[0]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0B2233] tabular-nums">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                    {srv.providerRating > 0 ? srv.providerRating.toFixed(1) : 'New'}
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-[#0B2233] mt-2 leading-snug group-hover:text-[#0D7E78] transition-colors">
                  {srv.title}
                </h3>
                <p className="text-sm text-[#4A6070] mt-1.5 line-clamp-2">{srv.description}</p>
                <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#E2E9ED] mt-5">
                  <div>
                    <span className="font-mono text-lg font-semibold text-[#0B2233] tabular-nums">
                      {formatCurrency(srv.price)}
                    </span>
                    <span className="text-xs text-[#4A6070] ml-2 tabular-nums">
                      <Clock className="w-3 h-3 inline mr-1 -mt-0.5" />
                      {srv.durationMinutes} min
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#0B2233] group-hover:text-[#0D7E78] inline-flex items-center gap-1">
                    Book
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Brief Overview Band */}
      <section className="bg-[#0B2233] text-white py-16">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold tracking-wider text-[#5EC2BC] uppercase">
              Three roles. One connected platform.
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight">
              Clear availability, conflict-free acceptance, and tracked progress.
            </h2>
            <p className="text-sm text-[#CBD6DC] leading-relaxed">
              Customers compare and book fixed slots. Service providers manage work and schedules.
              Admins verify specialists and resolve complaints.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/how-it-works')}
              className="px-5 py-2.5 text-sm font-semibold text-[#0B2233] bg-white hover:bg-[#EBF5F4] rounded-md transition-colors whitespace-nowrap"
            >
              See How It Works
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="px-5 py-2.5 text-sm font-semibold text-white border border-white/25 hover:bg-white/10 rounded-md transition-colors whitespace-nowrap"
            >
              Create Account
            </button>
          </div>
        </div>
      </section>

      {/* Featured Providers */}
      <section className="max-w-[1200px] mx-auto px-6 py-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0D7E78] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified specialists
            </p>
            <h2 className="font-display text-3xl font-bold text-[#0B2233] tracking-tight mt-1">
              Top-rated local providers
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/providers')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D7E78] hover:underline whitespace-nowrap"
          >
            Browse all providers
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {featuredProviders.map((prov) => (
            <article
              key={prov.id}
              onClick={() => onSelectProvider(prov.id)}
              className="bg-white border border-[#E2E9ED] hover:border-[#0D7E78]/60 rounded-xl p-5 flex flex-col cursor-pointer transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#0B2233] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                    {prov.avatarInitials}
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B2233] leading-tight">
                      {prov.businessName}
                    </h3>
                    <p className="text-xs text-[#4A6070] mt-0.5">{prov.displayName}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#0B2233] tabular-nums shrink-0">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {prov.rating > 0 ? prov.rating.toFixed(1) : 'New'}
                </span>
              </div>
              <p className="text-sm text-[#4A6070] mt-3 line-clamp-2 leading-relaxed">
                {prov.headline}
              </p>
              <div className="mt-4 pt-3 border-t border-[#E2E9ED] flex items-center justify-between text-xs text-[#4A6070]">
                <span className="inline-flex items-center gap-1 truncate pr-2">
                  <MapPin className="w-3.5 h-3.5 text-[#0D7E78] shrink-0" />
                  {prov.serviceAreas.slice(0, 2).join(', ')}
                </span>
                <span className="font-mono font-semibold text-[#0B2233] tabular-nums whitespace-nowrap shrink-0">
                  {prov.completedJobs} jobs
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
