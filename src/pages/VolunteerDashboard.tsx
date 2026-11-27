import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, MapPin, QrCode, Truck, Upload } from 'lucide-react';
import { FoodBridgeMap, MapMarkerPoint, MapRouteLine } from '../components/FoodBridgeMap';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatShortDate, uploadImageFile } from '../lib/api';
import { FoodRequest, VolunteerAssignment } from '../types';

export function VolunteerDashboard() {
  const { user, refreshSession } = useAuth();
  const [assignments, setAssignments] = useState<VolunteerAssignment[]>([]);
  const [unassigned, setUnassigned] = useState<FoodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // QR scan & delivery proof state
  const [qrInputs, setQrInputs] = useState<Record<string, string>>({});
  const [notesInputs, setNotesInputs] = useState<Record<string, string>>({});
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        assignments: VolunteerAssignment[];
        unassignedRequests: FoodRequest[];
      }>('/assignments');
      setAssignments(res.assignments);
      setUnassigned(res.unassignedRequests);
    } catch (err) {
      setBanner({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to load assignments.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleAvailability = async () => {
    if (!user) return;
    try {
      await apiRequest('/volunteers/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !user.isAvailable }),
      });
      await refreshSession();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const claimRequest = async (requestId: string) => {
    setBanner(null);
    try {
      await apiRequest('/assignments/manual', {
        method: 'POST',
        body: JSON.stringify({ requestId }),
      });
      setBanner({ kind: 'ok', text: 'Collection request accepted and added to your route.' });
      await loadData();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Claim failed.' });
    }
  };

  const updateStatus = async (assignmentId: string, status: string) => {
    setBanner(null);
    try {
      await apiRequest(`/assignments/${assignmentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          confirmationImageUrl: proofUrls[assignmentId],
          deliveryNotes: notesInputs[assignmentId],
        }),
      });
      setBanner({ kind: 'ok', text: `Pickup status updated to ${status.replace('_', ' ')}.` });
      await loadData();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const verifyQr = async (assignment: VolunteerAssignment, overrideToken?: string) => {
    const token = overrideToken || qrInputs[assignment._id] || '';
    setBanner(null);
    try {
      await apiRequest('/deliveries/verify-qr', {
        method: 'POST',
        body: JSON.stringify({
          qrToken: token,
          deliveryId: assignment.delivery?._id,
        }),
      });
      setBanner({ kind: 'ok', text: 'QR handover code verified against donor batch.' });
      await loadData();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'QR verification failed.' });
    }
  };

  const uploadProof = async (assignmentId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadImageFile(file);
      setProofUrls((prev) => ({ ...prev, [assignmentId]: url }));
      setBanner({ kind: 'ok', text: 'Delivery confirmation image uploaded.' });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    }
  };

  const activeRuns = assignments.filter((a) => a.status !== 'delivered' && a.status !== 'declined');
  const completedRuns = assignments.filter((a) => a.status === 'delivered');

  const mapMarkers: MapMarkerPoint[] = [];
  const mapRoutes: MapRouteLine[] = [];
  for (const a of activeRuns) {
    mapMarkers.push({
      id: `d-${a._id}`,
      lat: a.donorLocation.lat,
      lng: a.donorLocation.lng,
      title: `Pickup: ${a.donation?.foodName || 'Donation'}`,
      subtitle: a.donorLocation.address,
      kind: 'donor',
    });
    mapMarkers.push({
      id: `n-${a._id}`,
      lat: a.receiverLocation.lat,
      lng: a.receiverLocation.lng,
      title: `Deliver: ${a.request?.ngoName || 'NGO'}`,
      subtitle: a.receiverLocation.address,
      kind: 'ngo',
    });
    mapRoutes.push({
      id: a._id,
      from: [a.donorLocation.lat, a.donorLocation.lng],
      to: [a.receiverLocation.lat, a.receiverLocation.lng],
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#111C16]">Volunteer Courier Dashboard</h2>
          <p className="text-xs text-slate-600 mt-1">
            Accept collection requests, verify QR tokens, and upload NGO delivery proof.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleAvailability}
          className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
            user?.isAvailable
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'bg-white text-slate-700 border-slate-300'
          }`}
        >
          {user?.isAvailable ? 'Status: Available for Dispatch' : 'Status: Offline'}
        </button>
      </div>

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

      {mapMarkers.length > 0 && (
        <FoodBridgeMap markers={mapMarkers} routes={mapRoutes} heightClass="h-72" />
      )}

      {/* Active Assigned Runs */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#111C16]">
          My Active Collection Runs ({activeRuns.length})
        </h3>
        {loading ? (
          <p className="text-xs text-slate-500">Loading assignments...</p>
        ) : activeRuns.length === 0 ? (
          <p className="text-xs text-slate-500">
            No active pickups assigned. Claim an available NGO request below.
          </p>
        ) : (
          <div className="space-y-4">
            {activeRuns.map((a) => (
              <div
                key={a._id}
                className="border border-slate-200 rounded-xl p-5 bg-[#F8FAF8] space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono uppercase font-semibold text-orange-600">
                      {a.status.replace('_', ' ')} · {a.distanceKm} km route
                    </p>
                    <h4 className="text-base font-bold text-[#111C16] mt-0.5">
                      {a.donation?.foodName || 'Food Donation'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-1">
                      Pickup: {a.donorLocation.address}
                    </p>
                    <p className="text-xs text-slate-600">
                      Drop-off: {a.receiverLocation.address} ({a.request?.ngoName})
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {a.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => updateStatus(a._id, 'accepted')}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        Accept Assignment
                      </button>
                    )}
                    {a.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => updateStatus(a._id, 'picked_up')}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        Mark Picked Up
                      </button>
                    )}
                    {(a.status === 'picked_up' || a.status === 'in_transit') && (
                      <button
                        type="button"
                        onClick={() => updateStatus(a._id, 'delivered')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        Complete Delivery
                      </button>
                    )}
                  </div>
                </div>

                {/* QR Verification & Delivery Confirmation Photo */}
                <div className="pt-3 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#111C16] flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                      QR Handover Verification{' '}
                      {a.delivery?.qrVerified && (
                        <span className="text-emerald-700 font-bold">(Verified)</span>
                      )}
                    </p>
                    {!a.delivery?.qrVerified && (
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={qrInputs[a._id] || ''}
                          onChange={(e) =>
                            setQrInputs((prev) => ({ ...prev, [a._id]: e.target.value }))
                          }
                          placeholder="Enter token (e.g. FB-...)"
                          className="flex-1 min-w-[140px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => verifyQr(a)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg cursor-pointer"
                        >
                          Verify Token
                        </button>
                        {a.donation?.qrToken && (
                          <button
                            type="button"
                            onClick={() => verifyQr(a, a.donation?.qrToken)}
                            className="px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg cursor-pointer"
                          >
                            Scan Pass QR
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#111C16]">
                      Delivery Confirmation &amp; Notes
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-emerald-700" />
                        {proofUrls[a._id] ? 'Photo Attached' : 'Upload Proof Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => uploadProof(a._id, e)}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="text"
                        value={notesInputs[a._id] || ''}
                        onChange={(e) =>
                          setNotesInputs((prev) => ({ ...prev, [a._id]: e.target.value }))
                        }
                        placeholder="Receiving note..."
                        className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Available Unassigned Requests */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#111C16]">
          Available Collection Requests ({unassigned.length})
        </h3>
        {unassigned.length === 0 ? (
          <p className="text-xs text-slate-500">No open pickup requests right now.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {unassigned.map((req) => (
              <div
                key={req._id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#111C16]">
                    {req.donation?.foodName} ({req.requestedServings} servings)
                  </p>
                  <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    {req.donation?.pickupAddress} &rarr; {req.ngoName}
                    {req.distanceKm !== undefined ? ` (${req.distanceKm} km from you)` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => claimRequest(req._id)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shrink-0 cursor-pointer"
                >
                  Accept Pickup
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completed History */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-sm font-bold text-[#111C16]">
          Completed Collection History ({completedRuns.length})
        </h3>
        {completedRuns.length === 0 ? (
          <p className="text-xs text-slate-500">No completed deliveries yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {completedRuns.map((c) => (
              <div key={c._id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#111C16]">{c.donation?.foodName}</p>
                    <p className="text-slate-500">
                      Delivered to {c.request?.ngoName} · {c.distanceKm} km
                    </p>
                  </div>
                </div>
                <span className="text-slate-500 font-mono">{formatShortDate(c.updatedAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
