import { useEffect, useState } from 'react';
import { Search, Star, ArrowRight, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { EnrichedService } from '../../shared/types';
import { formatCurrency } from '../../shared/types';
import type { CategoryWithCount } from '../lib/api';
import { api } from '../lib/api';
import { ServiceImage } from '../components/ServiceImage';

interface ServicesPageProps {
  categories: CategoryWithCount[];
  areas: string[];
  onSelectService: (service: EnrichedService) => void;
}

export function ServicesPage({ categories, areas, onSelectService }: ServicesPageProps) {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [area, setArea] = useState('all');
  const [sort, setSort] = useState('recommended');
  const [page, setPage] = useState(1);

  const [services, setServices] = useState<EnrichedService[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 6, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(searchInput.trim());
      setPage(1);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getServices({ q: query, category, area, sort, page, limit: 6 })
      .then((res) => {
        setServices(res.services);
        setPagination(res.pagination);
      })
      .catch(() => setError('Unable to load services right now. Please retry.'))
      .finally(() => setLoading(false));
  }, [query, category, area, sort, page]);

  function resetFilters() {
    setSearchInput('');
    setQuery('');
    setCategory('all');
    setArea('all');
    setSort('recommended');
    setPage(1);
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] max-w-[1200px] mx-auto px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E9ED] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#0D7E78]">Service directory</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B2233] tracking-tight mt-1">
            Browse local services
          </h1>
          <p className="text-sm text-[#4A6070] mt-2 max-w-xl">
            Filter by trade, neighborhood, and pricing. Pick any listing to check live 2-hour slot
            availability and book with pay-after-service transparency.
          </p>
        </div>
        <p className="text-sm text-[#4A6070] tabular-nums shrink-0">
          Showing {services.length} of {pagination.total} listings
        </p>
      </div>

      {/* Filters */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4A6070] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by service, issue, specialist, or neighborhood..."
              aria-label="Search services"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#CBD6DC] rounded-md text-[#0B2233] placeholder:text-[#6B808F] focus:border-[#0D7E78] focus:outline-none"
            />
          </div>

          <select
            value={area}
            onChange={(e) => {
              setArea(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by service area"
            className="px-3.5 py-2.5 text-sm bg-white border border-[#CBD6DC] rounded-md text-[#0B2233] focus:border-[#0D7E78] focus:outline-none min-w-[170px]"
          >
            <option value="all">All areas</option>
            {areas.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Sort services"
            className="px-3.5 py-2.5 text-sm bg-white border border-[#CBD6DC] rounded-md text-[#0B2233] focus:border-[#0D7E78] focus:outline-none min-w-[180px]"
          >
            <option value="recommended">Most booked</option>
            <option value="rating">Highest rated</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setPage(1);
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
              category === 'all'
                ? 'bg-[#0B2233] text-white border-[#0B2233]'
                : 'bg-white text-[#4A6070] border-[#E2E9ED] hover:text-[#0B2233] hover:border-[#CBD6DC]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.slug);
                setPage(1);
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                category === cat.slug
                  ? 'bg-[#0B2233] text-white border-[#0B2233]'
                  : 'bg-white text-[#4A6070] border-[#E2E9ED] hover:text-[#0B2233] hover:border-[#CBD6DC]'
              }`}
            >
              {cat.name}
            </button>
          ))}
          {(query || category !== 'all' || area !== 'all' || sort !== 'recommended') && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto px-3 py-2 text-xs font-semibold text-[#0D7E78] hover:underline whitespace-nowrap"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white border border-[#E2E9ED] rounded-xl overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-[#EBF0F2]" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-1/3 bg-[#EBF0F2] rounded" />
                <div className="h-5 w-4/5 bg-[#EBF0F2] rounded" />
                <div className="h-4 w-full bg-[#EBF0F2] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[#0B2233]">{error}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0D7E78] rounded-md"
          >
            Reload listings
          </button>
        </div>
      ) : services.length === 0 ? (
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-12 text-center space-y-3">
          <h2 className="font-display text-lg font-bold text-[#0B2233]">
            No matching services found
          </h2>
          <p className="text-sm text-[#4A6070] max-w-md mx-auto">
            Try clearing a filter or searching for another trade or neighborhood.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B2233] hover:bg-[#0D7E78] rounded-md transition-colors"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((srv) => (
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
                    <span className="truncate">{srv.providerAreas[0]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0B2233] tabular-nums shrink-0">
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                      {srv.providerRating > 0 ? srv.providerRating.toFixed(1) : 'New'}
                    </span>
                  </div>

                  <h2 className="font-display text-base font-bold text-[#0B2233] mt-2 leading-snug group-hover:text-[#0D7E78] transition-colors">
                    {srv.title}
                  </h2>
                  <p className="text-sm text-[#4A6070] mt-1.5 line-clamp-2 leading-relaxed">
                    {srv.description}
                  </p>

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
                    <span className="text-xs font-semibold text-[#0B2233] group-hover:text-[#0D7E78] inline-flex items-center gap-1 whitespace-nowrap">
                      Choose slot
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-[#E2E9ED]">
              <p className="text-xs text-[#4A6070] tabular-nums">
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} services
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#0B2233] bg-white border border-[#CBD6DC] rounded-md hover:bg-[#F6F9FA] disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#0B2233] bg-white border border-[#CBD6DC] rounded-md hover:bg-[#F6F9FA] disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
