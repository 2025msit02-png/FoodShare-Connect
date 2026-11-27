import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, PackagePlus, QrCode, Trash2 } from 'lucide-react';
import { QrPassModal } from '../components/QrPassModal';
import { ResilientImage } from '../components/ResilientImage';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatShortDate, formatTimeRemaining } from '../lib/api';
import { FoodDonation, PageRoute } from '../types';

interface DonorDashboardProps {
  onNavigate: (page: PageRoute) => void;
}

export function DonorDashboard({ onNavigate }: DonorDashboardProps) {
  const { user } = useAuth();
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [loading, setLoading] = useState(true);
  const [qrDonation, setQrDonation] = useState<FoodDonation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDonations = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ donations: FoodDonation[] }>(
        `/donations?donorId=${encodeURIComponent(user._id)}`
      );
      setDonations(res.donations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your donations.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await apiRequest(`/donations/${id}`, { method: 'DELETE' });
      await loadDonations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete donation.');
    }
  };

  const totalServings = donations.reduce((s, d) => s + d.quantityServings, 0);
  const deliveredCount = donations.filter((d) => d.status === 'delivered').length;
  const urgentExpiring = donations.filter((d) => {
    const r = formatTimeRemaining(d.expiryAt);
    return !r.isExpired && r.isUrgent && d.status !== 'delivered';
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#111C16]">Donor Dashboard</h2>
          <p className="text-xs text-slate-600 mt-1">
            Submit surplus batches, track volunteer pickups, and display QR handover passes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('add-donation')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
        >
          <PackagePlus className="w-4 h-4" />
          Add Food Donation
        </button>
      </div>

      {urgentExpiring.length > 0 && (
        <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 flex items-start gap-3 text-xs text-orange-900">
          <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Expiry Window Alert: {urgentExpiring.length} batch(es) nearing safety deadline
            </p>
            <p className="mt-0.5 text-orange-800">
              {urgentExpiring.map((u) => u.foodName).join(', ')} — prioritized for rapid NGO
              matching.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Listed Donations</p>
          <p className="mt-1 text-2xl font-bold text-[#111C16] font-mono tabular-nums">
            {donations.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Servings Shared</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800 font-mono tabular-nums">
            {totalServings.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Completed Handovers</p>
          <p className="mt-1 text-2xl font-bold text-[#111C16] font-mono tabular-nums">
            {deliveredCount}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#111C16]">Donation History &amp; Status</h3>
        </div>
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading donations...</div>
        ) : donations.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#111C16]">No donations listed yet</p>
            <button
              type="button"
              onClick={() => onNavigate('add-donation')}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg cursor-pointer"
            >
              Add Your First Donation
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Food Item</th>
                  <th className="px-4 py-3 font-semibold">Quantity</th>
                  <th className="px-4 py-3 font-semibold">Expiry Window</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {donations.map((d) => {
                  const rem = formatTimeRemaining(d.expiryAt);
                  return (
                    <tr key={d._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ResilientImage
                            src={d.imageUrl}
                            alt={d.foodName}
                            className="w-11 h-11 rounded-lg object-cover shrink-0"
                          />
                          <div>
                            <p className="font-semibold text-[#111C16]">{d.foodName}</p>
                            <p className="text-slate-500">
                              {d.category} · {d.dietType === 'veg' ? 'Veg' : 'Non-Veg'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                        {d.quantityServings} servings ({d.quantityKg} kg)
                      </td>
                      <td className="px-4 py-3">
                        <p className={rem.isExpired ? 'text-red-600 font-semibold' : 'text-slate-700'}>
                          {d.status === 'delivered' ? 'Delivered' : rem.label}
                        </p>
                        <p className="text-slate-400">{formatShortDate(d.expiryAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold uppercase text-emerald-800">
                          {d.status.replace('_', ' ')}
                        </span>
                        {!d.adminVerified && d.status !== 'expired' && (
                          <p className="text-orange-600">Awaiting Admin Safety Check</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setQrDonation(d)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 rounded-md hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          QR Pass
                        </button>
                        {d.status !== 'picked_up' && d.status !== 'delivered' && (
                          <button
                            type="button"
                            onClick={() => handleDelete(d._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                            aria-label={`Delete ${d.foodName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <QrPassModal donation={qrDonation} onClose={() => setQrDonation(null)} />
    </div>
  );
}
