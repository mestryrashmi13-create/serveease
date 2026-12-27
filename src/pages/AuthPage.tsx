import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck, UserCheck, Wrench } from 'lucide-react';
import type { ProviderProfile, PublicUser } from '../../shared/types';
import { SERVICE_AREAS } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import type { AppRoute } from '../lib/router';
import { ServiceImage } from '../components/ServiceImage';

const SIDE_IMAGE = '/src/assets/images/service_electrical_1798343544351.jpg';

interface AuthPageProps {
  variant: 'login' | 'register' | 'admin';
  onNavigate: (route: AppRoute) => void;
  onAuthenticated: (
    token: string,
    user: PublicUser,
    providerProfile: ProviderProfile | null
  ) => void;
}

export function AuthPage({ variant, onNavigate, onAuthenticated }: AuthPageProps) {
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [envAdminConfigured, setEnvAdminConfigured] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [regRole, setRegRole] = useState<'customer' | 'provider'>('customer');
  const [businessName, setBusinessName] = useState('');
  const [primaryCategory, setPrimaryCategory] = useState('electrical');
  const [serviceArea, setServiceArea] = useState(SERVICE_AREAS[0]);

  useEffect(() => {
    setError(null);
    api
      .getAuthStatus()
      .then((res) => {
        setAdminConfigured(res.adminConfigured);
        setEnvAdminConfigured(res.envAdminConfigured);
      })
      .catch(() => {});
  }, [variant]);

  async function handleDemo(role: 'customer' | 'provider') {
    setError(null);
    setLoading(true);
    try {
      const res = await api.demoSession(role);
      onAuthenticated(res.token, res.user, res.providerProfile);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to start sample session.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (variant === 'login') {
        const res = await api.login(email.trim(), password);
        onAuthenticated(res.token, res.user, res.providerProfile);
      } else if (variant === 'register') {
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
          role: regRole,
          businessName: regRole === 'provider' ? businessName.trim() : undefined,
          primaryCategory: regRole === 'provider' ? primaryCategory : undefined,
          serviceArea: regRole === 'provider' ? serviceArea : undefined,
        });
        onAuthenticated(res.token, res.user, res.providerProfile);
      } else if (!adminConfigured) {
        const res = await api.setupAdmin({
          name: name.trim() || 'Platform Admin',
          email: email.trim() || 'admin@serveease.local',
          password,
        });
        setAdminConfigured(true);
        onAuthenticated(res.token, res.user, null);
      } else {
        const res = await api.login(email.trim() || 'admin@serveease.local', password);
        if (res.user.role !== 'admin') {
          setError('Those credentials do not belong to an Admin account.');
          return;
        }
        onAuthenticated(res.token, res.user, null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const title =
    variant === 'login'
      ? 'Sign in to ServeEase'
      : variant === 'register'
        ? 'Create your account'
        : adminConfigured
          ? 'Admin console sign in'
          : 'Set up admin access';

  const subtitle =
    variant === 'login'
      ? 'Access your bookings, appointment slots, reviews, or provider schedule.'
      : variant === 'register'
        ? 'Register as a customer to book services or as a provider to offer your trade.'
        : adminConfigured
          ? 'Manage provider approvals, categories, users, and customer complaints.'
          : 'Claim the one-time administrator account for this ServeEase instance.';

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F6F9FA] py-10 lg:py-16 px-6">
      <div className="max-w-[1040px] mx-auto">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7E78] hover:underline mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to home
        </button>

        <div className="bg-white border border-[#E2E9ED] rounded-2xl overflow-hidden grid lg:grid-cols-12 items-stretch">
          {/* Left visual editorial panel */}
          <div className="hidden lg:flex lg:col-span-5 relative bg-[#0B2233] text-white flex-col justify-between overflow-hidden">
            <div className="absolute inset-0">
              <ServiceImage
                src={SIDE_IMAGE}
                alt="ServeEase licensed electrician servicing a residential circuit panel"
                categorySlug="electrical"
                className="w-full h-full object-cover opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B2233] via-[#0B2233]/75 to-[#0B2233]/40" />
            </div>

            <div className="relative z-10 p-8">
              <p className="font-display text-2xl font-extrabold tracking-tight">ServeEase</p>
              <p className="text-xs text-[#CBD6DC] mt-1">Local Service Booking Platform</p>
            </div>

            <div className="relative z-10 p-8 space-y-4">
              <h2 className="font-display text-2xl font-bold leading-snug">
                One connected workspace for homeowners, specialists, and admins.
              </h2>
              <ul className="space-y-2 text-sm text-[#CBD6DC]">
                <li>· Fixed 2-hour appointment slots with zero double-booking</li>
                <li>· Clear status timeline from Requested to Completed</li>
                <li>· Transparent pay-after-service estimates</li>
              </ul>
            </div>
          </div>

          {/* Right form column */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-6">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B2233] tracking-tight">
                {title}
              </h1>
              <p className="text-sm text-[#4A6070] mt-1.5 leading-relaxed">{subtitle}</p>
            </div>

            {/* Page switcher tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6F9FA] rounded-lg border border-[#E2E9ED]">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  variant === 'login'
                    ? 'bg-white text-[#0B2233] shadow-sm'
                    : 'text-[#4A6070] hover:text-[#0B2233]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  variant === 'register'
                    ? 'bg-white text-[#0B2233] shadow-sm'
                    : 'text-[#4A6070] hover:text-[#0B2233]'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/admin-login')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  variant === 'admin'
                    ? 'bg-white text-[#0B2233] shadow-sm'
                    : 'text-[#4A6070] hover:text-[#0B2233]'
                }`}
              >
                Admin
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
                  {error}
                </div>
              )}

              {variant === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B2233] mb-1.5">
                      Choose account role
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRegRole('customer')}
                        className={`flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded-md border transition-colors ${
                          regRole === 'customer'
                            ? 'border-[#0D7E78] bg-[#EBF5F4] text-[#0B2233]'
                            : 'border-[#E2E9ED] bg-white text-[#4A6070] hover:bg-[#F6F9FA]'
                        }`}
                      >
                        <UserCheck className="w-4 h-4 shrink-0" />
                        Customer
                      </button>
                      <button
                        type="button"
                        onClick={() => setRegRole('provider')}
                        className={`flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded-md border transition-colors ${
                          regRole === 'provider'
                            ? 'border-[#0D7E78] bg-[#EBF5F4] text-[#0B2233]'
                            : 'border-[#E2E9ED] bg-white text-[#4A6070] hover:bg-[#F6F9FA]'
                        }`}
                      >
                        <Wrench className="w-4 h-4 shrink-0" />
                        Provider
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="page-auth-name"
                      className="block text-xs font-semibold text-[#0B2233] mb-1"
                    >
                      Full name
                    </label>
                    <input
                      id="page-auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Priya Sharma"
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                    />
                  </div>
                </>
              )}

              {variant === 'admin' && !adminConfigured && (
                <div>
                  <label
                    htmlFor="page-admin-name"
                    className="block text-xs font-semibold text-[#0B2233] mb-1"
                  >
                    Admin display name
                  </label>
                  <input
                    id="page-admin-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Platform Admin"
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="page-auth-email"
                  className="block text-xs font-semibold text-[#0B2233] mb-1"
                >
                  Email address
                </label>
                <input
                  id="page-auth-email"
                  type="email"
                  required={variant !== 'admin' || !envAdminConfigured}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={variant === 'admin' ? 'admin@serveease.in' : 'you@example.in'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                />
              </div>

              {variant === 'register' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="page-auth-phone"
                      className="block text-xs font-semibold text-[#0B2233] mb-1"
                    >
                      Phone number
                    </label>
                    <input
                      id="page-auth-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                    />
                  </div>
                  {regRole === 'provider' && (
                    <div>
                      <label
                        htmlFor="page-prov-biz"
                        className="block text-xs font-semibold text-[#0B2233] mb-1"
                      >
                        Business name
                      </label>
                      <input
                        id="page-prov-biz"
                        type="text"
                        required
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="Verma Electrical Care"
                        className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {variant === 'register' && regRole === 'provider' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="page-prov-cat"
                      className="block text-xs font-semibold text-[#0B2233] mb-1"
                    >
                      Primary trade
                    </label>
                    <select
                      id="page-prov-cat"
                      value={primaryCategory}
                      onChange={(e) => setPrimaryCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                    >
                      <option value="electrical">Electrical</option>
                      <option value="plumbing">Plumbing</option>
                      <option value="cleaning">Home Cleaning</option>
                      <option value="appliance">Appliance Repair</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="page-prov-area"
                      className="block text-xs font-semibold text-[#0B2233] mb-1"
                    >
                      Primary service area
                    </label>
                    <select
                      id="page-prov-area"
                      value={serviceArea}
                      onChange={(e) => setServiceArea(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                    >
                      {SERVICE_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="page-auth-password"
                  className="block text-xs font-semibold text-[#0B2233] mb-1"
                >
                  {variant === 'admin' && !adminConfigured
                    ? 'Choose admin password (min. 8 characters)'
                    : variant === 'admin' && envAdminConfigured
                      ? 'Admin passcode'
                      : 'Password'}
                </label>
                <input
                  id="page-auth-password"
                  type="password"
                  required
                  minLength={variant === 'admin' && !adminConfigured ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] disabled:opacity-60 rounded-md transition-colors"
              >
                {loading
                  ? 'Please wait...'
                  : variant === 'login'
                    ? 'Sign In'
                    : variant === 'register'
                      ? regRole === 'provider'
                        ? 'Submit Provider Application'
                        : 'Create Customer Account'
                      : adminConfigured
                        ? 'Enter Admin Console'
                        : 'Claim Admin & Sign In'}
                <ArrowRight className="w-4 h-4" />
              </button>

              {variant === 'admin' && !adminConfigured && (
                <p className="flex items-start gap-2 text-xs text-[#4A6070] bg-[#F6F9FA] border border-[#E2E9ED] rounded-md p-3">
                  <ShieldCheck className="w-4 h-4 text-[#0D7E78] shrink-0 mt-0.5" />
                  <span>
                    One-time setup hashes and stores your admin password on the server, then locks
                    additional admin claims permanently.
                  </span>
                </p>
              )}
            </form>

            {variant !== 'admin' && (
              <div className="pt-5 border-t border-[#E2E9ED] space-y-3">
                <p className="text-xs font-semibold text-[#4A6070]">
                  Or preview a sample workspace with one click
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemo('customer')}
                    className="py-2.5 px-3 text-xs font-semibold text-[#0B2233] bg-[#F6F9FA] hover:bg-[#EBF5F4] border border-[#CBD6DC] rounded-md transition-colors whitespace-nowrap"
                  >
                    Preview as Customer
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemo('provider')}
                    className="py-2.5 px-3 text-xs font-semibold text-[#0B2233] bg-[#F6F9FA] hover:bg-[#EBF5F4] border border-[#CBD6DC] rounded-md transition-colors whitespace-nowrap"
                  >
                    Preview as Provider
                  </button>
                </div>
                <p className="text-xs text-[#4A6070] pt-1">
                  {variant === 'login' ? (
                    <>
                      New to ServeEase?{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('/register')}
                        className="font-semibold text-[#0D7E78] hover:underline"
                      >
                        Create an account
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('/login')}
                        className="font-semibold text-[#0D7E78] hover:underline"
                      >
                        Sign in
                      </button>
                    </>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
