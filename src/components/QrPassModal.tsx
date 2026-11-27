import { Check, Copy, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { formatShortDate } from '../lib/api';
import { FoodDonation } from '../types';

interface QrPassModalProps {
  donation: FoodDonation | null;
  onClose: () => void;
}

export function QrPassModal({ donation, onClose }: QrPassModalProps) {
  const [copied, setCopied] = useState(false);
  if (!donation) return null;

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(donation.qrToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <h3 className="font-semibold text-[#111C16]">QR Handover Verification Pass</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          <p className="text-sm font-semibold text-[#111C16]">{donation.foodName}</p>
          <p className="text-xs text-slate-500">
            {donation.donorOrg} · {donation.quantityServings} servings · Safe until{' '}
            {formatShortDate(donation.expiryAt)}
          </p>

          <div className="inline-block p-3 bg-white border border-slate-200 rounded-xl">
            <img
              src={donation.qrCodeDataUrl}
              alt={`QR code for ${donation.foodName}`}
              className="w-48 h-48 mx-auto"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 flex items-center justify-between gap-2">
            <div className="text-left">
              <p className="text-[11px] text-slate-500">Verification Token</p>
              <p className="font-mono text-sm font-semibold text-[#111C16] tabular-nums">
                {donation.qrToken}
              </p>
            </div>
            <button
              type="button"
              onClick={copyToken}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Volunteers scan or enter this token at pickup and NGO handover to record verified
            chain-of-custody.
          </p>
        </div>
      </div>
    </div>
  );
}
