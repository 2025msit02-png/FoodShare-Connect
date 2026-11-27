import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck, Upload } from 'lucide-react';
import { FoodBridgeMap } from '../components/FoodBridgeMap';
import { QrPassModal } from '../components/QrPassModal';
import { useAuth } from '../context/AuthContext';
import { apiRequest, LOCATION_PRESETS, uploadImageFile } from '../lib/api';
import { FoodCategory, FoodDonation, PageRoute } from '../types';

interface AddDonationPageProps {
  onNavigate: (page: PageRoute) => void;
}

const PRESET_PHOTOS = [
  {
    label: 'Catering Meal Trays',
    url: '/src/assets/images/food_catering_trays_1795770352530.jpg',
  },
  {
    label: 'Bakery & Produce',
    url: '/src/assets/images/food_bakery_produce_1795770353135.jpg',
  },
  {
    label: 'Packaged Relief Boxes',
    url: '/src/assets/images/food_packaged_pantry_1795770352651.jpg',
  },
];

function toLocalDatetimeInput(date: Date): string {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function AddDonationPage({ onNavigate }: AddDonationPageProps) {
  const { user } = useAuth();
  const now = new Date();
  const defaultPrep = toLocalDatetimeInput(new Date(now.getTime() - 30 * 60000));
  const defaultExp = toLocalDatetimeInput(new Date(now.getTime() + 6 * 3600000));

  const [foodName, setFoodName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('Cooked Meals');
  const [dietType, setDietType] = useState<'veg' | 'non-veg'>('veg');
  const [quantityServings, setQuantityServings] = useState('50');
  const [quantityKg, setQuantityKg] = useState('18');
  const [preparedAt, setPreparedAt] = useState(defaultPrep);
  const [expiryAt, setExpiryAt] = useState(defaultExp);
  const [pickupAddress, setPickupAddress] = useState(
    user?.address || LOCATION_PRESETS[0].address
  );
  const [city, setCity] = useState(user?.location.city || 'San Francisco');
  const [lat, setLat] = useState(user?.location.lat || 37.7911);
  const [lng, setLng] = useState(user?.location.lng || -122.3987);

  const [imageUrl, setImageUrl] = useState(PRESET_PHOTOS[0].url);
  const [uploading, setUploading] = useState(false);

  const [safetyChecklist, setSafetyChecklist] = useState({
    properPackaging: false,
    temperatureChecked: false,
    hygienicHandling: false,
    noSpoilage: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdDonation, setCreatedDonation] = useState<FoodDonation | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadImageFile(file);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ donation: FoodDonation }>('/donations', {
        method: 'POST',
        body: JSON.stringify({
          foodName,
          category,
          dietType,
          quantityServings: Number(quantityServings),
          quantityKg: Number(quantityKg),
          preparedAt: new Date(preparedAt).toISOString(),
          expiryAt: new Date(expiryAt).toISOString(),
          pickupAddress,
          city,
          lat,
          lng,
          imageUrl,
          safetyChecklist,
        }),
      });
      setCreatedDonation(res.donation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit donation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#111C16]">Add Surplus Food Donation</h2>
          <p className="text-xs text-slate-600 mt-1">
            Complete food details, safety deadline, pickup pin, and hygiene checklist to generate a
            QR verification pass.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('donor-dashboard')}
          className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white hover:bg-slate-50 cursor-pointer"
        >
          Back to Dashboard
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Food Name &amp; Description
              </label>
              <input
                type="text"
                required
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g. Vegetable Biryani & Paneer Curry Catering Trays"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FoodCategory)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Cooked Meals">Cooked Meals</option>
                <option value="Bakery & Bread">Bakery &amp; Bread</option>
                <option value="Fresh Produce">Fresh Produce</option>
                <option value="Packaged Staples">Packaged Staples</option>
                <option value="Dairy & Beverages">Dairy &amp; Beverages</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dietary Type</label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                {(['veg', 'non-veg'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDietType(t)}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      dietType === t
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-600 hover:text-[#111C16]'
                    }`}
                  >
                    {t === 'veg' ? 'Vegetarian' : 'Non-Veg'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Estimated Servings
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantityServings}
                onChange={(e) => setQuantityServings(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Total Weight (kg)
              </label>
              <input
                type="number"
                min={0.5}
                step={0.5}
                required
                value={quantityKg}
                onChange={(e) => setQuantityKg(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Preparation Date &amp; Time
              </label>
              <input
                type="datetime-local"
                required
                value={preparedAt}
                onChange={(e) => setPreparedAt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Safe Consumption Expiry Deadline
              </label>
              <input
                type="datetime-local"
                required
                value={expiryAt}
                onChange={(e) => setExpiryAt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          {/* Food Image Upload or Preset */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <label className="block text-xs font-medium text-slate-700">
              Food Photo (Upload JPEG/PNG/WebP or choose category sample)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              {PRESET_PHOTOS.map((p) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => setImageUrl(p.url)}
                  className={`px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                    imageUrl === p.url
                      ? 'border-emerald-700 bg-emerald-700 text-white font-semibold'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <img
              src={imageUrl}
              alt="Selected donation preview"
              className="w-full h-40 object-cover rounded-lg border border-slate-200"
            />
          </div>

          {/* 4-Point Mandatory Food Safety Checklist */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              Mandatory Food Safety Checklist
            </div>
            {(
              [
                {
                  key: 'properPackaging',
                  label: 'Food is sealed in clean, food-grade containers with tamper-safe lids.',
                },
                {
                  key: 'temperatureChecked',
                  label: 'Hot food held above 60°C or cold items chilled below 5°C until pickup.',
                },
                {
                  key: 'hygienicHandling',
                  label: 'Prepared and portioned using gloved, sanitized kitchen protocols.',
                },
                {
                  key: 'noSpoilage',
                  label: 'No signs of spoilage, cross-contamination, or off-odors.',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={safetyChecklist[item.key]}
                  onChange={(e) =>
                    setSafetyChecklist((prev) => ({
                      ...prev,
                      [item.key]: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Location & Submit Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#111C16]">Pickup Location &amp; Map Pin</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Quick Neighborhood Preset
              </label>
              <select
                onChange={(e) => {
                  const preset = LOCATION_PRESETS[Number(e.target.value)];
                  if (preset) {
                    setPickupAddress(preset.address);
                    setCity(preset.city);
                    setLat(preset.lat);
                    setLng(preset.lng);
                  }
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {LOCATION_PRESETS.map((p, idx) => (
                  <option key={p.label} value={idx}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Exact Pickup Address
              </label>
              <input
                type="text"
                required
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <FoodBridgeMap
              markers={[
                {
                  id: 'selected-pin',
                  lat,
                  lng,
                  title: 'Pickup Pin',
                  subtitle: pickupAddress,
                  kind: 'selected',
                },
              ]}
              center={[lat, lng]}
              zoom={13}
              heightClass="h-60"
              interactivePick
              onPickLocation={(newLat, newLng) => {
                setLat(newLat);
                setLng(newLng);
              }}
            />

            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Coordinates: {lat.toFixed(4)}, {lng.toFixed(4)}
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Submitting & Generating QR...' : 'Submit Donation Request'}
            </button>
          </div>
        </div>
      </form>

      <QrPassModal
        donation={createdDonation}
        onClose={() => {
          setCreatedDonation(null);
          onNavigate('donor-dashboard');
        }}
      />
    </div>
  );
}
