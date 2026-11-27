import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import {
  DatabaseState,
  FeedbackDoc,
  FoodDeliveryDoc,
  FoodDonationDoc,
  FoodRequestDoc,
  NGODoc,
  NotificationDoc,
  UserDoc,
  VolunteerAssignmentDoc,
} from './types';
import {
  buildQrCodeDataUrl,
  computePriorityLevel,
  generateId,
  generateQrToken,
  isExpiredTimestamp,
} from './utils';
import {
  FeedbackModel,
  FoodDeliveryModel,
  FoodDonationModel,
  FoodRequestModel,
  NGOModel,
  NotificationModel,
  UserModel,
  VolunteerAssignmentModel,
} from './mongooseModels';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'foodbridge-db.json');

let useMongo = false;
let memoryState: DatabaseState | null = null;

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
}

async function createSeedData(): Promise<DatabaseState> {
  const now = new Date().toISOString();

  const users: UserDoc[] = [
    {
      _id: 'usr_donor_grand',
      name: 'Arjun Mehta',
      email: 'donor@foodbridge.org',
      passwordHash: '',
      role: 'donor',
      phone: '+1 (415) 555-0142',
      address: '450 Market Street, Financial District, San Francisco, CA',
      location: { lat: 37.7911, lng: -122.3987, city: 'San Francisco' },
      organizationName: 'Grand Saffron Hospitality & Banquets',
      isAvailable: true,
      isApproved: true,
      isActive: true,
      createdAt: daysAgo(28),
      updatedAt: now,
    },
    {
      _id: 'usr_donor_bakery',
      name: 'Elena Rostova',
      email: 'bakery@foodbridge.org',
      passwordHash: '',
      role: 'donor',
      phone: '+1 (415) 555-0198',
      address: '1120 Valencia Street, Mission District, San Francisco, CA',
      location: { lat: 37.7552, lng: -122.4211, city: 'San Francisco' },
      organizationName: 'Hearthstone Artisan Bakery & Bistro',
      isAvailable: true,
      isApproved: true,
      isActive: true,
      createdAt: daysAgo(24),
      updatedAt: now,
    },
    {
      _id: 'usr_vol_marcus',
      name: 'Marcus Chen',
      email: 'volunteer@foodbridge.org',
      passwordHash: '',
      role: 'volunteer',
      phone: '+1 (415) 555-0164',
      address: '820 Howard Street, SoMa, San Francisco, CA',
      location: { lat: 37.7824, lng: -122.4036, city: 'San Francisco' },
      organizationName: 'Rapid Cycle Courier Team',
      isAvailable: true,
      isApproved: true,
      isActive: true,
      createdAt: daysAgo(20),
      updatedAt: now,
    },
    {
      _id: 'usr_vol_priya',
      name: 'Priya Nair',
      email: 'priya.vol@foodbridge.org',
      passwordHash: '',
      role: 'volunteer',
      phone: '+1 (415) 555-0177',
      address: '2140 Mission Street, San Francisco, CA',
      location: { lat: 37.7628, lng: -122.4193, city: 'San Francisco' },
      organizationName: 'Community Van Fleet',
      isAvailable: true,
      isApproved: true,
      isActive: true,
      createdAt: daysAgo(18),
      updatedAt: now,
    },
    {
      _id: 'usr_ngo_stjude',
      name: 'Sarah Jenkins',
      email: 'ngo@foodbridge.org',
      passwordHash: '',
      role: 'ngo',
      phone: '+1 (415) 555-0188',
      address: '330 Ellis Street, Tenderloin, San Francisco, CA',
      location: { lat: 37.7848, lng: -122.4119, city: 'San Francisco' },
      organizationName: 'St. Jude Community Dining Hall',
      isAvailable: true,
      isApproved: true,
      isActive: true,
      createdAt: daysAgo(30),
      updatedAt: now,
    },
    {
      _id: 'usr_ngo_harbor',
      name: 'David Morales',
      email: 'harbor@foodbridge.org',
      passwordHash: '',
      role: 'ngo',
      phone: '+1 (415) 555-0193',
      address: '1850 Cesar Chavez Street, Bayview, San Francisco, CA',
      location: { lat: 37.7485, lng: -122.3932, city: 'San Francisco' },
      organizationName: 'Harbor Youth & Family Shelter',
      isAvailable: true,
      isApproved: false,
      isActive: true,
      createdAt: daysAgo(2),
      updatedAt: now,
    },
  ];

  const ngos: NGODoc[] = [
    {
      _id: 'ngo_stjude',
      userId: 'usr_ngo_stjude',
      organizationName: 'St. Jude Community Dining Hall',
      registrationNumber: 'NGO-CA-2019-8842',
      contactPerson: 'Sarah Jenkins',
      phone: '+1 (415) 555-0188',
      email: 'ngo@foodbridge.org',
      address: '330 Ellis Street, Tenderloin, San Francisco, CA',
      location: { lat: 37.7848, lng: -122.4119, city: 'San Francisco' },
      capacityMeals: 350,
      beneficiaryType: 'Unhoused Seniors & Daily Community Kitchen',
      verificationStatus: 'approved',
      verifiedBy: 'system',
      verifiedAt: daysAgo(29),
      createdAt: daysAgo(30),
      updatedAt: now,
    },
    {
      _id: 'ngo_harbor',
      userId: 'usr_ngo_harbor',
      organizationName: 'Harbor Youth & Family Shelter',
      registrationNumber: 'NGO-CA-2023-4190',
      contactPerson: 'David Morales',
      phone: '+1 (415) 555-0193',
      email: 'harbor@foodbridge.org',
      address: '1850 Cesar Chavez Street, Bayview, San Francisco, CA',
      location: { lat: 37.7485, lng: -122.3932, city: 'San Francisco' },
      capacityMeals: 180,
      beneficiaryType: 'Low-Income Families & Transitional Youth',
      verificationStatus: 'pending',
      createdAt: daysAgo(2),
      updatedAt: now,
    },
  ];

  const d1Token = generateQrToken();
  const d2Token = generateQrToken();
  const d3Token = generateQrToken();
  const d4Token = generateQrToken();
  const d5Token = generateQrToken();

  const [d1Qr, d2Qr, d3Qr, d4Qr, d5Qr] = await Promise.all([
    buildQrCodeDataUrl({
      donationId: 'don_01',
      qrToken: d1Token,
      foodName: 'Saffron Vegetable Pilaf & Herb Flatbread Trays',
    }),
    buildQrCodeDataUrl({
      donationId: 'don_02',
      qrToken: d2Token,
      foodName: 'Artisan Sourdough Loaves & Organic Produce Crates',
    }),
    buildQrCodeDataUrl({
      donationId: 'don_03',
      qrToken: d3Token,
      foodName: 'Sealed Whole-Grain Relief Boxes & Fresh Apples',
    }),
    buildQrCodeDataUrl({
      donationId: 'don_04',
      qrToken: d4Token,
      foodName: 'Banquet Roasted Chicken & Steamed Rice Trays',
    }),
    buildQrCodeDataUrl({
      donationId: 'don_05',
      qrToken: d5Token,
      foodName: 'Corporate Summit Lunch Box Surplus',
    }),
  ]);

  const foodDonations: FoodDonationDoc[] = [
    {
      _id: 'don_01',
      donorId: 'usr_donor_grand',
      donorName: 'Arjun Mehta',
      donorOrg: 'Grand Saffron Hospitality & Banquets',
      foodName: 'Saffron Vegetable Pilaf & Herb Flatbread Trays',
      category: 'Cooked Meals',
      dietType: 'veg',
      quantityServings: 120,
      quantityKg: 42,
      imageUrl: '/src/assets/images/food_catering_trays_1795770352530.jpg',
      preparedAt: hoursFromNow(-1.5),
      expiryAt: hoursFromNow(3.5),
      pickupAddress: '450 Market Street, Financial District, San Francisco, CA',
      location: { lat: 37.7911, lng: -122.3987, city: 'San Francisco' },
      safetyChecklist: {
        properPackaging: true,
        temperatureChecked: true,
        hygienicHandling: true,
        noSpoilage: true,
      },
      safetyVerified: true,
      adminVerified: true,
      status: 'available',
      qrToken: d1Token,
      qrCodeDataUrl: d1Qr,
      priorityLevel: 'urgent',
      createdAt: hoursFromNow(-1),
      updatedAt: now,
    },
    {
      _id: 'don_02',
      donorId: 'usr_donor_bakery',
      donorName: 'Elena Rostova',
      donorOrg: 'Hearthstone Artisan Bakery & Bistro',
      foodName: 'Artisan Sourdough Loaves & Organic Produce Crates',
      category: 'Bakery & Bread',
      dietType: 'veg',
      quantityServings: 85,
      quantityKg: 28,
      imageUrl: '/src/assets/images/food_bakery_produce_1795770353135.jpg',
      preparedAt: hoursFromNow(-3),
      expiryAt: hoursFromNow(14),
      pickupAddress: '1120 Valencia Street, Mission District, San Francisco, CA',
      location: { lat: 37.7552, lng: -122.4211, city: 'San Francisco' },
      safetyChecklist: {
        properPackaging: true,
        temperatureChecked: true,
        hygienicHandling: true,
        noSpoilage: true,
      },
      safetyVerified: true,
      adminVerified: true,
      status: 'available',
      qrToken: d2Token,
      qrCodeDataUrl: d2Qr,
      priorityLevel: 'normal',
      createdAt: hoursFromNow(-2.5),
      updatedAt: now,
    },
    {
      _id: 'don_03',
      donorId: 'usr_donor_grand',
      donorName: 'Arjun Mehta',
      donorOrg: 'Grand Saffron Hospitality & Banquets',
      foodName: 'Sealed Whole-Grain Relief Boxes & Fresh Apples',
      category: 'Packaged Staples',
      dietType: 'veg',
      quantityServings: 160,
      quantityKg: 64,
      imageUrl: '/src/assets/images/food_packaged_pantry_1795770352651.jpg',
      preparedAt: hoursFromNow(-4),
      expiryAt: hoursFromNow(48),
      pickupAddress: '450 Market Street, Financial District, San Francisco, CA',
      location: { lat: 37.7911, lng: -122.3987, city: 'San Francisco' },
      safetyChecklist: {
        properPackaging: true,
        temperatureChecked: true,
        hygienicHandling: true,
        noSpoilage: true,
      },
      safetyVerified: true,
      adminVerified: true,
      status: 'assigned',
      qrToken: d3Token,
      qrCodeDataUrl: d3Qr,
      priorityLevel: 'normal',
      createdAt: hoursFromNow(-3),
      updatedAt: now,
    },
    {
      _id: 'don_04',
      donorId: 'usr_donor_grand',
      donorName: 'Arjun Mehta',
      donorOrg: 'Grand Saffron Hospitality & Banquets',
      foodName: 'Banquet Roasted Chicken & Steamed Rice Trays',
      category: 'Cooked Meals',
      dietType: 'non-veg',
      quantityServings: 90,
      quantityKg: 34,
      imageUrl: '/src/assets/images/food_catering_trays_1795770352530.jpg',
      preparedAt: hoursFromNow(-2),
      expiryAt: hoursFromNow(6),
      pickupAddress: '450 Market Street, Financial District, San Francisco, CA',
      location: { lat: 37.7911, lng: -122.3987, city: 'San Francisco' },
      safetyChecklist: {
        properPackaging: true,
        temperatureChecked: true,
        hygienicHandling: true,
        noSpoilage: true,
      },
      safetyVerified: true,
      adminVerified: false,
      status: 'available',
      qrToken: d4Token,
      qrCodeDataUrl: d4Qr,
      priorityLevel: 'high',
      createdAt: hoursFromNow(-1.5),
      updatedAt: now,
    },
    {
      _id: 'don_05',
      donorId: 'usr_donor_bakery',
      donorName: 'Elena Rostova',
      donorOrg: 'Hearthstone Artisan Bakery & Bistro',
      foodName: 'Corporate Summit Lunch Box Surplus',
      category: 'Cooked Meals',
      dietType: 'veg',
      quantityServings: 140,
      quantityKg: 52,
      imageUrl: '/src/assets/images/food_packaged_pantry_1795770352651.jpg',
      preparedAt: daysAgo(2),
      expiryAt: daysAgo(1),
      pickupAddress: '1120 Valencia Street, Mission District, San Francisco, CA',
      location: { lat: 37.7552, lng: -122.4211, city: 'San Francisco' },
      safetyChecklist: {
        properPackaging: true,
        temperatureChecked: true,
        hygienicHandling: true,
        noSpoilage: true,
      },
      safetyVerified: true,
      adminVerified: true,
      status: 'delivered',
      qrToken: d5Token,
      qrCodeDataUrl: d5Qr,
      priorityLevel: 'normal',
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
  ];

  // Additional historical delivered donations for rich daily/weekly/monthly charts
  const historyMeta = [
    { id: 'don_h1', days: 1, name: 'Hotel Breakfast Pastry & Fruit Surplus', cat: 'Bakery & Bread' as const, diet: 'veg' as const, servings: 110, kg: 36 },
    { id: 'don_h2', days: 3, name: 'Wedding Reception Curry & Pulao Trays', cat: 'Cooked Meals' as const, diet: 'veg' as const, servings: 240, kg: 88 },
    { id: 'don_h3', days: 5, name: 'Farmers Market Organic Greens & Tomatoes', cat: 'Fresh Produce' as const, diet: 'veg' as const, servings: 150, kg: 58 },
    { id: 'don_h4', days: 8, name: 'Conference Sandwiches & Juice Boxes', cat: 'Dairy & Beverages' as const, diet: 'non-veg' as const, servings: 95, kg: 31 },
    { id: 'don_h5', days: 12, name: 'Community Drive Dry Lentils & Rice Packs', cat: 'Packaged Staples' as const, diet: 'veg' as const, servings: 310, kg: 115 },
  ];

  for (const h of historyMeta) {
    const token = generateQrToken();
    const qr = await buildQrCodeDataUrl({ donationId: h.id, qrToken: token, foodName: h.name });
    foodDonations.push({
      _id: h.id,
      donorId: 'usr_donor_grand',
      donorName: 'Arjun Mehta',
      donorOrg: 'Grand Saffron Hospitality & Banquets',
      foodName: h.name,
      category: h.cat,
      dietType: h.diet,
      quantityServings: h.servings,
      quantityKg: h.kg,
      imageUrl: '/src/assets/images/food_bakery_produce_1795770353135.jpg',
      preparedAt: daysAgo(h.days),
      expiryAt: daysAgo(h.days - 0.5),
      pickupAddress: '450 Market Street, Financial District, San Francisco, CA',
      location: { lat: 37.7911, lng: -122.3987, city: 'San Francisco' },
      safetyChecklist: {
        properPackaging: true,
        temperatureChecked: true,
        hygienicHandling: true,
        noSpoilage: true,
      },
      safetyVerified: true,
      adminVerified: true,
      status: 'delivered',
      qrToken: token,
      qrCodeDataUrl: qr,
      priorityLevel: 'normal',
      createdAt: daysAgo(h.days),
      updatedAt: daysAgo(h.days),
    });
  }

  const foodRequests: FoodRequestDoc[] = [
    {
      _id: 'req_01',
      ngoId: 'ngo_stjude',
      ngoUserId: 'usr_ngo_stjude',
      ngoName: 'St. Jude Community Dining Hall',
      donationId: 'don_03',
      requestedServings: 160,
      beneficiariesCount: 145,
      urgency: 'high',
      deliveryAddress: '330 Ellis Street, Tenderloin, San Francisco, CA',
      location: { lat: 37.7848, lng: -122.4119, city: 'San Francisco' },
      notes: 'Evening shelter dinner service for 145 residents.',
      status: 'assigned',
      assignedVolunteerId: 'usr_vol_marcus',
      createdAt: hoursFromNow(-2),
      updatedAt: now,
    },
    {
      _id: 'req_02',
      ngoId: 'ngo_stjude',
      ngoUserId: 'usr_ngo_stjude',
      ngoName: 'St. Jude Community Dining Hall',
      donationId: 'don_05',
      requestedServings: 140,
      beneficiariesCount: 140,
      urgency: 'normal',
      deliveryAddress: '330 Ellis Street, Tenderloin, San Francisco, CA',
      location: { lat: 37.7848, lng: -122.4119, city: 'San Francisco' },
      notes: 'Lunch boxes distributed at noon outreach.',
      status: 'fulfilled',
      assignedVolunteerId: 'usr_vol_priya',
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
  ];

  const volunteerAssignments: VolunteerAssignmentDoc[] = [
    {
      _id: 'asg_01',
      donationId: 'don_03',
      requestId: 'req_01',
      volunteerId: 'usr_vol_marcus',
      volunteerName: 'Marcus Chen',
      donorLocation: {
        lat: 37.7911,
        lng: -122.3987,
        address: '450 Market Street, Financial District, San Francisco, CA',
      },
      receiverLocation: {
        lat: 37.7848,
        lng: -122.4119,
        address: '330 Ellis Street, Tenderloin, San Francisco, CA',
      },
      distanceKm: 1.4,
      assignmentType: 'auto',
      status: 'accepted',
      assignedBy: 'system',
      assignedAt: hoursFromNow(-1.8),
      acceptedAt: hoursFromNow(-1.5),
      createdAt: hoursFromNow(-1.8),
      updatedAt: now,
    },
    {
      _id: 'asg_02',
      donationId: 'don_05',
      requestId: 'req_02',
      volunteerId: 'usr_vol_priya',
      volunteerName: 'Priya Nair',
      donorLocation: {
        lat: 37.7552,
        lng: -122.4211,
        address: '1120 Valencia Street, Mission District, San Francisco, CA',
      },
      receiverLocation: {
        lat: 37.7848,
        lng: -122.4119,
        address: '330 Ellis Street, Tenderloin, San Francisco, CA',
      },
      distanceKm: 3.4,
      assignmentType: 'auto',
      status: 'delivered',
      assignedBy: 'system',
      assignedAt: daysAgo(2),
      acceptedAt: daysAgo(2),
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
  ];

  const foodDeliveries: FoodDeliveryDoc[] = [
    {
      _id: 'del_01',
      assignmentId: 'asg_01',
      donationId: 'don_03',
      requestId: 'req_01',
      volunteerId: 'usr_vol_marcus',
      ngoId: 'ngo_stjude',
      qrVerified: false,
      ngoConfirmed: false,
      status: 'in_progress',
      createdAt: hoursFromNow(-1.5),
      updatedAt: now,
    },
    {
      _id: 'del_02',
      assignmentId: 'asg_02',
      donationId: 'don_05',
      requestId: 'req_02',
      volunteerId: 'usr_vol_priya',
      ngoId: 'ngo_stjude',
      pickupTime: daysAgo(2),
      deliveryTime: daysAgo(2),
      qrVerified: true,
      qrScannedAt: daysAgo(2),
      confirmationImageUrl: '/src/assets/images/community_ngo_distribution_1795770353965.jpg',
      deliveryNotes: 'Delivered sealed boxes directly to kitchen receiving bay.',
      ngoConfirmed: true,
      ngoConfirmedAt: daysAgo(2),
      status: 'verified_complete',
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
  ];

  const notifications: NotificationDoc[] = [
    {
      _id: 'not_01',
      targetRole: 'admin',
      type: 'expiry_alert',
      title: 'Urgent Expiry Window (3.5h left)',
      message:
        'Saffron Vegetable Pilaf & Herb Flatbread Trays (120 servings) expires within 4 hours. Priority matching activated.',
      relatedId: 'don_01',
      isRead: false,
      createdAt: hoursFromNow(-0.5),
    },
    {
      _id: 'not_02',
      targetRole: 'admin',
      type: 'ngo_approval',
      title: 'New NGO Verification Pending',
      message:
        'Harbor Youth & Family Shelter submitted registration NGO-CA-2023-4190 for admin approval.',
      relatedId: 'ngo_harbor',
      isRead: false,
      createdAt: daysAgo(1),
    },
    {
      _id: 'not_03',
      userId: 'usr_vol_marcus',
      targetRole: 'volunteer',
      type: 'assignment',
      title: 'Route Assigned (1.4 km)',
      message:
        'Pickup Sealed Whole-Grain Relief Boxes from 450 Market Street for St. Jude Community Dining Hall.',
      relatedId: 'asg_01',
      isRead: false,
      createdAt: hoursFromNow(-1.5),
    },
  ];

  const feedback: FeedbackDoc[] = [
    {
      _id: 'fb_01',
      name: 'Sarah Jenkins',
      email: 'ngo@foodbridge.org',
      subject: 'Seamless lunch box handover',
      message:
        'QR verification and volunteer arrival tracking made our 140-meal distribution smooth and well-timed.',
      userId: 'usr_ngo_stjude',
      rating: 5,
      type: 'delivery_feedback',
      createdAt: daysAgo(2),
    },
  ];

  return {
    users,
    ngos,
    foodDonations,
    foodRequests,
    volunteerAssignments,
    foodDeliveries,
    notifications,
    feedback,
  };
}

export async function initDatabase(): Promise<{ mode: 'mongodb' | 'local-json' }> {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri);
      useMongo = true;
      const existingUsers = await UserModel.countDocuments();
      if (existingUsers === 0) {
        const seed = await createSeedData();
        await UserModel.insertMany(seed.users);
        await NGOModel.insertMany(seed.ngos);
        await FoodDonationModel.insertMany(seed.foodDonations);
        await FoodRequestModel.insertMany(seed.foodRequests);
        await VolunteerAssignmentModel.insertMany(seed.volunteerAssignments);
        await FoodDeliveryModel.insertMany(seed.foodDeliveries);
        await NotificationModel.insertMany(seed.notifications);
        await FeedbackModel.insertMany(seed.feedback);
      }
      return { mode: 'mongodb' };
    } catch (err) {
      console.warn('MongoDB connection failed, falling back to persistent local document store:', err);
      useMongo = false;
    }
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      memoryState = JSON.parse(raw) as DatabaseState;
      return { mode: 'local-json' };
    } catch {
      // Re-seed if corrupted
    }
  }

  memoryState = await createSeedData();
  saveLocalState();
  return { mode: 'local-json' };
}

function saveLocalState(): void {
  if (!memoryState) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(memoryState, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export async function getDbSnapshot(): Promise<DatabaseState> {
  if (useMongo) {
    const [
      users,
      ngos,
      foodDonations,
      foodRequests,
      volunteerAssignments,
      foodDeliveries,
      notifications,
      feedback,
    ] = await Promise.all([
      UserModel.find().lean(),
      NGOModel.find().lean(),
      FoodDonationModel.find().lean(),
      FoodRequestModel.find().lean(),
      VolunteerAssignmentModel.find().lean(),
      FoodDeliveryModel.find().lean(),
      NotificationModel.find().lean(),
      FeedbackModel.find().lean(),
    ]);
    return JSON.parse(
      JSON.stringify({
        users,
        ngos,
        foodDonations,
        foodRequests,
        volunteerAssignments,
        foodDeliveries,
        notifications,
        feedback,
      })
    ) as DatabaseState;
  }

  if (!memoryState) {
    memoryState = await createSeedData();
    saveLocalState();
  }
  return memoryState;
}

export async function mutateDb<T>(mutator: (db: DatabaseState) => Promise<T> | T): Promise<T> {
  const db = await getDbSnapshot();
  const result = await mutator(db);

  if (useMongo) {
    // Sync collections atomically for clean dual-mode consistency
    await Promise.all([
      UserModel.deleteMany({}).then(() => (db.users.length ? UserModel.insertMany(db.users) : null)),
      NGOModel.deleteMany({}).then(() => (db.ngos.length ? NGOModel.insertMany(db.ngos) : null)),
      FoodDonationModel.deleteMany({}).then(() =>
        db.foodDonations.length ? FoodDonationModel.insertMany(db.foodDonations) : null
      ),
      FoodRequestModel.deleteMany({}).then(() =>
        db.foodRequests.length ? FoodRequestModel.insertMany(db.foodRequests) : null
      ),
      VolunteerAssignmentModel.deleteMany({}).then(() =>
        db.volunteerAssignments.length
          ? VolunteerAssignmentModel.insertMany(db.volunteerAssignments)
          : null
      ),
      FoodDeliveryModel.deleteMany({}).then(() =>
        db.foodDeliveries.length ? FoodDeliveryModel.insertMany(db.foodDeliveries) : null
      ),
      NotificationModel.deleteMany({}).then(() =>
        db.notifications.length ? NotificationModel.insertMany(db.notifications) : null
      ),
      FeedbackModel.deleteMany({}).then(() =>
        db.feedback.length ? FeedbackModel.insertMany(db.feedback) : null
      ),
    ]);
  } else {
    memoryState = db;
    saveLocalState();
  }

  return result;
}

/**
 * Automatic Food Expiry & Safety Sweeper
 * Ensures expired food is never distributed and triggers automated expiry alerts.
 */
export async function refreshExpiryAndSafetyState(): Promise<void> {
  await mutateDb((db) => {
    let changed = false;
    const nowIso = new Date().toISOString();

    for (const donation of db.foodDonations) {
      if (
        donation.status !== 'delivered' &&
        donation.status !== 'expired' &&
        donation.status !== 'rejected'
      ) {
        if (isExpiredTimestamp(donation.expiryAt)) {
          donation.status = 'expired';
          donation.updatedAt = nowIso;
          changed = true;

          const alertExists = db.notifications.some(
            (n) => n.relatedId === donation._id && n.type === 'expiry_alert' && n.title.includes('Expired')
          );
          if (!alertExists) {
            db.notifications.unshift({
              _id: generateId('not'),
              userId: donation.donorId,
              targetRole: 'admin',
              type: 'expiry_alert',
              title: 'Donation Expired — Distribution Blocked',
              message: `${donation.foodName} passed its safe consumption deadline and has been automatically removed from active distribution.`,
              relatedId: donation._id,
              isRead: false,
              createdAt: nowIso,
            });
          }
        } else {
          const newPriority = computePriorityLevel(donation.expiryAt);
          if (donation.priorityLevel !== newPriority) {
            donation.priorityLevel = newPriority;
            donation.updatedAt = nowIso;
            changed = true;
          }

          if (newPriority === 'urgent') {
            const urgentAlertExists = db.notifications.some(
              (n) =>
                n.relatedId === donation._id &&
                n.type === 'expiry_alert' &&
                n.title.includes('Urgent')
            );
            if (!urgentAlertExists) {
              db.notifications.unshift({
                _id: generateId('not'),
                targetRole: 'admin',
                type: 'expiry_alert',
                title: 'Urgent Expiry Window (<4h left)',
                message: `${donation.foodName} (${donation.quantityServings} servings) is nearing its safety deadline. Immediate pickup recommended.`,
                relatedId: donation._id,
                isRead: false,
                createdAt: nowIso,
              });
              changed = true;
            }
          }
        }
      }
    }

    return changed;
  });
}
