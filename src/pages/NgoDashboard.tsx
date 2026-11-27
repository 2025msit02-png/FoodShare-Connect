import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Search, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatShortDate } from '../lib/api';
import { FoodRequest, PageRoute } from '../types';

interface NgoDashboardProps {
  onNavigate: (page: PageRoute) => void;
}

export function NgoDashboard({ onNavigate }: NgoDashboardProps) {
  const { ngo } = useAuth();
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ requests: FoodRequest[] }>('/requests');
      setRequests(res.requests);
    } catch (err) {
      setBanner({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to load NGO requests.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const confirmReceived = async (deliveryId: string) => {
    setBanner(null);
    try {
      await apiRequest(`/deliveries/${deliveryId}/confirm-ngo`, {
        method: 'POST',
      });
      setBanner({
        kind: 'ok',
        text: 'Delivery receipt confirmed! Waste-reduction metrics have been updated.',
      });
      await loadRequests();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Confirmation failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#111C16]">NGO / Receiver Dashboard</h2>
          <p className="text-xs text-slate-600 mt-1">
            {ngo?.organizationName || 'Organization Portal'} · Browse verified surplus food and
            confirm deliveries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('available-food')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
        >
          <Search className="w-4 h-4" />
          Browse Available Food
        </button>
      </div>

      {/* NGO Verification Notice */}
      {ngo && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 text-xs ${
            ngo.verificationStatus === 'approved'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : ngo.verificationStatus === 'rejected'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-orange-50 border-orange-200 text-orange-900'
          }`}
        >
          {ngo.verificationStatus === 'approved' ? (
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-semibold">
              Verification Status: {ngo.verificationStatus.toUpperCase()} ({ngo.registrationNumber})
            </p>
            <p className="mt-0.5">
              {ngo.verificationStatus === 'approved'
                ? `Capacity: ${ngo.capacityMeals} meals/day · Serving: ${ngo.beneficiaryType}`
                : ngo.verificationStatus === 'rejected'
                ? `Rejected: ${ngo.rejectionReason || 'Contact administrator for details.'}`
                : 'Your NGO registration is awaiting administrator review before new food requests can be placed.'}
            </p>
          </div>
        </div>
      )}

      {banner && (
        <div
          className={`p-3.5 rounded-lg border text-xs ${
            banner.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Requests & Deliveries Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#111C16]">
            Requested &amp; Assigned Food Deliveries
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('tracking')}
            className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
          >
            Open Map Tracker &rarr;
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading requests...</div>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#111C16]">No food requests submitted yet</p>
            <button
              type="button"
              onClick={() => onNavigate('available-food')}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg cursor-pointer"
            >
              Find Nearby Food Donations
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Food Item</th>
                  <th className="px-4 py-3 font-semibold">Servings / Beneficiaries</th>
                  <th className="px-4 py-3 font-semibold">Delivery Status</th>
                  <th className="px-4 py-3 font-semibold">Requested</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => {
                  const canConfirm = r.delivery && !r.delivery.ngoConfirmed;
                  return (
                    <tr key={r._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111C16]">
                          {r.donation?.foodName || r.donationId}
                        </p>
                        <p className="text-slate-500">{r.donation?.donorOrg}</p>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                        {r.requestedServings} servings · {r.beneficiariesCount} people
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold uppercase text-emerald-800">
                          {r.status}
                        </span>
                        {r.assignment && (
                          <p className="text-slate-500">
                            Courier: {r.assignment.volunteerName} ({r.assignment.status.replace('_', ' ')})
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatShortDate(r.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {r.delivery?.ngoConfirmed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Confirmed
                          </span>
                        ) : canConfirm ? (
                          <button
                            type="button"
                            onClick={() => confirmReceived(r.delivery!._id)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg cursor-pointer"
                          >
                            Confirm Food Received
                          </button>
                        ) : (
                          <span className="text-slate-400">Awaiting dispatch</span>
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
    </div>
  );
}
