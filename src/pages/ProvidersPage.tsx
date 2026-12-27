import { useEffect, useState } from 'react';
import { Search, Star, MapPin, ShieldCheck, ArrowRight } from 'lucide-react';
import type { CategoryWithCount, ProviderDirectoryItem } from '../lib/api';
import { api } from '../lib/api';
import { formatCurrency } from '../../shared/types';

interface ProvidersPageProps {
  categories: CategoryWithCount[];
  areas: string[];
  onSelectProvider: (providerId: string) => void;
}

export function ProvidersPage({ categories, areas, onSelectProvider }: ProvidersPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [area, setArea] = useState('all');
  const [providers, setProviders] = useState<ProviderDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      api
        .getProviders({
          q: query.trim() || undefined,
          category: category === 'all' ? undefined : category,
          area: area === 'all' ? undefined : area,
        })
        .then((res) => setProviders(res.providers))
        .catch(() => setProviders([]))
        .finally(() => setLoading(false));
    }, 150);
    return () => clearTimeout(timer);
  }, [query, category, area]);

  return (
    <main className="min-h-[calc(100vh-4rem)] max-w-[1200px] mx-auto px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E9ED] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#0D7E78] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin-verified directory
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B2233] tracking-tight mt-1">
            Local service providers
          </h1>
          <p className="text-sm text-[#4A6070] mt-2 max-w-xl">
            Every provider listed here is reviewed by an administrator before accepting appointments.
            Select any specialist to view pricing, availability, and verified reviews.
          </p>
        </div>
        <p className="text-sm text-[#4A6070] tabular-nums shrink-0">
          {providers.length} approved specialists
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#4A6070] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search providers by name, trade, or neighborhood..."
            aria-label="Search providers"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#CBD6DC] rounded-md text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by trade"
          className="px-3.5 py-2.5 text-sm bg-white border border-[#CBD6DC] rounded-md text-[#0B2233] min-w-[170px]"
        >
          <option value="all">All trades</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={area}
          onChange={(e) => setArea(e.target.value)}
          aria-label="Filter by area"
          className="px-3.5 py-2.5 text-sm bg-white border border-[#CBD6DC] rounded-md text-[#0B2233] min-w-[170px]"
        >
          <option value="all">All areas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-56 bg-white border border-[#E2E9ED] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : providers.length === 0 ? (
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-lg font-bold text-[#0B2233]">No matching providers</p>
          <p className="text-sm text-[#4A6070]">Try selecting another trade or neighborhood.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
              setArea('all');
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2233] rounded-md"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {providers.map((prov) => (
            <article
              key={prov.id}
              onClick={() => onSelectProvider(prov.id)}
              className="group bg-white border border-[#E2E9ED] hover:border-[#0D7E78]/60 rounded-xl p-6 flex flex-col cursor-pointer transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-[#0B2233] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                    {prov.avatarInitials}
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B2233] group-hover:text-[#0D7E78] transition-colors leading-tight">
                      {prov.businessName}
                    </h2>
                    <p className="text-xs text-[#4A6070] mt-0.5">{prov.displayName}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#0B2233] tabular-nums shrink-0">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {prov.rating > 0 ? prov.rating.toFixed(1) : 'New'}
                </span>
              </div>

              <p className="text-sm text-[#4A6070] mt-4 line-clamp-2 leading-relaxed">
                {prov.headline}
              </p>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A6070] mt-3 tabular-nums">
                <span className="capitalize font-medium text-[#0B2233]">
                  {prov.categories.join(', ')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{prov.yearsExperience} yrs exp</span>
                <span aria-hidden="true">·</span>
                <span>{prov.serviceCount} services</span>
                <span aria-hidden="true">·</span>
                <span>Visit from {formatCurrency(prov.baseVisitFee)}</span>
              </div>

              <div className="mt-auto pt-4 mt-5 border-t border-[#E2E9ED] flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-[#4A6070] truncate pr-2">
                  <MapPin className="w-3.5 h-3.5 text-[#0D7E78] shrink-0" />
                  {prov.serviceAreas.slice(0, 2).join(', ')}
                  {prov.serviceAreas.length > 2 ? ` +${prov.serviceAreas.length - 2}` : ''}
                </span>
                <span className="font-semibold text-[#0B2233] group-hover:text-[#0D7E78] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                  View profile
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
