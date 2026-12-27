import { ArrowRight, ShieldCheck, CalendarCheck, CheckCircle2 } from 'lucide-react';
import type { AppRoute } from '../lib/router';

interface HowItWorksPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function HowItWorksPage({ onNavigate }: HowItWorksPageProps) {
  return (
    <main className="min-h-[calc(100vh-4rem)]">
      {/* Header Band */}
      <section className="bg-[#0B2233] text-white py-16">
        <div className="max-w-[1200px] mx-auto px-6 space-y-4">
          <p className="text-xs font-semibold tracking-wider text-[#5EC2BC] uppercase">
            How ServeEase works
          </p>
          <h1
            className="font-display text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl"
            style={{ textWrap: 'balance' }}
          >
            Three roles connected by conflict-free scheduling and transparent status tracking.
          </h1>
          <p className="text-base text-[#CBD6DC] max-w-2xl leading-relaxed">
            Every booking moves through a verified lifecycle with one service per appointment,
            fixed 2-hour windows, and Pay after service billing.
          </p>
        </div>
      </section>

      {/* Three Roles */}
      <section className="max-w-[1200px] mx-auto px-6 py-16 space-y-12">
        <div className="grid md:grid-cols-3 gap-6">
          <article className="bg-white border border-[#E2E9ED] rounded-xl p-6 space-y-3 flex flex-col">
            <p className="font-mono text-sm font-semibold text-[#0D7E78]">01</p>
            <h2 className="font-display text-xl font-bold text-[#0B2233]">Customer</h2>
            <p className="text-sm text-[#4A6070] leading-relaxed">
              Search services by trade or neighborhood, compare approved providers, request a fixed
              2-hour slot, monitor status history, cancel before work starts, and publish one review
              after completion.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="mt-auto pt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7E78] hover:underline"
            >
              Browse services
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>

          <article className="bg-white border border-[#E2E9ED] rounded-xl p-6 space-y-3 flex flex-col">
            <p className="font-mono text-sm font-semibold text-[#0D7E78]">02</p>
            <h2 className="font-display text-xl font-bold text-[#0B2233]">Service Provider</h2>
            <p className="text-sm text-[#4A6070] leading-relaxed">
              Manage your service catalog, pricing, coverage areas, and active working slots. Accept
              or reject incoming requests with automatic overlap protection, then advance confirmed
              jobs from In Progress to Completed.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="mt-auto pt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7E78] hover:underline"
            >
              Register as a provider
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>

          <article className="bg-white border border-[#E2E9ED] rounded-xl p-6 space-y-3 flex flex-col">
            <p className="font-mono text-sm font-semibold text-[#0D7E78]">03</p>
            <h2 className="font-display text-xl font-bold text-[#0B2233]">Admin</h2>
            <p className="text-sm text-[#4A6070] leading-relaxed">
              Review and approve new provider applications, manage user accounts and categories,
              monitor platform-wide bookings, and resolve customer complaints with documented
              resolution notes.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/admin-login')}
              className="mt-auto pt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7E78] hover:underline"
            >
              Open admin sign in
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>
        </div>

        {/* Lifecycle & Rules */}
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-8 space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#0B2233]">
            Booking lifecycle & conflict rules
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 text-sm font-semibold text-[#0B2233]">
            <span className="px-3.5 py-2 bg-[#F6F9FA] border border-[#E2E9ED] rounded-md">
              Requested
            </span>
            <ArrowRight className="w-4 h-4 text-[#0D7E78]" />
            <span className="px-3.5 py-2 bg-[#EBF5F4] border border-[#0D7E78]/30 rounded-md">
              Accepted
            </span>
            <ArrowRight className="w-4 h-4 text-[#0D7E78]" />
            <span className="px-3.5 py-2 bg-[#F6F9FA] border border-[#E2E9ED] rounded-md">
              In Progress
            </span>
            <ArrowRight className="w-4 h-4 text-[#0D7E78]" />
            <span className="px-3.5 py-2 bg-[#0B2233] text-white rounded-md">Completed</span>
          </div>

          <div className="grid md:grid-cols-3 gap-6 pt-4 border-t border-[#E2E9ED]">
            <div className="space-y-2">
              <CalendarCheck className="w-5 h-5 text-[#0D7E78]" />
              <h3 className="font-display text-sm font-bold text-[#0B2233]">
                No double-booked slots
              </h3>
              <p className="text-sm text-[#4A6070] leading-relaxed">
                Multiple customers may request an open slot, but accepting one runs inside a server
                lock that automatically rejects overlapping acceptances.
              </p>
            </div>
            <div className="space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#0D7E78]" />
              <h3 className="font-display text-sm font-bold text-[#0B2233]">
                Role-enforced transitions
              </h3>
              <p className="text-sm text-[#4A6070] leading-relaxed">
                Customers can cancel Requested or Accepted bookings; only the assigned provider can
                Accept, Reject, Start Work, or Mark Completed.
              </p>
            </div>
            <div className="space-y-2">
              <CheckCircle2 className="w-5 h-5 text-[#0D7E78]" />
              <h3 className="font-display text-sm font-bold text-[#0B2233]">
                Verified reviews & updates
              </h3>
              <p className="text-sm text-[#4A6070] leading-relaxed">
                Each Completed booking allows exactly one review from its customer, and every state
                change sends an in-app notification to the other party.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
