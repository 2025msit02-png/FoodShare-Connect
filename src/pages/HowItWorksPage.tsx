import { ArrowRight, CheckCircle2, Clock, QrCode, ShieldAlert } from 'lucide-react';
import { PageRoute } from '../types';

interface HowItWorksPageProps {
  onNavigate: (page: PageRoute) => void;
}

export function HowItWorksPage({ onNavigate }: HowItWorksPageProps) {
  const steps = [
    {
      num: '01',
      title: 'Donor Lists Surplus & Confirms Hygiene',
      desc: 'Restaurants, hotels, and catering kitchens enter dish name, category, veg/non-veg status, servings, preparation time, safe consumption deadline, and pickup location. All 4 safety checks are mandatory before submission.',
      detail: 'Generates unique QR verification token automatically.',
    },
    {
      num: '02',
      title: 'Admin Safety Sign-Off & Expiry Monitoring',
      desc: 'Administrators verify newly listed batches and approve NGO registrations. Automated background checks escalate donations with under 4 hours remaining and permanently lock any expired batch from distribution.',
      detail: 'Zero-tolerance automated block on expired or unverified food.',
    },
    {
      num: '03',
      title: 'NGO Requests & Proximity Volunteer Dispatch',
      desc: 'Approved NGOs view nearby donations ranked by distance and urgency, then submit beneficiary counts. Admins trigger Smart Auto-Assign to match the closest available volunteer on OpenStreetMap.',
      detail: 'Real-time notifications sent to donor, courier, and shelter.',
    },
    {
      num: '04',
      title: 'QR Scan Verification & Delivery Proof',
      desc: 'Volunteers verify pickup using the donor QR code, upload a delivery confirmation photo at the NGO receiving bay, and the NGO confirms receipt to update waste-reduction and CO₂ metrics.',
      detail: 'Full audit trail recorded in FoodDeliveries collection.',
    },
  ];

  return (
    <div className="bg-white py-12 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-emerald-800">Operational Workflow</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#111C16]">
            How FoodBridge rescues surplus food safely
          </h1>
          <p className="mt-3 text-slate-600 leading-relaxed">
            Every step from kitchen surplus listing to shelter handover is time-bounded,
            geolocated, and verified with cryptographic QR codes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {steps.map((s) => (
            <div
              key={s.num}
              className="bg-[#F8FAF8] border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between"
            >
              <div>
                <p className="font-mono text-sm font-bold text-orange-600">Step {s.num}</p>
                <h2 className="mt-2 text-xl font-bold text-[#111C16]">{s.title}</h2>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
              <p className="mt-5 pt-4 border-t border-slate-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {s.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-white grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#111C16]">No Expired Food Ever</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Both frontend forms and backend API endpoints reject expired timestamps automatically.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#111C16]">Priority Escalation</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Batches under 4 hours remaining rise to the top of NGO feeds and trigger admin alerts.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <QrCode className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#111C16]">QR Chain of Custody</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Each donation carries a verifiable token checked during volunteer pickup and handover.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
          >
            Create an Account
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('available-food')}
            className="px-5 py-3 text-sm font-semibold text-[#111C16] border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            View Live Food Feed
          </button>
        </div>
      </div>
    </div>
  );
}
