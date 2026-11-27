import { useState } from 'react';
import { ResilientImage } from '../components/ResilientImage';
import { PageRoute } from '../types';

interface AboutPageProps {
  onNavigate: (page: PageRoute) => void;
}

type ArchTab = 'architecture' | 'schema' | 'usecase' | 'dfd';

export function AboutPage({ onNavigate }: AboutPageProps) {
  const [activeTab, setActiveTab] = useState<ArchTab>('architecture');

  return (
    <div className="bg-white">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <p className="text-sm font-medium text-emerald-800">About FoodBridge</p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111C16]">
              Eliminating edible food waste through accountable community logistics.
            </h1>
            <p className="text-slate-600 leading-relaxed">
              Every evening, banquet halls, hospitality kitchens, and artisan bakeries discard
              wholesome surplus meals while neighborhood shelters face supply shortfalls. FoodBridge
              solves the last-mile coordination gap with structured safety checks, proximity
              dispatch, and verifiable QR handovers.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                View Impact Analytics
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="px-5 py-2.5 text-sm font-semibold text-[#111C16] border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Partner With Us
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-72 sm:h-96 lg:h-full rounded-2xl overflow-hidden border border-slate-200">
              <ResilientImage
                src="/src/assets/images/community_ngo_distribution_1795770353965.jpg"
                alt="NGO coordinator and volunteer verifying food crates outside community dining hall"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Postgraduate Academic Blueprint & System Architecture Section */}
      <section className="border-t border-slate-200 bg-[#F8FAF8] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-bold text-[#111C16]">
                System Architecture &amp; Engineering Blueprint
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Complete architecture, 8-collection MongoDB schema, Use Case diagram, and Data Flow
                specification.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
              {(
                [
                  { id: 'architecture', label: 'Architecture & Stack' },
                  { id: 'schema', label: 'Database Schema' },
                  { id: 'usecase', label: 'Use Case Diagram' },
                  { id: 'dfd', label: 'Data Flow Diagram' },
                ] as { id: ArchTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-[#111C16]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            {activeTab === 'architecture' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#111C16]">01. Client Tier (React + Vite)</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Modular TypeScript SPA styled with Tailwind CSS, Recharts analytics, Leaflet
                    OpenStreetMap route rendering, and in-memory JWT Bearer session management.
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#111C16]">02. Application Tier (Express)</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    REST API with bcryptjs password hashing, RBAC middleware, Multer validated image
                    uploads, QR token generation, Haversine distance matching, and automated 60s
                    expiry enforcement.
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#111C16]">03. Data Tier (MongoDB / Mongoose)</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    8 relational Mongoose collections with automatic persistent local document store
                    fallback when <code className="font-mono">MONGODB_URI</code> is unconfigured.
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'schema' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {[
                  {
                    name: 'Users',
                    fields: '_id, name, email (unique), passwordHash, role, phone, address, location {lat,lng,city}, isAvailable, isApproved, isActive',
                  },
                  {
                    name: 'NGOs',
                    fields: '_id, userId (ref Users), organizationName, registrationNumber, capacityMeals, beneficiaryType, verificationStatus, verifiedBy',
                  },
                  {
                    name: 'FoodDonations',
                    fields: '_id, donorId (ref Users), foodName, category, dietType, quantityServings, quantityKg, preparedAt, expiryAt, safetyChecklist, adminVerified, qrToken, status',
                  },
                  {
                    name: 'FoodRequests',
                    fields: '_id, ngoId (ref NGOs), donationId (ref FoodDonations), requestedServings, beneficiariesCount, urgency, status, assignedVolunteerId',
                  },
                  {
                    name: 'VolunteerAssignments',
                    fields: '_id, donationId, requestId, volunteerId, donorLocation, receiverLocation, distanceKm, assignmentType (auto|manual), status',
                  },
                  {
                    name: 'FoodDeliveries',
                    fields: '_id, assignmentId, donationId, volunteerId, ngoId, pickupTime, deliveryTime, qrVerified, confirmationImageUrl, ngoConfirmed, status',
                  },
                  {
                    name: 'Notifications',
                    fields: '_id, userId, targetRole, type (expiry_alert|assignment|ngo_approval|safety_alert), title, message, isRead',
                  },
                  {
                    name: 'Feedback',
                    fields: '_id, name, email, subject, message, userId, rating, type (contact|delivery_feedback), createdAt',
                  },
                ].map((col) => (
                  <div key={col.name} className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                    <p className="font-mono font-bold text-emerald-800">{col.name}</p>
                    <p className="mt-2 text-slate-600 leading-relaxed">{col.fields}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'usecase' && (
              <div className="overflow-x-auto">
                <svg viewBox="0 0 860 320" className="w-full max-w-4xl mx-auto h-auto">
                  <rect x="190" y="16" width="480" height="288" rx="12" fill="#F8FAF8" stroke="#CBD5E1" strokeWidth="1.5" />
                  <text x="430" y="40" textAnchor="middle" fontSize="13" fontWeight="700" fill="#111C16">
                    FoodBridge System Boundary
                  </text>

                  {/* Actors */}
                  <g fill="#15803D" fontSize="12" fontWeight="700">
                    <text x="65" y="75" textAnchor="middle">Food Donor</text>
                    <text x="65" y="235" textAnchor="middle">Volunteer</text>
                    <text x="795" y="75" textAnchor="middle" fill="#EA580C">NGO Receiver</text>
                    <text x="795" y="235" textAnchor="middle" fill="#0F172A">Admin</text>
                  </g>

                  {/* Use cases */}
                  {[
                    { x: 430, y: 78, text: 'Submit Surplus Food & Safety Check' },
                    { x: 430, y: 124, text: 'Browse Proximity Food & Request Meals' },
                    { x: 430, y: 170, text: 'Auto-Assign Volunteer & Route Map' },
                    { x: 430, y: 216, text: 'Scan QR Code & Confirm Delivery' },
                    { x: 430, y: 262, text: 'Verify NGOs, Expiry Alerts & Reports' },
                  ].map((uc) => (
                    <g key={uc.text}>
                      <ellipse cx={uc.x} cy={uc.y} rx="170" ry="18" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
                      <text x={uc.x} y={uc.y + 4} textAnchor="middle" fontSize="11.5" fill="#111C16">
                        {uc.text}
                      </text>
                    </g>
                  ))}

                  {/* Connectors */}
                  <g stroke="#64748B" strokeWidth="1.2">
                    <line x1="110" y1="72" x2="260" y2="78" />
                    <line x1="110" y1="230" x2="260" y2="216" />
                    <line x1="740" y1="72" x2="600" y2="124" />
                    <line x1="740" y1="72" x2="600" y2="216" />
                    <line x1="740" y1="230" x2="600" y2="170" />
                    <line x1="740" y1="230" x2="600" y2="262" />
                  </g>
                </svg>
              </div>
            )}

            {activeTab === 'dfd' && (
              <div className="overflow-x-auto">
                <svg viewBox="0 0 860 220" className="w-full max-w-4xl mx-auto h-auto">
                  {[
                    { x: 20, title: 'Donor Input', sub: 'Food + Hygiene + Expiry', fill: '#ECFDF5', stroke: '#15803D' },
                    { x: 195, title: 'Safety & QR Engine', sub: 'Validate & Lock Expired', fill: '#FFFFFF', stroke: '#0F172A' },
                    { x: 370, title: 'NGO Matching', sub: 'Distance & Priority Sort', fill: '#FFF7ED', stroke: '#EA580C' },
                    { x: 545, title: 'Auto Dispatch', sub: 'Nearest Courier + Map', fill: '#FFFFFF', stroke: '#0F172A' },
                    { x: 710, title: 'QR Handover', sub: 'Delivery + CO2 Analytics', fill: '#ECFDF5', stroke: '#15803D' },
                  ].map((node, i) => (
                    <g key={node.title}>
                      <rect
                        x={node.x}
                        y="65"
                        width="135"
                        height="76"
                        rx="10"
                        fill={node.fill}
                        stroke={node.stroke}
                        strokeWidth="1.5"
                      />
                      <text x={node.x + 67} y="98" textAnchor="middle" fontSize="12" fontWeight="700" fill="#111C16">
                        {node.title}
                      </text>
                      <text x={node.x + 67} y="118" textAnchor="middle" fontSize="10" fill="#475569">
                        {node.sub}
                      </text>
                      {i < 4 && (
                        <line
                          x1={node.x + 135}
                          y1="103"
                          x2={node.x + 175}
                          y2="103"
                          stroke="#64748B"
                          strokeWidth="1.5"
                          markerEnd="url(#arrow)"
                        />
                      )}
                    </g>
                  ))}
                  <defs>
                    <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                      <path d="M0,0 L0,6 L6,3 z" fill="#64748B" />
                    </marker>
                  </defs>
                </svg>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
