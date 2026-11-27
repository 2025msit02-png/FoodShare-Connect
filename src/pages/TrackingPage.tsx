import { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, QrCode, Truck } from 'lucide-react';
import { FoodBridgeMap, MapMarkerPoint, MapRouteLine } from '../components/FoodBridgeMap';
import { apiRequest, formatShortDate } from '../lib/api';
import { FoodDelivery, FoodDonation, FoodRequest, VolunteerAssignment } from '../types';

interface TrackingItem {
  assignment: VolunteerAssignment;
  donation: FoodDonation | null;
  request: FoodRequest | null;
  delivery: FoodDelivery | null;
}

const STEPS = [
  { key: 'assigned', label: 'Assigned' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'picked_up', label: 'Picked Up' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'verified', label: 'NGO Confirmed' },
];

function getStepIndex(item: TrackingItem): number {
  if (item.delivery?.ngoConfirmed) return 4;
  if (item.assignment.status === 'delivered') return 3;
  if (item.assignment.status === 'picked_up' || item.assignment.status === 'in_transit') return 2;
  if (item.assignment.status === 'accepted') return 1;
  return 0;
}

export function TrackingPage() {
  const [items, setItems] = useState<TrackingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ tracking: TrackingItem[] }>('/tracking')
      .then((res) => {
        setItems(res.tracking);
        if (res.tracking.length > 0) {
          setSelectedId(res.tracking[0].assignment._id);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const activeItem = items.find((i) => i.assignment._id === selectedId) || items[0] || null;

  const markers: MapMarkerPoint[] = [];
  const routes: MapRouteLine[] = [];

  if (activeItem) {
    markers.push({
      id: 'donor',
      lat: activeItem.assignment.donorLocation.lat,
      lng: activeItem.assignment.donorLocation.lng,
      title: activeItem.donation?.donorOrg || 'Donor Pickup',
      subtitle: activeItem.assignment.donorLocation.address,
      kind: 'donor',
    });
    markers.push({
      id: 'ngo',
      lat: activeItem.assignment.receiverLocation.lat,
      lng: activeItem.assignment.receiverLocation.lng,
      title: activeItem.request?.ngoName || 'NGO Receiver',
      subtitle: activeItem.assignment.receiverLocation.address,
      kind: 'ngo',
    });
    routes.push({
      id: activeItem.assignment._id,
      from: [activeItem.assignment.donorLocation.lat, activeItem.assignment.donorLocation.lng],
      to: [activeItem.assignment.receiverLocation.lat, activeItem.assignment.receiverLocation.lng],
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#111C16]">Food Collection Tracking</h2>
        <p className="text-xs text-slate-600 mt-1">
          Live chain-of-custody tracking from donor kitchen pickup to NGO confirmation.
        </p>
      </div>

      {loading ? (
        <div className="h-80 rounded-xl border border-slate-200 bg-slate-100 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No active or completed collection runs yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            {items.map((item) => {
              const isSelected = item.assignment._id === activeItem?.assignment._id;
              return (
                <button
                  key={item.assignment._id}
                  type="button"
                  onClick={() => setSelectedId(item.assignment._id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50/60 border-emerald-700'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-emerald-800 uppercase">
                      {item.assignment.status.replace('_', ' ')}
                    </span>
                    <span className="text-slate-500 font-mono tabular-nums">
                      {item.assignment.distanceKm} km
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#111C16]">
                    {item.donation?.foodName || 'Food Donation'}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Courier: {item.assignment.volunteerName} · To:{' '}
                    {item.request?.ngoName || 'Community NGO'}
                  </p>
                </button>
              );
            })}
          </div>

          {activeItem && (
            <div className="lg:col-span-7 space-y-5">
              <FoodBridgeMap markers={markers} routes={routes} heightClass="h-80" />

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#111C16]">
                      {activeItem.donation?.foodName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {activeItem.donation?.quantityServings} servings · Assigned{' '}
                      {formatShortDate(activeItem.assignment.assignedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <QrCode
                      className={`w-4 h-4 ${
                        activeItem.delivery?.qrVerified ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    />
                    <span
                      className={
                        activeItem.delivery?.qrVerified ? 'text-emerald-800' : 'text-slate-500'
                      }
                    >
                      {activeItem.delivery?.qrVerified ? 'QR Verified' : 'QR Pending Scan'}
                    </span>
                  </div>
                </div>

                {/* Progress Stepper */}
                <div className="grid grid-cols-5 gap-2 pt-2">
                  {STEPS.map((step, idx) => {
                    const currentIdx = getStepIndex(activeItem);
                    const done = idx <= currentIdx;
                    return (
                      <div key={step.key} className="text-center">
                        <div
                          className={`h-2 rounded-full mb-2 ${
                            done ? 'bg-emerald-700' : 'bg-slate-200'
                          }`}
                        />
                        <p
                          className={`text-[11px] font-medium ${
                            done ? 'text-[#111C16]' : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#111C16]">Pickup Location</p>
                      <p className="text-slate-600 mt-0.5">
                        {activeItem.assignment.donorLocation.address}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Truck className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#111C16]">Receiver Location</p>
                      <p className="text-slate-600 mt-0.5">
                        {activeItem.assignment.receiverLocation.address}
                      </p>
                    </div>
                  </div>
                </div>

                {activeItem.delivery?.ngoConfirmed && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      Receipt confirmed by NGO at{' '}
                      {formatShortDate(activeItem.delivery.ngoConfirmedAt || '')}.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
