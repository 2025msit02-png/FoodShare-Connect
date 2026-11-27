import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, Sparkles, Users, XCircle } from 'lucide-react';
import { apiRequest, formatShortDate, formatTimeRemaining } from '../lib/api';
import {
  AnalyticsData,
  FoodDonation,
  FoodRequest,
  NGOProfile,
  PageRoute,
  UserProfile,
} from '../types';

interface AdminDashboardProps {
  onNavigate: (page: PageRoute) => void;
}

type AdminTab = 'dispatch' | 'ngos' | 'safety' | 'users';

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('dispatch');
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [ngos, setNgos] = useState<NGOProfile[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [volunteers, setVolunteers] = useState<UserProfile[]>([]);
  const [manualVolMap, setManualVolMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [anaRes, donRes, reqRes, ngoRes, usrRes, volRes] = await Promise.all([
        apiRequest<AnalyticsData>('/analytics?period=weekly'),
        apiRequest<{ donations: FoodDonation[] }>('/donations'),
        apiRequest<{ requests: FoodRequest[] }>('/requests'),
        apiRequest<{ ngos: NGOProfile[] }>('/ngos'),
        apiRequest<{ users: UserProfile[] }>('/admin/users'),
        apiRequest<{ volunteers: UserProfile[] }>('/volunteers'),
      ]);
      setAnalytics(anaRes);
      setDonations(donRes.donations);
      setRequests(reqRes.requests);
      setNgos(ngoRes.ngos);
      setUsers(usrRes.users);
      setVolunteers(volRes.volunteers);
    } catch (err) {
      setBanner({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to load admin metrics.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const verifyNgo = async (ngoId: string, status: 'approved' | 'rejected') => {
    setBanner(null);
    try {
      await apiRequest(`/ngos/${ngoId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setBanner({ kind: 'ok', text: `NGO registration marked as ${status}.` });
      await loadAll();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const verifyDonation = async (donationId: string, approved: boolean) => {
    setBanner(null);
    try {
      await apiRequest(`/donations/${donationId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ approved }),
      });
      setBanner({
        kind: 'ok',
        text: approved ? 'Donation approved for distribution.' : 'Donation rejected for safety.',
      });
      await loadAll();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Verification failed.' });
    }
  };

  const autoAssign = async (requestId: string, donationId: string) => {
    setBanner(null);
    try {
      const res = await apiRequest<{
        matchedVolunteer: UserProfile;
        pickupDistanceKm: number;
      }>('/assignments/auto', {
        method: 'POST',
        body: JSON.stringify({ requestId, donationId }),
      });
      setBanner({
        kind: 'ok',
        text: `Auto-matched nearest courier: ${res.matchedVolunteer.name} (${res.pickupDistanceKm} km away).`,
      });
      await loadAll();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Auto-assign failed.' });
    }
  };

  const manualAssign = async (requestId: string) => {
    const volunteerId = manualVolMap[requestId] || volunteers[0]?._id;
    if (!volunteerId) return;
    setBanner(null);
    try {
      await apiRequest('/assignments/manual', {
        method: 'POST',
        body: JSON.stringify({ requestId, volunteerId }),
      });
      setBanner({ kind: 'ok', text: 'Volunteer assigned manually.' });
      await loadAll();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Manual assign failed.' });
    }
  };

  const toggleUserActive = async (u: UserProfile) => {
    try {
      await apiRequest(`/admin/users/${u._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      await loadAll();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  };

  const pendingNgos = ngos.filter((n) => n.verificationStatus === 'pending');
  const unverifiedDonations = donations.filter(
    (d) => !d.adminVerified && d.status !== 'expired' && d.status !== 'rejected'
  );
  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#111C16]">Administrator Control Center</h2>
          <p className="text-xs text-slate-600 mt-1">
            Verify NGOs, inspect food safety, dispatch nearest volunteers, and monitor deliveries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
        >
          Open Analytics &amp; Reports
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Registered Users</p>
          <p className="mt-1 text-2xl font-bold text-[#111C16] font-mono tabular-nums">
            {analytics?.summary.totalUsers ?? users.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Food Donations</p>
          <p className="mt-1 text-2xl font-bold text-[#111C16] font-mono tabular-nums">
            {analytics?.summary.totalDonations ?? donations.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Pending Requests / Approvals</p>
          <p className="mt-1 text-2xl font-bold text-orange-600 font-mono tabular-nums">
            {pendingRequests.length + pendingNgos.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Completed Collections</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800 font-mono tabular-nums">
            {analytics?.summary.deliveredCount ?? 0}
          </p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg w-fit">
        {(
          [
            { id: 'dispatch', label: `Volunteer Dispatch (${pendingRequests.length})` },
            { id: 'ngos', label: `NGO Approvals (${pendingNgos.length})` },
            { id: 'safety', label: `Food Safety Queue (${unverifiedDonations.length})` },
            { id: 'users', label: `Users & Volunteers (${users.length})` },
          ] as { id: AdminTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === t.id
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 hover:text-[#111C16]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {tab === 'dispatch' && (
            <div className="p-6 space-y-4">
              <h3 className="text-sm font-bold text-[#111C16]">
                Pending NGO Collection Requests
              </h3>
              {pendingRequests.length === 0 ? (
                <p className="text-xs text-slate-500 py-6">
                  All NGO requests are currently assigned or fulfilled.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pendingRequests.map((req) => (
                    <div
                      key={req._id}
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#111C16]">
                          {req.ngoName} · {req.requestedServings} servings ({req.beneficiariesCount}{' '}
                          beneficiaries)
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Item: {req.donation?.foodName || req.donationId} · Urgency:{' '}
                          <span className="font-semibold text-orange-600 uppercase">
                            {req.urgency}
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => autoAssign(req._id, req.donationId)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Auto-Assign Nearest
                        </button>
                        <select
                          value={manualVolMap[req._id] || volunteers[0]?._id || ''}
                          onChange={(e) =>
                            setManualVolMap((prev) => ({ ...prev, [req._id]: e.target.value }))
                          }
                          className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {volunteers.map((v) => (
                            <option key={v._id} value={v._id}>
                              {v.name} ({v.isAvailable ? 'Available' : 'Busy'})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => manualAssign(req._id)}
                          className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          Assign
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'ngos' && (
            <div className="p-6 space-y-4">
              <h3 className="text-sm font-bold text-[#111C16]">NGO Registration Verification</h3>
              <div className="divide-y divide-slate-100">
                {ngos.map((n) => (
                  <div
                    key={n._id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#111C16]">
                        {n.organizationName}{' '}
                        <span className="text-xs font-mono text-slate-500">
                          ({n.registrationNumber})
                        </span>
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Contact: {n.contactPerson} · Capacity: {n.capacityMeals} meals/day ·{' '}
                        {n.beneficiaryType}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Status:{' '}
                        <span
                          className={`font-semibold uppercase ${
                            n.verificationStatus === 'approved'
                              ? 'text-emerald-700'
                              : n.verificationStatus === 'rejected'
                              ? 'text-red-600'
                              : 'text-orange-600'
                          }`}
                        >
                          {n.verificationStatus}
                        </span>
                      </p>
                    </div>

                    {n.verificationStatus === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => verifyNgo(n._id, 'approved')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => verifyNgo(n._id, 'rejected')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'safety' && (
            <div className="p-6 space-y-4">
              <h3 className="text-sm font-bold text-[#111C16]">
                Food Safety Inspection &amp; Expiry Enforcement
              </h3>
              <div className="divide-y divide-slate-100">
                {donations.map((d) => {
                  const rem = formatTimeRemaining(d.expiryAt);
                  return (
                    <div
                      key={d._id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#111C16]">{d.foodName}</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {d.donorOrg} · {d.quantityServings} servings · Prepared{' '}
                          {formatShortDate(d.preparedAt)} ·{' '}
                          <span className={rem.isExpired ? 'text-red-600 font-semibold' : ''}>
                            {rem.label}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Status: {d.status} · Safety Checklist:{' '}
                          {d.safetyVerified ? 'Complete' : 'Incomplete'} · Admin Review:{' '}
                          <span
                            className={`font-semibold ${
                              d.adminVerified ? 'text-emerald-700' : 'text-orange-600'
                            }`}
                          >
                            {d.adminVerified ? 'Verified' : 'Pending'}
                          </span>
                        </p>
                      </div>

                      {!d.adminVerified && !rem.isExpired && d.status !== 'rejected' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => verifyDonation(d._id, true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verify Safe
                          </button>
                          <button
                            type="button"
                            onClick={() => verifyDonation(d._id, false)}
                            className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">User</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Organization / Location</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111C16]">{u.name}</p>
                        <p className="text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 uppercase font-mono text-slate-700">{u.role}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {u.organizationName || u.location.city}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold ${
                            u.isActive ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => toggleUserActive(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-300 rounded-md hover:bg-slate-100 text-slate-700 cursor-pointer"
                          >
                            <Users className="w-3 h-3" />
                            {u.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
