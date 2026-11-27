import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, MapPin, ShieldCheck, Truck, Users } from 'lucide-react';
import { apiRequest, formatTimeRemaining } from '../lib/api';
import { FoodDonation, PageRoute, PublicStats } from '../types';
import { ResilientImage } from '../components/ResilientImage';

interface HomePageProps {
  onNavigate: (page: PageRoute) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [donations, setDonations] = useState<FoodDonation[]>([]);

  useEffect(() => {
    apiRequest<PublicStats>('/stats/public')
      .then(setStats)
      .catch(() => null);
    apiRequest<{ donations: FoodDonation[] }>('/donations?status=available')
      .then((res) => setDonations(res.donations.slice(0, 3)))
      .catch(() => null);
  }, []);

  return (
    <div className="bg-white">
      {/* Hero Section: Balanced 2-Column Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-12 lg:pt-16 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-emerald-800">
              Smart Food Collection &amp; Donation Network
            </p>
            <h1
              className="font-bold tracking-tight text-[#111C16] leading-[1.08]"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                textWrap: 'balance',
              }}
            >
              Bridge surplus meals from kitchens to communities in hours.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              FoodBridge connects restaurants, hotels, wedding halls, and bakeries with verified
              NGOs and local volunteers using real-time expiry tracking, distance matching, and QR
              handover verification.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Join FoodBridge
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('available-food')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#111C16] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Browse Available Food
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-2xl overflow-hidden border border-slate-200">
              <ResilientImage
                src="/src/assets/images/hero_foodbridge_rescue_1795770352111.jpg"
                alt="Food rescue volunteers packing sealed meal trays and organic produce"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6">
                <p className="text-white text-sm font-medium">
                  Every batch passes a 4-point food hygiene check and time-stamped expiry lock before
                  dispatch.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Impact Strip Below Hero */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-[#F8FAF8] divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-slate-500">Total Meals Rescued</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#111C16] tabular-nums font-mono">
              {stats ? stats.totalMealsRescued.toLocaleString() : '—'}
            </p>
            <p className="mt-1 text-xs text-emerald-800">Verified NGO handovers</p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-slate-500">Surplus Food Saved</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#111C16] tabular-nums font-mono">
              {stats ? `${stats.totalKgSaved.toLocaleString()} kg` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">Diverted from landfill</p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-slate-500">CO₂ Emissions Prevented</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#111C16] tabular-nums font-mono">
              {stats ? `${stats.co2PreventedKg.toLocaleString()} kg` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">2.5 kg CO₂e per kg food</p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-slate-500">Active Food Listings</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-orange-600 tabular-nums font-mono">
              {stats ? stats.activeDonationsCount : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Across {stats?.approvedNgos ?? 0} verified NGOs
            </p>
          </div>
        </div>
      </section>

      {/* Core Capabilities: Asymmetric Editorial Bento */}
      <section className="border-t border-slate-200 bg-[#F8FAF8] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111C16]">
              Designed for safe, rapid surplus recovery
            </h2>
            <p className="mt-2 text-slate-600">
              Automated safety enforcement and geospatial routing ensure edible food reaches
              community kitchens before freshness windows close.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  01. Zero-Expiry Safety Gate
                </p>
                <h3 className="mt-2 text-xl font-bold text-[#111C16]">
                  Automated expiry locks and 4-point donor hygiene verification
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-xl">
                  Every listing requires sealed packaging, temperature confirmation, and a safe
                  consumption deadline. Donations approaching 4 hours remaining are escalated to
                  urgent priority, and expired batches are automatically blocked from requests or
                  dispatch.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Admin safety sign-off</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-orange-600 shrink-0" />
                  <span>Live countdown alerts</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>QR chain of custody</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-orange-600">
                  02. Proximity Dispatch
                </p>
                <h3 className="mt-2 text-xl font-bold text-[#111C16]">
                  Nearest-volunteer matching
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Haversine distance scoring pairs each approved NGO request with the closest
                  available volunteer courier and plots donor-to-receiver routes on OpenStreetMap.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tracking')}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:text-emerald-900 cursor-pointer"
              >
                Open Live Route Map
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Live Available Food Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111C16]">
              Available food listings right now
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Verified surplus batches ready for NGO request and volunteer pickup.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('available-food')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:text-emerald-900 cursor-pointer"
          >
            View all listings
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {donations.length === 0 ? (
          <div className="border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            No active surplus batches at this moment. Donors can submit a listing in under two
            minutes.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {donations.map((d) => {
              const rem = formatTimeRemaining(d.expiryAt);
              return (
                <article
                  key={d._id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="h-48 overflow-hidden bg-slate-100">
                    <ResilientImage
                      src={d.imageUrl}
                      alt={d.foodName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <p className="text-xs text-slate-500">
                        {d.category} · {d.dietType === 'veg' ? 'Vegetarian' : 'Non-Veg'} ·{' '}
                        <span className={rem.isUrgent ? 'text-orange-600 font-semibold' : ''}>
                          {rem.label}
                        </span>
                      </p>
                      <h3 className="mt-1.5 text-base font-bold text-[#111C16] leading-snug">
                        {d.foodName}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">{d.donorOrg}</p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#111C16] tabular-nums">
                        {d.quantityServings} servings ({d.quantityKg} kg)
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                        {d.location.city}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Role Portals Section */}
      <section className="border-t border-slate-200 bg-[#F8FAF8] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111C16]">
              Four dedicated operational dashboards
            </h2>
            <p className="mt-2 text-slate-600">
              Role-scoped permissions keep food safety, NGO verification, and courier routing
              accountable at every step.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                title: 'Food Donor',
                desc: 'Restaurants, hotels, and event halls list surplus meals, hygiene checks, and print QR passes.',
                icon: <CheckCircle2 className="w-5 h-5 text-emerald-700" />,
              },
              {
                title: 'NGO / Receiver',
                desc: 'Verified shelters browse nearby batches, request servings by beneficiary count, and confirm receipt.',
                icon: <Users className="w-5 h-5 text-orange-600" />,
              },
              {
                title: 'Volunteer Courier',
                desc: 'Accept nearest pickup dispatches, scan QR codes, upload delivery proof, and track completed runs.',
                icon: <Truck className="w-5 h-5 text-emerald-700" />,
              },
              {
                title: 'Administrator',
                desc: 'Verify NGOs, inspect food safety, trigger auto-volunteer matching, and export daily/monthly reports.',
                icon: <ShieldCheck className="w-5 h-5 text-orange-600" />,
              },
            ].map((role) => (
              <div
                key={role.title}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="mb-3">{role.icon}</div>
                  <h3 className="text-base font-bold text-[#111C16]">{role.title}</h3>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">{role.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="mt-5 text-left text-xs font-semibold text-emerald-800 hover:text-emerald-900 cursor-pointer"
                >
                  Access Portal &rarr;
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
