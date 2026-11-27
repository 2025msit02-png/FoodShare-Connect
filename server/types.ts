export type UserRole = 'admin' | 'donor' | 'volunteer' | 'ngo';

export interface GeoLocation {
  lat: number;
  lng: number;
  city: string;
}

export interface UserDoc {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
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
}

export type SafeUser = Omit<UserDoc, 'passwordHash'>;

export type NGOVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface NGODoc {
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
  verificationStatus: NGOVerificationStatus;
  rejectionReason?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type FoodCategory =
  | 'Cooked Meals'
  | 'Bakery & Bread'
  | 'Fresh Produce'
  | 'Packaged Staples'
  | 'Dairy & Beverages';

export type DietType = 'veg' | 'non-veg';

export type DonationStatus =
  | 'available'
  | 'requested'
  | 'assigned'
  | 'picked_up'
  | 'delivered'
  | 'expired'
  | 'rejected';

export type PriorityLevel = 'urgent' | 'high' | 'normal';

export interface SafetyChecklist {
  properPackaging: boolean;
  temperatureChecked: boolean;
  hygienicHandling: boolean;
  noSpoilage: boolean;
}

export interface FoodDonationDoc {
  _id: string;
  donorId: string;
  donorName: string;
  donorOrg: string;
  foodName: string;
  category: FoodCategory;
  dietType: DietType;
  quantityServings: number;
  quantityKg: number;
  imageUrl: string;
  preparedAt: string;
  expiryAt: string;
  pickupAddress: string;
  location: GeoLocation;
  safetyChecklist: SafetyChecklist;
  safetyVerified: boolean;
  adminVerified: boolean;
  rejectionReason?: string;
  status: DonationStatus;
  qrToken: string;
  qrCodeDataUrl: string;
  priorityLevel: PriorityLevel;
  createdAt: string;
  updatedAt: string;
}

export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'assigned'
  | 'fulfilled'
  | 'cancelled'
  | 'rejected';

export type UrgencyLevel = 'critical' | 'high' | 'normal';

export interface FoodRequestDoc {
  _id: string;
  ngoId: string;
  ngoUserId: string;
  ngoName: string;
  donationId: string;
  requestedServings: number;
  beneficiariesCount: number;
  urgency: UrgencyLevel;
  deliveryAddress: string;
  location: GeoLocation;
  notes?: string;
  status: RequestStatus;
  assignedVolunteerId?: string;
  createdAt: string;
  updatedAt: string;
}

export type AssignmentStatus =
  | 'pending'
  | 'accepted'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'declined';

export interface VolunteerAssignmentDoc {
  _id: string;
  donationId: string;
  requestId?: string;
  volunteerId: string;
  volunteerName: string;
  donorLocation: {
    lat: number;
    lng: number;
    address: string;
  };
  receiverLocation: {
    lat: number;
    lng: number;
    address: string;
  };
  distanceKm: number;
  assignmentType: 'auto' | 'manual';
  status: AssignmentStatus;
  assignedBy: string;
  assignedAt: string;
  acceptedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type DeliveryStatus = 'in_progress' | 'delivered' | 'verified_complete';

export interface FoodDeliveryDoc {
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
  status: DeliveryStatus;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'expiry_alert'
  | 'assignment'
  | 'request_update'
  | 'ngo_approval'
  | 'safety_alert'
  | 'delivery';

export interface NotificationDoc {
  _id: string;
  userId?: string;
  targetRole?: UserRole;
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface FeedbackDoc {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  userId?: string;
  rating?: number;
  type: 'contact' | 'delivery_feedback';
  createdAt: string;
}

export interface DatabaseState {
  users: UserDoc[];
  ngos: NGODoc[];
  foodDonations: FoodDonationDoc[];
  foodRequests: FoodRequestDoc[];
  volunteerAssignments: VolunteerAssignmentDoc[];
  foodDeliveries: FoodDeliveryDoc[];
  notifications: NotificationDoc[];
  feedback: FeedbackDoc[];
}
