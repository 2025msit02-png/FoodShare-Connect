export type UserRole = 'admin' | 'donor' | 'volunteer' | 'ngo';

export type PageRoute =
  | 'home'
  | 'about'
  | 'how-it-works'
  | 'login'
  | 'register'
  | 'admin-dashboard'
  | 'donor-dashboard'
  | 'volunteer-dashboard'
  | 'ngo-dashboard'
  | 'add-donation'
  | 'available-food'
  | 'tracking'
  | 'reports'
  | 'contact';

export interface GeoLocation {
  lat: number;
  lng: number;
  city: string;
}

export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  address: string;
  location: GeoLocation;
  organizationName?: string;
  isAvailable: boolean;
  isApproved: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  activeAssignments?: number;
  completedDeliveries?: number;
}

export interface NGOProfile {
  _id: string;
  userId: string;
  organizationName: string;
  registrationNumber: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  location: GeoLocation;
  capacityMeals: number;
  beneficiaryType: string;
  verificationStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  verifiedAt?: string;
  createdAt: string;
}

export type FoodCategory =
  | 'Cooked Meals'
  | 'Bakery & Bread'
  | 'Fresh Produce'
  | 'Packaged Staples'
  | 'Dairy & Beverages';

export interface FoodDonation {
  _id: string;
  donorId: string;
  donorName: string;
  donorOrg: string;
  foodName: string;
  category: FoodCategory;
  dietType: 'veg' | 'non-veg';
  quantityServings: number;
  quantityKg: number;
  imageUrl: string;
  preparedAt: string;
  expiryAt: string;
  pickupAddress: string;
  location: GeoLocation;
  safetyChecklist: {
    properPackaging: boolean;
    temperatureChecked: boolean;
    hygienicHandling: boolean;
    noSpoilage: boolean;
  };
  safetyVerified: boolean;
  adminVerified: boolean;
  rejectionReason?: string;
  status: 'available' | 'requested' | 'assigned' | 'picked_up' | 'delivered' | 'expired' | 'rejected';
  qrToken: string;
  qrCodeDataUrl: string;
  priorityLevel: 'urgent' | 'high' | 'normal';
  distanceKm?: number;
  createdAt: string;
  updatedAt: string;
}

export interface FoodRequest {
  _id: string;
  ngoId: string;
  ngoUserId: string;
  ngoName: string;
  donationId: string;
  requestedServings: number;
  beneficiariesCount: number;
  urgency: 'critical' | 'high' | 'normal';
  deliveryAddress: string;
  location: GeoLocation;
  notes?: string;
  status: 'pending' | 'approved' | 'assigned' | 'fulfilled' | 'cancelled' | 'rejected';
  assignedVolunteerId?: string;
  createdAt: string;
  donation?: FoodDonation | null;
  delivery?: FoodDelivery | null;
  assignment?: VolunteerAssignment | null;
  distanceKm?: number;
}

export interface VolunteerAssignment {
  _id: string;
  donationId: string;
  requestId?: string;
  volunteerId: string;
  volunteerName: string;
  donorLocation: { lat: number; lng: number; address: string };
  receiverLocation: { lat: number; lng: number; address: string };
  distanceKm: number;
  assignmentType: 'auto' | 'manual';
  status: 'pending' | 'accepted' | 'picked_up' | 'in_transit' | 'delivered' | 'declined';
  assignedAt: string;
  acceptedAt?: string;
  createdAt: string;
  updatedAt: string;
  donation?: FoodDonation | null;
  request?: FoodRequest | null;
  delivery?: FoodDelivery | null;
}

export interface FoodDelivery {
  _id: string;
  assignmentId: string;
  donationId: string;
  requestId?: string;
  volunteerId: string;
  ngoId?: string;
  pickupTime?: string;
  deliveryTime?: string;
  qrVerified: boolean;
  qrScannedAt?: string;
  confirmationImageUrl?: string;
  deliveryNotes?: string;
  ngoConfirmed: boolean;
  ngoConfirmedAt?: string;
  status: 'in_progress' | 'delivered' | 'verified_complete';
}

export interface AppNotification {
  _id: string;
  userId?: string;
  targetRole?: UserRole;
  type: 'expiry_alert' | 'assignment' | 'request_update' | 'ngo_approval' | 'safety_alert' | 'delivery';
  title: string;
  message: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface PublicStats {
  totalMealsRescued: number;
  totalKgSaved: number;
  co2PreventedKg: number;
  approvedNgos: number;
  activeVolunteers: number;
  activeDonationsCount: number;
  completedDeliveriesCount: number;
}

export interface AnalyticsData {
  period: string;
  summary: {
    totalUsers: number;
    totalDonations: number;
    deliveredCount: number;
    activeCount: number;
    expiredCount: number;
    totalMealsRescued: number;
    totalKgSaved: number;
    co2PreventedKg: number;
    wasteReductionRate: number;
    pendingNgos: number;
    approvedNgos: number;
  };
  timeSeries: { label: string; meals: number; kg: number; co2: number }[];
  categoryBreakdown: { category: string; servings: number; kg: number; count: number }[];
  dietBreakdown: { name: string; value: number }[];
}
