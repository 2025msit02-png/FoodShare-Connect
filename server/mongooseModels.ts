import mongoose, { Schema } from 'mongoose';

const GeoLocationSchema = new Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    city: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const UserSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'donor', 'volunteer', 'ngo'], required: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    location: { type: GeoLocationSchema, required: true },
    organizationName: { type: String, trim: true },
    isAvailable: { type: Boolean, default: true },
    isApproved: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const NGOSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, ref: 'User', required: true },
    organizationName: { type: String, required: true, trim: true },
    registrationNumber: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    address: { type: String, required: true, trim: true },
    location: { type: GeoLocationSchema, required: true },
    capacityMeals: { type: Number, required: true, min: 1 },
    beneficiaryType: { type: String, required: true, trim: true },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    rejectionReason: { type: String },
    verifiedBy: { type: String, ref: 'User' },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

const FoodDonationSchema = new Schema(
  {
    _id: { type: String, required: true },
    donorId: { type: String, ref: 'User', required: true },
    donorName: { type: String, required: true },
    donorOrg: { type: String, required: true },
    foodName: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Cooked Meals', 'Bakery & Bread', 'Fresh Produce', 'Packaged Staples', 'Dairy & Beverages'],
      required: true,
    },
    dietType: { type: String, enum: ['veg', 'non-veg'], required: true },
    quantityServings: { type: Number, required: true, min: 1 },
    quantityKg: { type: Number, required: true, min: 0.5 },
    imageUrl: { type: String, required: true },
    preparedAt: { type: Date, required: true },
    expiryAt: { type: Date, required: true },
    pickupAddress: { type: String, required: true },
    location: { type: GeoLocationSchema, required: true },
    safetyChecklist: {
      properPackaging: { type: Boolean, required: true },
      temperatureChecked: { type: Boolean, required: true },
      hygienicHandling: { type: Boolean, required: true },
      noSpoilage: { type: Boolean, required: true },
    },
    safetyVerified: { type: Boolean, default: false },
    adminVerified: { type: Boolean, default: false },
    rejectionReason: { type: String },
    status: {
      type: String,
      enum: ['available', 'requested', 'assigned', 'picked_up', 'delivered', 'expired', 'rejected'],
      default: 'available',
    },
    qrToken: { type: String, required: true, unique: true },
    qrCodeDataUrl: { type: String, required: true },
    priorityLevel: { type: String, enum: ['urgent', 'high', 'normal'], default: 'normal' },
  },
  { timestamps: true }
);

const FoodRequestSchema = new Schema(
  {
    _id: { type: String, required: true },
    ngoId: { type: String, ref: 'NGO', required: true },
    ngoUserId: { type: String, ref: 'User', required: true },
    ngoName: { type: String, required: true },
    donationId: { type: String, ref: 'FoodDonation', required: true },
    requestedServings: { type: Number, required: true, min: 1 },
    beneficiariesCount: { type: Number, required: true, min: 1 },
    urgency: { type: String, enum: ['critical', 'high', 'normal'], default: 'normal' },
    deliveryAddress: { type: String, required: true },
    location: { type: GeoLocationSchema, required: true },
    notes: { type: String },
    status: {
      type: String,
      enum: ['pending', 'approved', 'assigned', 'fulfilled', 'cancelled', 'rejected'],
      default: 'pending',
    },
    assignedVolunteerId: { type: String, ref: 'User' },
  },
  { timestamps: true }
);

const VolunteerAssignmentSchema = new Schema(
  {
    _id: { type: String, required: true },
    donationId: { type: String, ref: 'FoodDonation', required: true },
    requestId: { type: String, ref: 'FoodRequest' },
    volunteerId: { type: String, ref: 'User', required: true },
    volunteerName: { type: String, required: true },
    donorLocation: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      address: { type: String, required: true },
    },
    receiverLocation: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      address: { type: String, required: true },
    },
    distanceKm: { type: Number, required: true },
    assignmentType: { type: String, enum: ['auto', 'manual'], required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'picked_up', 'in_transit', 'delivered', 'declined'],
      default: 'pending',
    },
    assignedBy: { type: String, ref: 'User', required: true },
    assignedAt: { type: Date, default: Date.now },
    acceptedAt: { type: Date },
  },
  { timestamps: true }
);

const FoodDeliverySchema = new Schema(
  {
    _id: { type: String, required: true },
    assignmentId: { type: String, ref: 'VolunteerAssignment', required: true },
    donationId: { type: String, ref: 'FoodDonation', required: true },
    requestId: { type: String, ref: 'FoodRequest' },
    volunteerId: { type: String, ref: 'User', required: true },
    ngoId: { type: String, ref: 'NGO' },
    pickupTime: { type: Date },
    deliveryTime: { type: Date },
    qrVerified: { type: Boolean, default: false },
    qrScannedAt: { type: Date },
    confirmationImageUrl: { type: String },
    deliveryNotes: { type: String },
    ngoConfirmed: { type: Boolean, default: false },
    ngoConfirmedAt: { type: Date },
    status: {
      type: String,
      enum: ['in_progress', 'delivered', 'verified_complete'],
      default: 'in_progress',
    },
  },
  { timestamps: true }
);

const NotificationSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, ref: 'User' },
    targetRole: { type: String, enum: ['admin', 'donor', 'volunteer', 'ngo'] },
    type: {
      type: String,
      enum: ['expiry_alert', 'assignment', 'request_update', 'ngo_approval', 'safety_alert', 'delivery'],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    relatedId: { type: String },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const FeedbackSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    userId: { type: String, ref: 'User' },
    rating: { type: Number, min: 1, max: 5 },
    type: { type: String, enum: ['contact', 'delivery_feedback'], default: 'contact' },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const NGOModel = mongoose.models.NGO || mongoose.model('NGO', NGOSchema);
export const FoodDonationModel =
  mongoose.models.FoodDonation || mongoose.model('FoodDonation', FoodDonationSchema);
export const FoodRequestModel =
  mongoose.models.FoodRequest || mongoose.model('FoodRequest', FoodRequestSchema);
export const VolunteerAssignmentModel =
  mongoose.models.VolunteerAssignment ||
  mongoose.model('VolunteerAssignment', VolunteerAssignmentSchema);
export const FoodDeliveryModel =
  mongoose.models.FoodDelivery || mongoose.model('FoodDelivery', FoodDeliverySchema);
export const NotificationModel =
  mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const FeedbackModel =
  mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema);
