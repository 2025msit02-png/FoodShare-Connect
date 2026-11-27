let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected server response.' };
  }

  if (!response.ok) {
    const errObj = data as { error?: string };
    throw new Error(errObj.error || `Request failed (${response.status})`);
  }

  return data as T;
}

export async function uploadImageFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);
  const res = await apiRequest<{ url: string }>('/upload', {
    method: 'POST',
    body: formData,
  });
  return res.url;
}

export function formatTimeRemaining(expiryIso: string): {
  label: string;
  isUrgent: boolean;
  isExpired: boolean;
} {
  const diffMs = new Date(expiryIso).getTime() - Date.now();
  if (diffMs <= 0) {
    return { label: 'Expired', isUrgent: true, isExpired: true };
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return { label: `${days}d ${hours % 24}h left`, isUrgent: false, isExpired: false };
  }
  if (hours > 0) {
    return {
      label: `${hours}h ${minutes}m left`,
      isUrgent: hours < 4,
      isExpired: false,
    };
  }
  return { label: `${minutes}m left`, isUrgent: true, isExpired: false };
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const LOCATION_PRESETS = [
  {
    label: 'Financial District (Market St, SF)',
    address: '450 Market Street, Financial District, San Francisco, CA',
    city: 'San Francisco',
    lat: 37.7911,
    lng: -122.3987,
  },
  {
    label: 'Mission District (Valencia St, SF)',
    address: '1120 Valencia Street, Mission District, San Francisco, CA',
    city: 'San Francisco',
    lat: 37.7552,
    lng: -122.4211,
  },
  {
    label: 'Tenderloin Community Hub (Ellis St, SF)',
    address: '330 Ellis Street, Tenderloin, San Francisco, CA',
    city: 'San Francisco',
    lat: 37.7848,
    lng: -122.4119,
  },
  {
    label: 'SoMa Innovation Corridor (Howard St, SF)',
    address: '820 Howard Street, SoMa, San Francisco, CA',
    city: 'San Francisco',
    lat: 37.7824,
    lng: -122.4036,
  },
  {
    label: 'Bayview Family Center (Cesar Chavez, SF)',
    address: '1850 Cesar Chavez Street, Bayview, San Francisco, CA',
    city: 'San Francisco',
    lat: 37.7485,
    lng: -122.3932,
  },
];
