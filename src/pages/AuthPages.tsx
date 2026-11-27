import React, { useEffect, useState } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { getDashboardRouteForRole, useAuth } from '../context/AuthContext';
import { apiRequest, LOCATION_PRESETS } from '../lib/api';
import { PageRoute, UserRole } from '../types';

interface AuthPageProps {
  onNavigate: (page: PageRoute) => void;
}

export function LoginPage({ onNavigate }: AuthPageProps) {
  const { login, claimAdmin, enterSandboxRole } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [adminClaimed, setAdminClaimed] = useState<boolean>(true);
  const [adminMode, setAdminMode] = useState(false);
  const [adminName, setAdminName] = useState('Operations Administrator');
  const [adminEmail, setAdminEmail] = useState('admin@foodbridge.org');
  const [adminPassword, setAdminPassword] = useState('');

  useEffect(() => {
    apiRequest<{ adminClaimed: boolean; adminPasscodeConfigured: boolean }>('/auth/status')
      .then((res) => {
        setAdminClaimed(res.adminClaimed);
      })
      .catch(() => null);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await login(email, password);
      onNavigate(getDashboardRouteForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await claimAdmin({
        name: adminName,
        email: adminEmail,
        password: adminPassword,
      });
      onNavigate(getDashboardRouteForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSandbox = async (role: 'donor' | 'volunteer' | 'ngo') => {
    setError(null);
    setLoading(true);
    try {
      const user = await enterSandboxRole(role);
      onNavigate(getDashboardRouteForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to enter sandbox role.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F8FAF8] min-h-[calc(100vh-4rem)] py-12 px-4 sm:px-6 flex items-center justify-center">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
        {/* Standard Sign In / First-Run Admin Claim */}
        <div className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-[#111C16]">
                {adminMode ? 'Claim Initial Admin Access' : 'Sign in to FoodBridge'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {adminMode
                  ? 'Set the first administrator password to lock and manage the system.'
                  : 'Enter your registered credentials to open your dashboard.'}
              </p>
            </div>
            {!adminClaimed && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setAdminMode((prev) => !prev);
                }}
                className="px-3 py-1.5 text-xs font-medium border border-orange-200 text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {adminMode ? 'Standard Login' : 'Setup Admin'}
              </button>
            )}
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {adminMode ? (
            <form onSubmit={handleAdminClaim} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admin Name</label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admin Email</label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Choose Admin Password (6+ characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter secure password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {loading ? 'Securing Admin Account...' : 'Claim & Open Admin Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@organization.org"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-600">New donor, volunteer, or NGO?</span>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-900 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Create Account
            </button>
          </div>
        </div>

        {/* Instant Sandbox Role Explorer (Non-Admin Only) */}
        <div className="md:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-800">
              <ShieldCheck className="w-5 h-5" />
              <h2 className="text-base font-bold text-[#111C16]">Instant Role Preview</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Test the live workflows for Food Donors, Volunteer Couriers, or verified NGOs without
              creating a new account first.
            </p>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSandbox('donor')}
                className="w-full text-left px-4 py-3 rounded-lg border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/40 transition-colors cursor-pointer"
              >
                <p className="text-sm font-semibold text-[#111C16]">Enter as Food Donor</p>
                <p className="text-xs text-slate-500">Grand Saffron Hospitality · Donate &amp; QR Passes</p>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSandbox('volunteer')}
                className="w-full text-left px-4 py-3 rounded-lg border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/40 transition-colors cursor-pointer"
              >
                <p className="text-sm font-semibold text-[#111C16]">Enter as Volunteer Courier</p>
                <p className="text-xs text-slate-500">Marcus Chen · Accept Pickups &amp; QR Scan</p>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSandbox('ngo')}
                className="w-full text-left px-4 py-3 rounded-lg border border-slate-200 hover:border-orange-600 hover:bg-orange-50/40 transition-colors cursor-pointer"
              >
                <p className="text-sm font-semibold text-[#111C16]">Enter as Verified NGO</p>
                <p className="text-xs text-slate-500">St. Jude Dining Hall · Request &amp; Confirm Food</p>
              </button>
            </div>
          </div>

          {!adminClaimed && (
            <div className="mt-6 pt-4 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                First-time setup: Click <span className="font-semibold text-orange-700">Setup Admin</span> to
                claim administrator credentials.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RegisterPage({ onNavigate }: AuthPageProps) {
  const { register } = useAuth();
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('donor');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [presetIdx, setPresetIdx] = useState(0);
  const [address, setAddress] = useState(LOCATION_PRESETS[0].address);
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [capacityMeals, setCapacityMeals] = useState('150');
  const [beneficiaryType, setBeneficiaryType] = useState('Community Kitchen & Shelters');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePresetChange = (idx: number) => {
    setPresetIdx(idx);
    setAddress(LOCATION_PRESETS[idx].address);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const loc = LOCATION_PRESETS[presetIdx];
    try {
      const user = await register({
        role,
        name,
        email,
        password,
        phone,
        organizationName,
        address,
        city: loc.city,
        lat: loc.lat,
        lng: loc.lng,
        registrationNumber,
        capacityMeals: Number(capacityMeals),
        beneficiaryType,
      });
      onNavigate(getDashboardRouteForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F8FAF8] min-h-[calc(100vh-4rem)] py-12 px-4 sm:px-6 flex items-center justify-center">
      <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[#111C16]">Create a FoodBridge Account</h1>
          <p className="text-xs text-slate-500 mt-1">
            Register as a Food Donor, Volunteer Courier, or NGO Receiver.
          </p>
        </div>

        {/* Role Selector */}
        <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg mb-6">
          {(
            [
              { id: 'donor', label: 'Food Donor' },
              { id: 'volunteer', label: 'Volunteer' },
              { id: 'ngo', label: 'NGO / Receiver' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRole(r.id)}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                role === r.id
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-[#111C16]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (415) 555-0190"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.org"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password (6+ chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {role === 'ngo'
                ? 'NGO / Shelter Name'
                : role === 'donor'
                ? 'Restaurant / Hotel / Organization Name'
                : 'Team / Affiliation (Optional)'}
            </label>
            <input
              type="text"
              required={role === 'ngo' || role === 'donor'}
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              placeholder={
                role === 'ngo'
                  ? 'e.g. Hope Community Shelter'
                  : role === 'donor'
                  ? 'e.g. Bayview Banquet Hall'
                  : 'Independent Volunteer'
              }
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Operating Zone (Map Coordinates)
              </label>
              <select
                value={presetIdx}
                onChange={(e) => handlePresetChange(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {LOCATION_PRESETS.map((p, idx) => (
                  <option key={p.label} value={idx}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Street Address</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          {role === 'ngo' && (
            <div className="p-4 rounded-xl bg-orange-50/60 border border-orange-200 space-y-4">
              <p className="text-xs font-semibold text-orange-800">
                NGO Verification Details (Reviewed by Admin before food requests)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Reg. Number
                  </label>
                  <input
                    type="text"
                    required
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    placeholder="NGO-2026-102"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Daily Meal Capacity
                  </label>
                  <input
                    type="number"
                    min={10}
                    required
                    value={capacityMeals}
                    onChange={(e) => setCapacityMeals(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Beneficiary Group
                  </label>
                  <input
                    type="text"
                    required
                    value={beneficiaryType}
                    onChange={(e) => setBeneficiaryType(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {loading ? 'Creating Account...' : 'Register & Continue'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-200 text-center text-xs text-slate-600">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="font-semibold text-emerald-800 hover:underline cursor-pointer"
          >
            Sign In here
          </button>
        </div>
      </div>
    </div>
  );
}
