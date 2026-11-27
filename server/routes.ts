import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import express, { Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { AuthenticatedRequest, requireAuth, requireRole, signAuthToken } from './auth';
import { getDbSnapshot, mutateDb, refreshExpiryAndSafetyState } from './db';
import {
  FoodCategory,
  FoodDonationDoc,
  NGODoc,
  UserDoc,
  UserRole,
} from './types';
import {
  buildQrCodeDataUrl,
  calculateDistanceKm,
  computePriorityLevel,
  generateId,
  generateQrToken,
  isExpiredTimestamp,
  isSafeImageUrl,
  isSafetyChecklistComplete,
  isValidEmail,
  sanitizeString,
  toSafeUser,
} from './utils';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME[file.mimetype] || '.jpg';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images up to 5MB are allowed.'));
    }
  },
});

const VALID_CATEGORIES: FoodCategory[] = [
  'Cooked Meals',
  'Bakery & Bread',
  'Fresh Produce',
  'Packaged Staples',
  'Dairy & Beverages',
];

export function createApiRouter(): express.Router {
  const router = express.Router();

  // Health check
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'FoodBridge API', timestamp: new Date().toISOString() });
  });

  // Public impact stats
  router.get('/stats/public', async (_req: Request, res: Response) => {
    await refreshExpiryAndSafetyState();
    const db = await getDbSnapshot();
    const delivered = db.foodDonations.filter((d) => d.status === 'delivered');
    const active = db.foodDonations.filter(
      (d) => (d.status === 'available' || d.status === 'requested') && !isExpiredTimestamp(d.expiryAt)
    );
    const totalMealsRescued = delivered.reduce((sum, d) => sum + d.quantityServings, 0);
    const totalKgSaved = Math.round(delivered.reduce((sum, d) => sum + d.quantityKg, 0));
    const co2PreventedKg = Math.round(totalKgSaved * 2.5);
    const approvedNgos = db.ngos.filter((n) => n.verificationStatus === 'approved').length;
    const activeVolunteers = db.users.filter((u) => u.role === 'volunteer' && u.isActive).length;

    res.json({
      totalMealsRescued,
      totalKgSaved,
      co2PreventedKg,
      approvedNgos,
      activeVolunteers,
      activeDonationsCount: active.length,
      completedDeliveriesCount: db.foodDeliveries.filter(
        (d) => d.status === 'delivered' || d.status === 'verified_complete'
      ).length,
    });
  });

  // Auth status (checks if an admin account has been claimed or ADMIN_PASSCODE is configured)
  router.get('/auth/status', async (_req: Request, res: Response) => {
    const db = await getDbSnapshot();
    const adminUser = db.users.find((u) => u.role === 'admin' && Boolean(u.passwordHash));
    const passcodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    res.json({
      adminClaimed: Boolean(adminUser),
      adminPasscodeConfigured: passcodeConfigured,
    });
  });

  // First-run Admin claim or ADMIN_PASSCODE verification
  router.post('/auth/admin-claim', async (req: Request, res: Response) => {
    const email = sanitizeString(req.body?.email, 120).toLowerCase() || 'admin@foodbridge.org';
    const name = sanitizeString(req.body?.name, 80) || 'System Administrator';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
      return;
    }

    const configuredPasscode = process.env.ADMIN_PASSCODE?.trim();
    const db = await getDbSnapshot();
    const existingAdmin = db.users.find((u) => u.role === 'admin' && Boolean(u.passwordHash));

    if (configuredPasscode) {
      if (password !== configuredPasscode) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
    } else if (existingAdmin) {
      res.status(403).json({
        error: 'Admin access has already been claimed. Please sign in with your admin password.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();

    const adminUser = await mutateDb((state) => {
      const found = state.users.find((u) => u.role === 'admin');
      if (found) {
        found.email = email;
        found.name = name;
        found.passwordHash = passwordHash;
        found.updatedAt = now;
        return found;
      }
      const created: UserDoc = {
        _id: generateId('usr_admin'),
        name,
        email,
        passwordHash,
        role: 'admin',
        phone: '+1 (415) 555-0100',
        address: 'FoodBridge Operations Hub, San Francisco, CA',
        location: { lat: 37.7749, lng: -122.4194, city: 'San Francisco' },
        organizationName: 'FoodBridge Central Operations',
        isAvailable: true,
        isApproved: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      state.users.push(created);
      return created;
    });

    const token = signAuthToken(adminUser);
    res.status(201).json({ token, user: toSafeUser(adminUser) });
  });

  // Standard Registration (Donor, Volunteer, NGO)
  router.post('/auth/register', async (req: Request, res: Response) => {
    const name = sanitizeString(req.body?.name, 80);
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role as UserRole;
    const phone = sanitizeString(req.body?.phone, 30);
    const address = sanitizeString(req.body?.address, 200);
    const organizationName = sanitizeString(req.body?.organizationName, 120);
    const city = sanitizeString(req.body?.city, 60) || 'San Francisco';
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);

    if (!name || !isValidEmail(email) || password.length < 6 || !phone || !address) {
      res.status(400).json({
        error: 'Name, valid email, 6+ char password, phone, and address are required.',
      });
      return;
    }

    if (!['donor', 'volunteer', 'ngo'].includes(role)) {
      res.status(400).json({ error: 'Invalid registration role selected.' });
      return;
    }

    const db = await getDbSnapshot();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const validLat = Number.isFinite(lat) && lat >= -90 && lat <= 90 ? lat : 37.7749;
    const validLng = Number.isFinite(lng) && lng >= -180 && lng <= 180 ? lng : -122.4194;
    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();

    const result = await mutateDb((state) => {
      const newUser: UserDoc = {
        _id: generateId('usr'),
        name,
        email,
        passwordHash,
        role,
        phone,
        address,
        location: { lat: validLat, lng: validLng, city },
        organizationName: organizationName || (role === 'donor' ? `${name} Kitchen` : undefined),
        isAvailable: true,
        isApproved: role !== 'ngo',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      state.users.push(newUser);

      let newNgo: NGODoc | undefined;
      if (role === 'ngo') {
        const regNumber = sanitizeString(req.body?.registrationNumber, 60) || `NGO-${Date.now().toString().slice(-6)}`;
        const capacityMeals = Math.max(10, Number(req.body?.capacityMeals) || 100);
        const beneficiaryType =
          sanitizeString(req.body?.beneficiaryType, 120) || 'Community Families & Shelters';

        newNgo = {
          _id: generateId('ngo'),
          userId: newUser._id,
          organizationName: organizationName || `${name} Foundation`,
          registrationNumber: regNumber,
          contactPerson: name,
          phone,
          email,
          address,
          location: { lat: validLat, lng: validLng, city },
          capacityMeals,
          beneficiaryType,
          verificationStatus: 'pending',
          createdAt: now,
          updatedAt: now,
        };
        state.ngos.push(newNgo);

        state.notifications.unshift({
          _id: generateId('not'),
          targetRole: 'admin',
          type: 'ngo_approval',
          title: 'New NGO Registration Pending',
          message: `${newNgo.organizationName} (${newNgo.registrationNumber}) awaits admin verification.`,
          relatedId: newNgo._id,
          isRead: false,
          createdAt: now,
        });
      }

      return { user: newUser, ngo: newNgo };
    });

    const token = signAuthToken(result.user);
    res.status(201).json({
      token,
      user: toSafeUser(result.user),
      ngo: result.ngo || null,
    });
  });

  // Login
  router.post('/auth/login', async (req: Request, res: Response) => {
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = await getDbSnapshot();
    const user = db.users.find((u) => u.email.toLowerCase() === email);

    // Special handling if ADMIN_PASSCODE env var is configured for admin login
    const configuredAdminPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (
      configuredAdminPasscode &&
      user?.role === 'admin' &&
      password === configuredAdminPasscode
    ) {
      const token = signAuthToken(user);
      res.json({ token, user: toSafeUser(user), ngo: null });
      return;
    }

    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }

    const ngo = user.role === 'ngo' ? db.ngos.find((n) => n.userId === user._id) || null : null;
    const token = signAuthToken(user);
    res.json({ token, user: toSafeUser(user), ngo });
  });

  // Non-admin sandbox role explorer (explicitly blocks 'admin')
  router.post('/auth/sandbox-role', async (req: Request, res: Response) => {
    const role = req.body?.role;
    if (role !== 'donor' && role !== 'volunteer' && role !== 'ngo') {
      res.status(403).json({
        error: 'Sandbox quick access is only permitted for Donor, Volunteer, or NGO roles.',
      });
      return;
    }

    const db = await getDbSnapshot();
    const targetEmail =
      role === 'donor'
        ? 'donor@foodbridge.org'
        : role === 'volunteer'
        ? 'volunteer@foodbridge.org'
        : 'ngo@foodbridge.org';

    const user = db.users.find((u) => u.email === targetEmail && u.role === role);
    if (!user) {
      res.status(404).json({ error: 'Demo profile not found.' });
      return;
    }

    const ngo = role === 'ngo' ? db.ngos.find((n) => n.userId === user._id) || null : null;
    const token = signAuthToken(user);
    res.json({ token, user: toSafeUser(user), ngo });
  });

  // Current authenticated user
  router.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const db = await getDbSnapshot();
    const ngo =
      req.user!.role === 'ngo'
        ? db.ngos.find((n) => n.userId === req.user!._id) || null
        : null;
    res.json({ user: req.user, ngo });
  });

  // Secure image upload
  router.post(
    '/upload',
    requireAuth,
    (req: AuthenticatedRequest, res: Response, next) => {
      upload.single('image')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Image upload failed.' });
          return;
        }
        next();
      });
    },
    (req: AuthenticatedRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'No image file provided.' });
        return;
      }
      res.status(201).json({
        url: `/uploads/${path.basename(req.file.filename)}`,
        size: req.file.size,
        mimetype: req.file.mimetype,
      });
    }
  );

  // List food donations with proximity matching & expiry sweep
  router.get('/donations', async (req: Request, res: Response) => {
    await refreshExpiryAndSafetyState();
    const db = await getDbSnapshot();

    const category = sanitizeString(req.query.category, 40);
    const dietType = sanitizeString(req.query.dietType, 20);
    const status = sanitizeString(req.query.status, 30);
    const search = sanitizeString(req.query.search, 80).toLowerCase();
    const donorId = sanitizeString(req.query.donorId, 60);
    const refLat = Number(req.query.lat);
    const refLng = Number(req.query.lng);
    const hasCoords = Number.isFinite(refLat) && Number.isFinite(refLng);

    let list = [...db.foodDonations];

    if (category && category !== 'all') {
      list = list.filter((d) => d.category === category);
    }
    if (dietType && dietType !== 'all') {
      list = list.filter((d) => d.dietType === dietType);
    }
    if (status && status !== 'all') {
      list = list.filter((d) => d.status === status);
    }
    if (donorId) {
      list = list.filter((d) => d.donorId === donorId);
    }
    if (search) {
      list = list.filter(
        (d) =>
          d.foodName.toLowerCase().includes(search) ||
          d.donorOrg.toLowerCase().includes(search) ||
          d.pickupAddress.toLowerCase().includes(search)
      );
    }

    const enriched = list.map((d) => ({
      ...d,
      distanceKm: hasCoords
        ? calculateDistanceKm(refLat, refLng, d.location.lat, d.location.lng)
        : undefined,
    }));

    // Sort priority: urgent first, then distance or newest
    const priorityRank: Record<string, number> = { urgent: 0, high: 1, normal: 2 };
    enriched.sort((a, b) => {
      const pDiff = (priorityRank[a.priorityLevel] ?? 2) - (priorityRank[b.priorityLevel] ?? 2);
      if (pDiff !== 0) return pDiff;
      if (a.distanceKm !== undefined && b.distanceKm !== undefined) {
        return a.distanceKm - b.distanceKm;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    res.json({ donations: enriched });
  });

  // Get single donation with linked tracking data
  router.get('/donations/:id', async (req: Request, res: Response) => {
    await refreshExpiryAndSafetyState();
    const db = await getDbSnapshot();
    const donation = db.foodDonations.find((d) => d._id === req.params.id);
    if (!donation) {
      res.status(404).json({ error: 'Donation not found.' });
      return;
    }
    const requests = db.foodRequests.filter((r) => r.donationId === donation._id);
    const assignment = db.volunteerAssignments.find((a) => a.donationId === donation._id) || null;
    const delivery = db.foodDeliveries.find((del) => del.donationId === donation._id) || null;

    res.json({ donation, requests, assignment, delivery });
  });

  // Create food donation (Donor or Admin)
  router.post(
    '/donations',
    requireAuth,
    requireRole('donor', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const foodName = sanitizeString(req.body?.foodName, 140);
      const category = req.body?.category as FoodCategory;
      const dietType = req.body?.dietType;
      const quantityServings = Number(req.body?.quantityServings);
      const quantityKg = Number(req.body?.quantityKg);
      const preparedAt = sanitizeString(req.body?.preparedAt, 60);
      const expiryAt = sanitizeString(req.body?.expiryAt, 60);
      const pickupAddress = sanitizeString(req.body?.pickupAddress, 240);
      const city = sanitizeString(req.body?.city, 60) || req.user!.location.city || 'San Francisco';
      const lat = Number(req.body?.lat ?? req.user!.location.lat);
      const lng = Number(req.body?.lng ?? req.user!.location.lng);
      const rawImageUrl = sanitizeString(req.body?.imageUrl, 300);
      const safetyChecklist = req.body?.safetyChecklist;

      if (!foodName || !VALID_CATEGORIES.includes(category)) {
        res.status(400).json({ error: 'Valid food name and category are required.' });
        return;
      }
      if (dietType !== 'veg' && dietType !== 'non-veg') {
        res.status(400).json({ error: 'Please select vegetarian or non-vegetarian.' });
        return;
      }
      if (!Number.isFinite(quantityServings) || quantityServings < 1) {
        res.status(400).json({ error: 'Quantity servings must be at least 1.' });
        return;
      }
      if (!Number.isFinite(quantityKg) || quantityKg <= 0) {
        res.status(400).json({ error: 'Quantity weight (kg) must be greater than 0.' });
        return;
      }
      if (!pickupAddress) {
        res.status(400).json({ error: 'Pickup address is required.' });
        return;
      }

      const prepDate = new Date(preparedAt);
      const expDate = new Date(expiryAt);
      if (Number.isNaN(prepDate.getTime()) || Number.isNaN(expDate.getTime())) {
        res.status(400).json({ error: 'Valid preparation and expiry timestamps are required.' });
        return;
      }
      if (expDate.getTime() <= prepDate.getTime()) {
        res.status(400).json({ error: 'Expiry deadline must be after the preparation time.' });
        return;
      }
      if (isExpiredTimestamp(expDate.toISOString())) {
        res.status(400).json({
          error: 'Food safety block: Cannot list expired food for donation.',
        });
        return;
      }
      if (!isSafetyChecklistComplete(safetyChecklist)) {
        res.status(400).json({
          error:
            'Food safety block: All 4 hygiene and temperature safety checks must be confirmed before listing.',
        });
        return;
      }

      const fallbackImg =
        category === 'Bakery & Bread' || category === 'Fresh Produce'
          ? '/src/assets/images/food_bakery_produce_1795770353135.jpg'
          : category === 'Packaged Staples'
          ? '/src/assets/images/food_packaged_pantry_1795770352651.jpg'
          : '/src/assets/images/food_catering_trays_1795770352530.jpg';

      const imageUrl = isSafeImageUrl(rawImageUrl) ? rawImageUrl : fallbackImg;
      const donationId = generateId('don');
      const qrToken = generateQrToken();
      const qrCodeDataUrl = await buildQrCodeDataUrl({
        donationId,
        qrToken,
        foodName,
      });

      const now = new Date().toISOString();
      const priorityLevel = computePriorityLevel(expDate.toISOString());

      const donation: FoodDonationDoc = {
        _id: donationId,
        donorId: req.user!._id,
        donorName: req.user!.name,
        donorOrg: req.user!.organizationName || req.user!.name,
        foodName,
        category,
        dietType,
        quantityServings,
        quantityKg,
        imageUrl,
        preparedAt: prepDate.toISOString(),
        expiryAt: expDate.toISOString(),
        pickupAddress,
        location: {
          lat: Number.isFinite(lat) ? lat : 37.7749,
          lng: Number.isFinite(lng) ? lng : -122.4194,
          city,
        },
        safetyChecklist: {
          properPackaging: true,
          temperatureChecked: true,
          hygienicHandling: true,
          noSpoilage: true,
        },
        safetyVerified: true,
        adminVerified: req.user!.role === 'admin',
        status: 'available',
        qrToken,
        qrCodeDataUrl,
        priorityLevel,
        createdAt: now,
        updatedAt: now,
      };

      await mutateDb((state) => {
        state.foodDonations.unshift(donation);
        state.notifications.unshift({
          _id: generateId('not'),
          targetRole: 'admin',
          type: priorityLevel === 'urgent' ? 'expiry_alert' : 'safety_alert',
          title:
            priorityLevel === 'urgent'
              ? 'Urgent New Donation Awaiting Verification'
              : 'New Donation Submitted for Safety Review',
          message: `${donation.donorOrg} listed ${donation.foodName} (${donation.quantityServings} servings).`,
          relatedId: donation._id,
          isRead: false,
          createdAt: now,
        });
      });

      res.status(201).json({ donation });
    }
  );

  // Admin verify or reject donation for food safety
  router.patch(
    '/donations/:id/verify',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const approved = Boolean(req.body?.approved);
      const rejectionReason = sanitizeString(req.body?.rejectionReason, 240);

      const updated = await mutateDb((state) => {
        const donation = state.foodDonations.find((d) => d._id === req.params.id);
        if (!donation) return null;

        if (approved && isExpiredTimestamp(donation.expiryAt)) {
          throw new Error('Food safety block: Cannot approve an expired donation.');
        }

        const now = new Date().toISOString();
        if (approved) {
          donation.adminVerified = true;
          donation.rejectionReason = undefined;
          if (donation.status === 'rejected') donation.status = 'available';
        } else {
          donation.adminVerified = false;
          donation.status = 'rejected';
          donation.rejectionReason = rejectionReason || 'Failed food safety inspection.';
        }
        donation.updatedAt = now;

        state.notifications.unshift({
          _id: generateId('not'),
          userId: donation.donorId,
          type: 'safety_alert',
          title: approved ? 'Donation Safety Verified' : 'Donation Rejected by Admin',
          message: approved
            ? `${donation.foodName} passed admin safety review and is live for NGOs.`
            : `${donation.foodName} was rejected: ${donation.rejectionReason}`,
          relatedId: donation._id,
          isRead: false,
          createdAt: now,
        });

        return donation;
      }).catch((err: Error) => {
        res.status(400).json({ error: err.message });
        return undefined;
      });

      if (updated === undefined) return;
      if (!updated) {
        res.status(404).json({ error: 'Donation not found.' });
        return;
      }
      res.json({ donation: updated });
    }
  );

  // Delete donation (Donor owner or Admin)
  router.delete(
    '/donations/:id',
    requireAuth,
    requireRole('donor', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const outcome = await mutateDb((state) => {
        const idx = state.foodDonations.findIndex((d) => d._id === req.params.id);
        if (idx === -1) return { status: 404, error: 'Donation not found.' };

        const target = state.foodDonations[idx];
        if (req.user!.role !== 'admin' && target.donorId !== req.user!._id) {
          return { status: 403, error: 'You can only remove your own donations.' };
        }
        if (target.status === 'picked_up' || target.status === 'delivered') {
          return { status: 400, error: 'Cannot delete a donation that is already in transit or delivered.' };
        }

        state.foodDonations.splice(idx, 1);
        return { status: 200 };
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ ok: true });
    }
  );

  // NGOs list
  router.get('/ngos', async (req: Request, res: Response) => {
    const db = await getDbSnapshot();
    const statusFilter = sanitizeString(req.query.status, 20);
    let ngos = [...db.ngos];
    if (statusFilter && statusFilter !== 'all') {
      ngos = ngos.filter((n) => n.verificationStatus === statusFilter);
    }
    res.json({ ngos });
  });

  // Admin approve or reject NGO
  router.patch(
    '/ngos/:id/verify',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const status = req.body?.status;
      if (status !== 'approved' && status !== 'rejected') {
        res.status(400).json({ error: 'Status must be approved or rejected.' });
        return;
      }
      const rejectionReason = sanitizeString(req.body?.rejectionReason, 200);

      const updated = await mutateDb((state) => {
        const ngo = state.ngos.find((n) => n._id === req.params.id);
        if (!ngo) return null;

        const now = new Date().toISOString();
        ngo.verificationStatus = status;
        ngo.verifiedBy = req.user!._id;
        ngo.verifiedAt = now;
        ngo.rejectionReason = status === 'rejected' ? rejectionReason || 'Incomplete documentation' : undefined;
        ngo.updatedAt = now;

        const user = state.users.find((u) => u._id === ngo.userId);
        if (user) {
          user.isApproved = status === 'approved';
          user.updatedAt = now;
        }

        state.notifications.unshift({
          _id: generateId('not'),
          userId: ngo.userId,
          type: 'ngo_approval',
          title: status === 'approved' ? 'NGO Registration Approved' : 'NGO Registration Rejected',
          message:
            status === 'approved'
              ? `${ngo.organizationName} is now verified and can request surplus food donations.`
              : `${ngo.organizationName} verification was declined: ${ngo.rejectionReason}`,
          relatedId: ngo._id,
          isRead: false,
          createdAt: now,
        });

        return ngo;
      });

      if (!updated) {
        res.status(404).json({ error: 'NGO record not found.' });
        return;
      }
      res.json({ ngo: updated });
    }
  );

  // Food Requests
  router.get('/requests', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await refreshExpiryAndSafetyState();
    const db = await getDbSnapshot();
    let requests = [...db.foodRequests];

    if (req.user!.role === 'ngo') {
      requests = requests.filter((r) => r.ngoUserId === req.user!._id);
    } else if (req.user!.role === 'donor') {
      const myDonationIds = new Set(
        db.foodDonations.filter((d) => d.donorId === req.user!._id).map((d) => d._id)
      );
      requests = requests.filter((r) => myDonationIds.has(r.donationId));
    }

    const enriched = requests.map((r) => ({
      ...r,
      donation: db.foodDonations.find((d) => d._id === r.donationId) || null,
      delivery: db.foodDeliveries.find((del) => del.requestId === r._id) || null,
      assignment: db.volunteerAssignments.find((a) => a.requestId === r._id) || null,
    }));

    enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ requests: enriched });
  });

  // Create NGO Food Request
  router.post(
    '/requests',
    requireAuth,
    requireRole('ngo', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      await refreshExpiryAndSafetyState();
      const donationId = sanitizeString(req.body?.donationId, 60);
      const requestedServings = Number(req.body?.requestedServings);
      const beneficiariesCount = Number(req.body?.beneficiariesCount);
      const urgency = req.body?.urgency === 'critical' || req.body?.urgency === 'high' ? req.body.urgency : 'normal';
      const notes = sanitizeString(req.body?.notes, 300);

      if (!donationId || !Number.isFinite(requestedServings) || requestedServings < 1 || !Number.isFinite(beneficiariesCount) || beneficiariesCount < 1) {
        res.status(400).json({ error: 'Donation ID, requested servings, and beneficiary count are required.' });
        return;
      }

      const outcome = await mutateDb((state) => {
        const ngo = state.ngos.find((n) => n.userId === req.user!._id) || state.ngos.find((n) => n._id === req.body?.ngoId);
        if (!ngo) {
          return { status: 400, error: 'Verified NGO profile not found for this account.' };
        }
        if (ngo.verificationStatus !== 'approved') {
          return {
            status: 403,
            error: 'Your NGO registration is pending admin approval before submitting food requests.',
          };
        }

        const donation = state.foodDonations.find((d) => d._id === donationId);
        if (!donation) {
          return { status: 404, error: 'Food donation not found.' };
        }
        if (isExpiredTimestamp(donation.expiryAt) || donation.status === 'expired') {
          return {
            status: 400,
            error: 'Food safety block: This donation has expired and cannot be distributed.',
          };
        }
        if (!donation.safetyVerified || !donation.adminVerified) {
          return {
            status: 400,
            error: 'Food safety block: This donation has not completed admin safety verification yet.',
          };
        }
        if (donation.status !== 'available') {
          return {
            status: 400,
            error: `Donation is already ${donation.status.replace('_', ' ')} and unavailable.`,
          };
        }

        const now = new Date().toISOString();
        const requestDoc = {
          _id: generateId('req'),
          ngoId: ngo._id,
          ngoUserId: ngo.userId,
          ngoName: ngo.organizationName,
          donationId: donation._id,
          requestedServings: Math.min(requestedServings, donation.quantityServings),
          beneficiariesCount,
          urgency,
          deliveryAddress: sanitizeString(req.body?.deliveryAddress, 240) || ngo.address,
          location: ngo.location,
          notes,
          status: 'pending' as const,
          createdAt: now,
          updatedAt: now,
        };

        state.foodRequests.unshift(requestDoc);
        donation.status = 'requested';
        donation.updatedAt = now;

        state.notifications.unshift({
          _id: generateId('not'),
          targetRole: 'admin',
          type: 'request_update',
          title: 'New NGO Food Collection Request',
          message: `${ngo.organizationName} requested ${requestDoc.requestedServings} servings of ${donation.foodName} for ${beneficiariesCount} beneficiaries.`,
          relatedId: requestDoc._id,
          isRead: false,
          createdAt: now,
        });

        state.notifications.unshift({
          _id: generateId('not'),
          userId: donation.donorId,
          type: 'request_update',
          title: 'NGO Requested Your Donation',
          message: `${ngo.organizationName} requested ${donation.foodName}. Volunteer dispatch will follow shortly.`,
          relatedId: donation._id,
          isRead: false,
          createdAt: now,
        });

        return { status: 201, request: requestDoc };
      });

      if (outcome.status !== 201) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.status(201).json({ request: outcome.request });
    }
  );

  // Volunteers list (Admin)
  router.get(
    '/volunteers',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = await getDbSnapshot();
      const volunteers = db.users
        .filter((u) => u.role === 'volunteer')
        .map((v) => ({
          ...toSafeUser(v),
          activeAssignments: db.volunteerAssignments.filter(
            (a) =>
              a.volunteerId === v._id &&
              (a.status === 'pending' || a.status === 'accepted' || a.status === 'picked_up' || a.status === 'in_transit')
          ).length,
          completedDeliveries: db.volunteerAssignments.filter(
            (a) => a.volunteerId === v._id && a.status === 'delivered'
          ).length,
        }));
      res.json({ volunteers });
    }
  );

  // Toggle volunteer availability
  router.patch(
    '/volunteers/availability',
    requireAuth,
    requireRole('volunteer'),
    async (req: AuthenticatedRequest, res: Response) => {
      const isAvailable = Boolean(req.body?.isAvailable);
      const updated = await mutateDb((state) => {
        const user = state.users.find((u) => u._id === req.user!._id);
        if (!user) return null;
        user.isAvailable = isAvailable;
        user.updatedAt = new Date().toISOString();
        return toSafeUser(user);
      });
      res.json({ user: updated });
    }
  );

  // Volunteer Assignments & Available Collection Queue
  router.get('/assignments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await refreshExpiryAndSafetyState();
    const db = await getDbSnapshot();

    let assignments = [...db.volunteerAssignments];
    if (req.user!.role === 'volunteer') {
      assignments = assignments.filter((a) => a.volunteerId === req.user!._id);
    } else if (req.user!.role === 'donor') {
      const myDonationIds = new Set(
        db.foodDonations.filter((d) => d.donorId === req.user!._id).map((d) => d._id)
      );
      assignments = assignments.filter((a) => myDonationIds.has(a.donationId));
    } else if (req.user!.role === 'ngo') {
      const myNgo = db.ngos.find((n) => n.userId === req.user!._id);
      const myReqIds = new Set(
        db.foodRequests.filter((r) => r.ngoId === myNgo?._id).map((r) => r._id)
      );
      assignments = assignments.filter((a) => a.requestId && myReqIds.has(a.requestId));
    }

    const enriched = assignments.map((a) => ({
      ...a,
      donation: db.foodDonations.find((d) => d._id === a.donationId) || null,
      request: a.requestId ? db.foodRequests.find((r) => r._id === a.requestId) || null : null,
      delivery: db.foodDeliveries.find((del) => del.assignmentId === a._id) || null,
    }));

    // Unassigned pending requests for volunteer self-pickup or admin dispatch
    const unassignedRequests = db.foodRequests
      .filter((r) => r.status === 'pending')
      .map((r) => {
        const donation = db.foodDonations.find((d) => d._id === r.donationId) || null;
        return {
          ...r,
          donation,
          distanceKm:
            donation && req.user!.location
              ? calculateDistanceKm(
                  req.user!.location.lat,
                  req.user!.location.lng,
                  donation.location.lat,
                  donation.location.lng
                )
              : undefined,
        };
      })
      .filter((r) => r.donation && r.donation.status !== 'expired' && r.donation.adminVerified);

    enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ assignments: enriched, unassignedRequests });
  });

  // Smart Auto-Assign Nearest Available Volunteer (Admin)
  router.post(
    '/assignments/auto',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      await refreshExpiryAndSafetyState();
      const requestId = sanitizeString(req.body?.requestId, 60);
      const donationId = sanitizeString(req.body?.donationId, 60);

      const outcome = await mutateDb((state) => {
        const request = requestId
          ? state.foodRequests.find((r) => r._id === requestId)
          : state.foodRequests.find((r) => r.donationId === donationId && r.status === 'pending');

        const donation = state.foodDonations.find(
          (d) => d._id === (request ? request.donationId : donationId)
        );
        if (!donation) {
          return { status: 404, error: 'Donation not found.' };
        }
        if (isExpiredTimestamp(donation.expiryAt) || donation.status === 'expired') {
          return {
            status: 400,
            error: 'Food safety block: Cannot assign volunteer to expired food.',
          };
        }
        if (!donation.safetyVerified || !donation.adminVerified) {
          return {
            status: 400,
            error: 'Food safety block: Donation must pass admin safety verification first.',
          };
        }

        const availableVolunteers = state.users.filter(
          (u) => u.role === 'volunteer' && u.isActive && u.isAvailable
        );
        if (availableVolunteers.length === 0) {
          return { status: 400, error: 'No available volunteers online right now.' };
        }

        let bestVol = availableVolunteers[0];
        let bestDist = calculateDistanceKm(
          bestVol.location.lat,
          bestVol.location.lng,
          donation.location.lat,
          donation.location.lng
        );

        for (const vol of availableVolunteers.slice(1)) {
          const dist = calculateDistanceKm(
            vol.location.lat,
            vol.location.lng,
            donation.location.lat,
            donation.location.lng
          );
          if (dist < bestDist) {
            bestVol = vol;
            bestDist = dist;
          }
        }

        const ngo = request
          ? state.ngos.find((n) => n._id === request.ngoId)
          : state.ngos.find((n) => n.verificationStatus === 'approved');
        const receiverLoc = request
          ? {
              lat: request.location.lat,
              lng: request.location.lng,
              address: request.deliveryAddress,
            }
          : ngo
          ? {
              lat: ngo.location.lat,
              lng: ngo.location.lng,
              address: ngo.address,
            }
          : {
              lat: 37.7848,
              lng: -122.4119,
              address: 'Community Hub Receiving Bay',
            };

        const tripDistanceKm = calculateDistanceKm(
          donation.location.lat,
          donation.location.lng,
          receiverLoc.lat,
          receiverLoc.lng
        );

        const now = new Date().toISOString();
        const assignment = {
          _id: generateId('asg'),
          donationId: donation._id,
          requestId: request?._id,
          volunteerId: bestVol._id,
          volunteerName: bestVol.name,
          donorLocation: {
            lat: donation.location.lat,
            lng: donation.location.lng,
            address: donation.pickupAddress,
          },
          receiverLocation: receiverLoc,
          distanceKm: tripDistanceKm,
          assignmentType: 'auto' as const,
          status: 'pending' as const,
          assignedBy: req.user!._id,
          assignedAt: now,
          createdAt: now,
          updatedAt: now,
        };

        state.volunteerAssignments.unshift(assignment);
        state.foodDeliveries.unshift({
          _id: generateId('del'),
          assignmentId: assignment._id,
          donationId: donation._id,
          requestId: request?._id,
          volunteerId: bestVol._id,
          ngoId: ngo?._id,
          qrVerified: false,
          ngoConfirmed: false,
          status: 'in_progress',
          createdAt: now,
          updatedAt: now,
        });

        donation.status = 'assigned';
        donation.updatedAt = now;
        if (request) {
          request.status = 'assigned';
          request.assignedVolunteerId = bestVol._id;
          request.updatedAt = now;
        }

        state.notifications.unshift({
          _id: generateId('not'),
          userId: bestVol._id,
          type: 'assignment',
          title: `Auto-Matched Pickup (${bestDist} km away)`,
          message: `Collect ${donation.foodName} from ${donation.pickupAddress} and deliver to ${receiverLoc.address}.`,
          relatedId: assignment._id,
          isRead: false,
          createdAt: now,
        });

        return { status: 201, assignment, matchedVolunteer: toSafeUser(bestVol), pickupDistanceKm: bestDist };
      });

      if (outcome.status !== 201) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.status(201).json(outcome);
    }
  );

  // Manual volunteer assignment (Admin) or Volunteer self-claim of pending request
  router.post(
    '/assignments/manual',
    requireAuth,
    requireRole('admin', 'volunteer'),
    async (req: AuthenticatedRequest, res: Response) => {
      await refreshExpiryAndSafetyState();
      const requestId = sanitizeString(req.body?.requestId, 60);
      const volunteerId =
        req.user!.role === 'volunteer'
          ? req.user!._id
          : sanitizeString(req.body?.volunteerId, 60);

      if (!requestId || !volunteerId) {
        res.status(400).json({ error: 'Request ID and Volunteer ID are required.' });
        return;
      }

      const outcome = await mutateDb((state) => {
        const request = state.foodRequests.find((r) => r._id === requestId);
        if (!request || request.status !== 'pending') {
          return { status: 400, error: 'Request is not available for assignment.' };
        }
        const donation = state.foodDonations.find((d) => d._id === request.donationId);
        if (!donation || isExpiredTimestamp(donation.expiryAt) || !donation.adminVerified) {
          return { status: 400, error: 'Food safety block: Donation is expired or unverified.' };
        }
        const volunteer = state.users.find((u) => u._id === volunteerId && u.role === 'volunteer');
        if (!volunteer) {
          return { status: 404, error: 'Volunteer not found.' };
        }

        const now = new Date().toISOString();
        const distanceKm = calculateDistanceKm(
          donation.location.lat,
          donation.location.lng,
          request.location.lat,
          request.location.lng
        );

        const isSelfClaim = req.user!.role === 'volunteer';
        const assignment = {
          _id: generateId('asg'),
          donationId: donation._id,
          requestId: request._id,
          volunteerId: volunteer._id,
          volunteerName: volunteer.name,
          donorLocation: {
            lat: donation.location.lat,
            lng: donation.location.lng,
            address: donation.pickupAddress,
          },
          receiverLocation: {
            lat: request.location.lat,
            lng: request.location.lng,
            address: request.deliveryAddress,
          },
          distanceKm,
          assignmentType: 'manual' as const,
          status: isSelfClaim ? ('accepted' as const) : ('pending' as const),
          assignedBy: req.user!._id,
          assignedAt: now,
          acceptedAt: isSelfClaim ? now : undefined,
          createdAt: now,
          updatedAt: now,
        };

        state.volunteerAssignments.unshift(assignment);
        state.foodDeliveries.unshift({
          _id: generateId('del'),
          assignmentId: assignment._id,
          donationId: donation._id,
          requestId: request._id,
          volunteerId: volunteer._id,
          ngoId: request.ngoId,
          qrVerified: false,
          ngoConfirmed: false,
          status: 'in_progress',
          createdAt: now,
          updatedAt: now,
        });

        donation.status = 'assigned';
        donation.updatedAt = now;
        request.status = 'assigned';
        request.assignedVolunteerId = volunteer._id;
        request.updatedAt = now;

        state.notifications.unshift({
          _id: generateId('not'),
          userId: request.ngoUserId,
          type: 'assignment',
          title: 'Volunteer Assigned to Your Request',
          message: `${volunteer.name} will collect ${donation.foodName} (${distanceKm} km route).`,
          relatedId: assignment._id,
          isRead: false,
          createdAt: now,
        });

        return { status: 201, assignment };
      });

      if (outcome.status !== 201) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.status(201).json({ assignment: outcome.assignment });
    }
  );

  // Volunteer updates assignment status (accepted -> picked_up -> in_transit -> delivered)
  router.patch(
    '/assignments/:id/status',
    requireAuth,
    requireRole('volunteer', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      await refreshExpiryAndSafetyState();
      const nextStatus = req.body?.status;
      const confirmationImageUrl = sanitizeString(req.body?.confirmationImageUrl, 300);
      const deliveryNotes = sanitizeString(req.body?.deliveryNotes, 300);

      const allowed = ['accepted', 'picked_up', 'in_transit', 'delivered', 'declined'];
      if (!allowed.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid assignment status.' });
        return;
      }

      const outcome = await mutateDb((state) => {
        const assignment = state.volunteerAssignments.find((a) => a._id === req.params.id);
        if (!assignment) return { status: 404, error: 'Assignment not found.' };

        if (req.user!.role === 'volunteer' && assignment.volunteerId !== req.user!._id) {
          return { status: 403, error: 'You can only update your own assigned pickups.' };
        }

        const donation = state.foodDonations.find((d) => d._id === assignment.donationId);
        if (!donation) return { status: 404, error: 'Linked donation not found.' };

        if (nextStatus !== 'declined' && isExpiredTimestamp(donation.expiryAt)) {
          return {
            status: 400,
            error: 'Food safety block: Food has passed its expiry deadline and cannot be delivered.',
          };
        }

        const now = new Date().toISOString();
        assignment.status = nextStatus;
        assignment.updatedAt = now;
        if (nextStatus === 'accepted') assignment.acceptedAt = now;

        const delivery = state.foodDeliveries.find((del) => del.assignmentId === assignment._id);

        if (nextStatus === 'picked_up' || nextStatus === 'in_transit') {
          donation.status = 'picked_up';
          donation.updatedAt = now;
          if (delivery && !delivery.pickupTime) {
            delivery.pickupTime = now;
            delivery.updatedAt = now;
          }
        } else if (nextStatus === 'delivered') {
          donation.status = 'delivered';
          donation.updatedAt = now;
          if (delivery) {
            delivery.deliveryTime = now;
            delivery.status = 'delivered';
            if (isSafeImageUrl(confirmationImageUrl)) {
              delivery.confirmationImageUrl = confirmationImageUrl;
            }
            if (deliveryNotes) {
              delivery.deliveryNotes = deliveryNotes;
            }
            delivery.updatedAt = now;
          }
          if (assignment.requestId) {
            const reqDoc = state.foodRequests.find((r) => r._id === assignment.requestId);
            if (reqDoc) {
              reqDoc.status = 'fulfilled';
              reqDoc.updatedAt = now;
              state.notifications.unshift({
                _id: generateId('not'),
                userId: reqDoc.ngoUserId,
                type: 'delivery',
                title: 'Food Delivery Arrived',
                message: `${donation.foodName} has been delivered by ${assignment.volunteerName}. Please confirm receipt.`,
                relatedId: delivery?._id || assignment._id,
                isRead: false,
                createdAt: now,
              });
            }
          }
        } else if (nextStatus === 'declined') {
          donation.status = assignment.requestId ? 'requested' : 'available';
          donation.updatedAt = now;
          if (assignment.requestId) {
            const reqDoc = state.foodRequests.find((r) => r._id === assignment.requestId);
            if (reqDoc) {
              reqDoc.status = 'pending';
              reqDoc.assignedVolunteerId = undefined;
              reqDoc.updatedAt = now;
            }
          }
        }

        return { status: 200, assignment, delivery };
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json(outcome);
    }
  );

  // QR Code Donation Verification
  router.post(
    '/deliveries/verify-qr',
    requireAuth,
    requireRole('volunteer', 'ngo', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      await refreshExpiryAndSafetyState();
      const qrToken = sanitizeString(req.body?.qrToken, 80);
      const deliveryId = sanitizeString(req.body?.deliveryId, 60);

      if (!qrToken) {
        res.status(400).json({ error: 'QR verification token is required.' });
        return;
      }

      const outcome = await mutateDb((state) => {
        const donation = state.foodDonations.find((d) => d.qrToken === qrToken);
        if (!donation) {
          return { status: 404, error: 'Invalid QR token. No matching donation found.' };
        }
        if (isExpiredTimestamp(donation.expiryAt) || donation.status === 'expired') {
          return {
            status: 400,
            error: 'Food safety block: QR scan rejected because this food has expired.',
          };
        }

        const delivery =
          (deliveryId ? state.foodDeliveries.find((del) => del._id === deliveryId) : null) ||
          state.foodDeliveries.find((del) => del.donationId === donation._id);

        if (!delivery) {
          return { status: 404, error: 'Active delivery record not found for this donation.' };
        }

        const now = new Date().toISOString();
        delivery.qrVerified = true;
        delivery.qrScannedAt = now;
        delivery.updatedAt = now;

        return { status: 200, delivery, donation };
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json(outcome);
    }
  );

  // NGO Confirm Food Received
  router.post(
    '/deliveries/:id/confirm-ngo',
    requireAuth,
    requireRole('ngo', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const outcome = await mutateDb((state) => {
        const delivery = state.foodDeliveries.find((d) => d._id === req.params.id);
        if (!delivery) return { status: 404, error: 'Delivery record not found.' };

        if (req.user!.role === 'ngo') {
          const myNgo = state.ngos.find((n) => n.userId === req.user!._id);
          if (!myNgo || delivery.ngoId !== myNgo._id) {
            return { status: 403, error: 'You can only confirm deliveries addressed to your NGO.' };
          }
        }

        const now = new Date().toISOString();
        delivery.ngoConfirmed = true;
        delivery.ngoConfirmedAt = now;
        delivery.deliveryTime = delivery.deliveryTime || now;
        delivery.status = 'verified_complete';
        delivery.updatedAt = now;

        const donation = state.foodDonations.find((d) => d._id === delivery.donationId);
        if (donation) {
          donation.status = 'delivered';
          donation.updatedAt = now;
        }
        const reqDoc = delivery.requestId
          ? state.foodRequests.find((r) => r._id === delivery.requestId)
          : null;
        if (reqDoc) {
          reqDoc.status = 'fulfilled';
          reqDoc.updatedAt = now;
        }
        const assignment = state.volunteerAssignments.find((a) => a._id === delivery.assignmentId);
        if (assignment) {
          assignment.status = 'delivered';
          assignment.updatedAt = now;
        }

        return { status: 200, delivery };
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ delivery: outcome.delivery });
    }
  );

  // Tracking feed (public summary + authenticated detail)
  router.get('/tracking', async (_req: Request, res: Response) => {
    await refreshExpiryAndSafetyState();
    const db = await getDbSnapshot();
    const items = db.volunteerAssignments.map((a) => ({
      assignment: a,
      donation: db.foodDonations.find((d) => d._id === a.donationId) || null,
      request: a.requestId ? db.foodRequests.find((r) => r._id === a.requestId) || null : null,
      delivery: db.foodDeliveries.find((del) => del.assignmentId === a._id) || null,
    }));
    items.sort(
      (a, b) =>
        new Date(b.assignment.updatedAt).getTime() - new Date(a.assignment.updatedAt).getTime()
    );
    res.json({ tracking: items });
  });

  // Notifications
  router.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await refreshExpiryAndSafetyState();
    const db = await getDbSnapshot();
    const list = db.notifications
      .filter((n) => n.userId === req.user!._id || n.targetRole === req.user!.role)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ notifications: list });
  });

  router.patch(
    '/notifications/:id/read',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      await mutateDb((state) => {
        const n = state.notifications.find((item) => item._id === req.params.id);
        if (n && (n.userId === req.user!._id || n.targetRole === req.user!.role)) {
          n.isRead = true;
        }
      });
      res.json({ ok: true });
    }
  );

  router.patch(
    '/notifications/read-all',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      await mutateDb((state) => {
        for (const n of state.notifications) {
          if (n.userId === req.user!._id || n.targetRole === req.user!.role) {
            n.isRead = true;
          }
        }
      });
      res.json({ ok: true });
    }
  );

  // Analytics & Reports (Daily / Weekly / Monthly)
  router.get('/analytics', async (req: Request, res: Response) => {
    await refreshExpiryAndSafetyState();
    const period = sanitizeString(req.query.period, 20) || 'weekly';
    const db = await getDbSnapshot();

    const totalDonations = db.foodDonations.length;
    const deliveredDonations = db.foodDonations.filter((d) => d.status === 'delivered');
    const expiredDonations = db.foodDonations.filter((d) => d.status === 'expired');

    const totalMealsRescued = deliveredDonations.reduce((acc, d) => acc + d.quantityServings, 0);
    const totalKgSaved = Math.round(deliveredDonations.reduce((acc, d) => acc + d.quantityKg, 0));
    const co2PreventedKg = Math.round(totalKgSaved * 2.5);
    const wasteReductionRate =
      totalDonations > 0
        ? Math.round(((totalDonations - expiredDonations.length) / totalDonations) * 100)
        : 100;

    // Category breakdown
    const categoryMap = new Map<string, { category: string; servings: number; kg: number; count: number }>();
    for (const cat of VALID_CATEGORIES) {
      categoryMap.set(cat, { category: cat, servings: 0, kg: 0, count: 0 });
    }
    for (const d of db.foodDonations) {
      const entry = categoryMap.get(d.category);
      if (entry) {
        entry.servings += d.quantityServings;
        entry.kg += d.quantityKg;
        entry.count += 1;
      }
    }

    // Diet breakdown
    const vegCount = db.foodDonations.filter((d) => d.dietType === 'veg').length;
    const nonVegCount = db.foodDonations.filter((d) => d.dietType === 'non-veg').length;

    // Time-series based on period
    const buckets: { label: string; meals: number; kg: number; co2: number }[] = [];
    const now = Date.now();

    if (period === 'daily') {
      for (let i = 6; i >= 0; i--) {
        const dayStart = new Date(now - i * 86400000);
        const dayKey = dayStart.toISOString().slice(0, 10);
        const label = dayStart.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const matched = db.foodDonations.filter((d) => d.createdAt.slice(0, 10) === dayKey);
        const meals = matched.reduce((s, d) => s + d.quantityServings, 0);
        const kg = Math.round(matched.reduce((s, d) => s + d.quantityKg, 0));
        buckets.push({ label, meals, kg, co2: Math.round(kg * 2.5) });
      }
    } else if (period === 'monthly') {
      const monthNames = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const currentMonthIdx = new Date(now).getMonth();
      for (let i = 5; i >= 0; i--) {
        const idx = (currentMonthIdx - i + 12) % 12;
        const label = new Date(2026, idx, 1).toLocaleDateString('en-US', { month: 'short' });
        const matched = db.foodDonations.filter((d) => new Date(d.createdAt).getMonth() === idx);
        const meals = matched.reduce((s, d) => s + d.quantityServings, 0);
        const kg = Math.round(matched.reduce((s, d) => s + d.quantityKg, 0));
        buckets.push({
          label: label || monthNames[5 - i],
          meals,
          kg,
          co2: Math.round(kg * 2.5),
        });
      }
    } else {
      // weekly (4 weeks)
      for (let w = 3; w >= 0; w--) {
        const startMs = now - (w + 1) * 7 * 86400000;
        const endMs = now - w * 7 * 86400000;
        const matched = db.foodDonations.filter((d) => {
          const t = new Date(d.createdAt).getTime();
          return t >= startMs && t <= endMs;
        });
        const meals = matched.reduce((s, d) => s + d.quantityServings, 0);
        const kg = Math.round(matched.reduce((s, d) => s + d.quantityKg, 0));
        buckets.push({
          label: w === 0 ? 'This Week' : `${w}w Ago`,
          meals,
          kg,
          co2: Math.round(kg * 2.5),
        });
      }
    }

    res.json({
      period,
      summary: {
        totalUsers: db.users.length,
        totalDonations,
        deliveredCount: deliveredDonations.length,
        activeCount: db.foodDonations.filter((d) => d.status === 'available' || d.status === 'requested' || d.status === 'assigned').length,
        expiredCount: expiredDonations.length,
        totalMealsRescued,
        totalKgSaved,
        co2PreventedKg,
        wasteReductionRate,
        pendingNgos: db.ngos.filter((n) => n.verificationStatus === 'pending').length,
        approvedNgos: db.ngos.filter((n) => n.verificationStatus === 'approved').length,
      },
      timeSeries: buckets,
      categoryBreakdown: Array.from(categoryMap.values()),
      dietBreakdown: [
        { name: 'Vegetarian', value: vegCount },
        { name: 'Non-Vegetarian', value: nonVegCount },
      ],
    });
  });

  // Admin: Manage Users (Donors, Volunteers, NGOs)
  router.get(
    '/admin/users',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = await getDbSnapshot();
      res.json({ users: db.users.map(toSafeUser) });
    }
  );

  router.patch(
    '/admin/users/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const updated = await mutateDb((state) => {
        const user = state.users.find((u) => u._id === req.params.id);
        if (!user) return null;
        if (typeof req.body?.isActive === 'boolean') {
          user.isActive = req.body.isActive;
        }
        if (typeof req.body?.isAvailable === 'boolean') {
          user.isAvailable = req.body.isAvailable;
        }
        user.updatedAt = new Date().toISOString();
        return toSafeUser(user);
      });
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user: updated });
    }
  );

  // Contact / Feedback
  router.post('/feedback', async (req: Request, res: Response) => {
    const name = sanitizeString(req.body?.name, 80);
    const email = sanitizeString(req.body?.email, 120);
    const subject = sanitizeString(req.body?.subject, 140);
    const message = sanitizeString(req.body?.message, 1000);
    const rating = req.body?.rating ? Math.min(5, Math.max(1, Number(req.body.rating))) : undefined;
    const type = req.body?.type === 'delivery_feedback' ? 'delivery_feedback' : 'contact';

    if (!name || !isValidEmail(email) || !subject || !message) {
      res.status(400).json({ error: 'Name, valid email, subject, and message are required.' });
      return;
    }

    const doc = await mutateDb((state) => {
      const entry = {
        _id: generateId('fb'),
        name,
        email,
        subject,
        message,
        rating,
        type: type as 'contact' | 'delivery_feedback',
        createdAt: new Date().toISOString(),
      };
      state.feedback.unshift(entry);
      return entry;
    });

    res.status(201).json({ feedback: doc });
  });

  router.get('/feedback', async (_req: Request, res: Response) => {
    const db = await getDbSnapshot();
    res.json({ feedback: db.feedback.slice(0, 20) });
  });

  return router;
}
