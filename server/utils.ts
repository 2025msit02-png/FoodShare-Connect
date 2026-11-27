import crypto from 'crypto';
import QRCode from 'qrcode';
import { PriorityLevel, SafetyChecklist, SafeUser, UserDoc } from './types';

export function generateId(prefix = ''): string {
  const hex = crypto.randomBytes(8).toString('hex');
  return prefix ? `${prefix}_${hex}` : hex;
}

export function generateQrToken(): string {
  return `FB-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

export async function buildQrCodeDataUrl(payload: {
  donationId: string;
  qrToken: string;
  foodName: string;
}): Promise<string> {
  const encoded = JSON.stringify({
    app: 'FoodBridge',
    id: payload.donationId,
    token: payload.qrToken,
    item: payload.foodName,
  });
  return QRCode.toDataURL(encoded, {
    width: 240,
    margin: 2,
    color: {
      dark: '#111C16',
      light: '#FFFFFF',
    },
  });
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function computePriorityLevel(expiryAtIso: string): PriorityLevel {
  const hoursRemaining = (new Date(expiryAtIso).getTime() - Date.now()) / (1000 * 60 * 60);
  if (hoursRemaining <= 4) return 'urgent';
  if (hoursRemaining <= 12) return 'high';
  return 'normal';
}

export function isExpiredTimestamp(expiryAtIso: string): boolean {
  const ts = new Date(expiryAtIso).getTime();
  return Number.isNaN(ts) || ts <= Date.now();
}

export function isSafetyChecklistComplete(checklist?: Partial<SafetyChecklist>): boolean {
  if (!checklist) return false;
  return Boolean(
    checklist.properPackaging &&
      checklist.temperatureChecked &&
      checklist.hygienicHandling &&
      checklist.noSpoilage
  );
}

export function sanitizeString(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/uploads/') || url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function toSafeUser(user: UserDoc): SafeUser {
  const { passwordHash: _removed, ...rest } = user;
  return rest;
}
