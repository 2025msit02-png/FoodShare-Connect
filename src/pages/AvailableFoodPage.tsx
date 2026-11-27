import React, { useCallback, useEffect, useState } from 'react';
import { Clock, MapPin, Search, ShieldCheck, Utensils } from 'lucide-react';
import { FoodBridgeMap, MapMarkerPoint } from '../components/FoodBridgeMap';
import { ResilientImage } from '../components/ResilientImage';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatTimeRemaining } from '../lib/api';
import { FoodDonation, PageRoute } from '../types';

interface AvailableFoodPageProps {
  onNavigate: (page: PageRoute) => void;
}

const CATEGORIES = [
  'all',
  'Cooked Meals',
  'Bakery & Bread',
  'Fresh Produce',
  'Packaged Staples',
  'Dairy & Beverages',
];

export function AvailableFoodPage({ onNavigate }: AvailableFoodPageProps) {
  const { user, ngo } = useAuth();
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [dietType, setDietType] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');

  // Request modal state
  const [selectedDonation, setSelectedDonation] = useState<FoodDonation | null>(null);
  const [reqServings, setReqServings] = useState('');
  const [beneficiaries, setBeneficiaries] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'high' | 'critical'>('high');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadDonations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ status: 'available' });
      if (category !== 'all') params.set('category', category);
      if (dietType !== 'all') params.set('dietType', dietType);
      if (search.trim()) params.set('search', search.trim());
      if (user?.location) {
        params.set('lat', String(user.location.lat));
        params.set('lng', String(user.location.lng));
      }
      const res = await apiRequest<{ donations: FoodDonation[] }>(
        `/donations?${params.toString()}`
      );
      setDonations(res.donations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load available food.');
    } finally {
      setLoading(false);
    }
  }, [category, dietType, search, user?.location]);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  const openRequestModal = (d: FoodDonation) => {
    if (!user) {
      onNavigate('login');
      return;
    }
    setSelectedDonation(d);
    setReqServings(String(d.quantityServings));
    setBeneficiaries(String(Math.min(d.quantityServings, ngo?.capacityMeals || 80)));
    setUrgency(d.priorityLevel === 'urgent' ? 'critical' : 'high');
    setNotes('');
    setActionMsg(null);
  };

  const submitFoodRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDonation) return;
    setSubmitting(true);
    setActionMsg(null);
    try {
      await apiRequest('/requests', {
        method: 'POST',
        body: JSON.stringify({
          donationId: selectedDonation._id,
          requestedServings: Number(reqServings),
          beneficiariesCount: Number(beneficiaries),
          urgency,
          notes,
        }),
      });
      setSelectedDonation(null);
      setActionMsg('Food collection request submitted. Admins can now dispatch a volunteer.');
      await loadDonations();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const mapMarkers: MapMarkerPoint[] = donations.map((d) => ({
    id: d._id,
    lat: d.location.lat,
    lng: d.location.lng,
    title: d.foodName,
    subtitle: `${d.quantityServings} servings · ${d.donorOrg}`,
    kind: 'donor',
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111C16]">
            Available Surplus Food
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ranked by expiry priority and proximity. Expired batches are automatically blocked.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white text-[#111C16] shadow-sm'
                : 'text-slate-600 hover:text-[#111C16]'
            }`}
          >
            Grid View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'map'
                ? 'bg-white text-[#111C16] shadow-sm'
                : 'text-slate-600 hover:text-[#111C16]'
            }`}
          >
            Map View
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search food name, kitchen, or street..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700"
            aria-label="Filter by food category"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'All Categories' : c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all', label: 'All Diets' },
              { id: 'veg', label: 'Vegetarian' },
              { id: 'non-veg', label: 'Non-Veg' },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDietType(d.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  dietType === d.id
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 hover:text-[#111C16]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          {actionMsg}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-80 rounded-xl border border-slate-200 bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      ) : donations.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <Utensils className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-base font-semibold text-[#111C16]">
            No matching surplus food listings
          </p>
          <p className="text-xs text-slate-500">
            Adjust your category or diet filter, or check back shortly for new kitchen uploads.
          </p>
        </div>
      ) : viewMode === 'map' ? (
        <FoodBridgeMap markers={mapMarkers} heightClass="h-[460px]" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {donations.map((d) => {
            const rem = formatTimeRemaining(d.expiryAt);
            const canRequest = user?.role === 'ngo' || !user;
            return (
              <article
                key={d._id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="h-48 bg-slate-100 overflow-hidden relative">
                  <ResilientImage
                    src={d.imageUrl}
                    alt={d.foodName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {d.category} · {d.dietType === 'veg' ? 'Veg' : 'Non-Veg'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          rem.isUrgent ? 'text-orange-600' : 'text-emerald-800'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {rem.label}
                      </span>
                    </div>

                    <h2 className="mt-1.5 text-base font-bold text-[#111C16] leading-snug">
                      {d.foodName}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">{d.donorOrg}</p>

                    <div className="mt-3 flex items-start gap-1.5 text-xs text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                      <span>
                        {d.pickupAddress}
                        {d.distanceKm !== undefined ? ` (${d.distanceKm} km)` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#111C16] tabular-nums">
                        {d.quantityServings} servings · {d.quantityKg} kg
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                        {d.adminVerified ? 'Admin Verified' : 'Awaiting Review'}
                      </span>
                    </div>

                    {canRequest && (
                      <button
                        type="button"
                        disabled={!d.adminVerified || rem.isExpired}
                        onClick={() => openRequestModal(d)}
                        className="w-full py-2 px-4 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                      >
                        {!user
                          ? 'Sign In as NGO to Request'
                          : d.adminVerified
                          ? 'Request This Food'
                          : 'Pending Admin Safety Approval'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Request Modal */}
      {selectedDonation && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#111C16]">Request Food Collection</h3>
            <p className="text-xs text-slate-600">
              {selectedDonation.foodName} ({selectedDonation.quantityServings} servings available)
            </p>
            {actionMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {actionMsg}
              </div>
            )}
            <form onSubmit={submitFoodRequest} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Servings Needed
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedDonation.quantityServings}
                    required
                    value={reqServings}
                    onChange={(e) => setReqServings(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Beneficiaries Count
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={beneficiaries}
                    onChange={(e) => setBeneficiaries(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Urgency</label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as 'normal' | 'high' | 'critical')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="critical">Critical (Immediate meal service)</option>
                  <option value="high">High (Same-day distribution)</option>
                  <option value="normal">Normal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Receiving Bay Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Gate contact or cold-storage instructions..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedDonation(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Confirm Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
