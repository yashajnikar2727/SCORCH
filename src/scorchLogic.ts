export type ScorchRoute = 'home' | 'events' | 'detail' | 'checkout' | 'passes' | 'artist' | 'refund' | 'squad' | 'rewards';

export interface ParsedHash {
  route: ScorchRoute;
  params: Record<string, string>;
}

export interface ScorchFilterCriteria {
  city: string;
  genre: string;
  date: string;
  priceRange: 'All' | 'under-2000' | '2000-4000' | '4000-plus';
  query: string;
}

export interface FilterableEvent {
  id: string;
  name: string;
  artist: string;
  venue: string;
  city: string;
  date: string;
  dateBucket: string;
  genre: string;
  category: string;
  price: number;
  ticketsLeft: number;
  accent: 'magenta' | 'violet' | 'lime';
}

const VALID_ROUTES = new Set<ScorchRoute>(['home', 'events', 'detail', 'checkout', 'passes', 'artist', 'refund', 'squad', 'rewards']);

export function parseScorchHash(rawHash: string): ParsedHash {
  const cleaned = (rawHash || '').replace(/^#/, '').trim();
  if (!cleaned) {
    return { route: 'home', params: {} };
  }
  const [pathPart, queryPart = ''] = cleaned.split('?');
  const normalized = pathPart.toLowerCase() as ScorchRoute;
  const route: ScorchRoute = VALID_ROUTES.has(normalized) ? normalized : 'home';
  const params: Record<string, string> = {};
  if (queryPart) {
    const search = new URLSearchParams(queryPart);
    search.forEach((value, key) => {
      params[key] = value;
    });
  }
  return { route, params };
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function calculatePassTotal(unitPriceINR: number, quantity: number, gstRate = 0.18, platformFeeRate = 0.05) {
  const qty = Math.max(1, Math.min(10, Math.floor(quantity || 1)));
  const subtotal = Math.max(0, Math.round(unitPriceINR)) * qty;
  const platformFee = Math.round(subtotal * platformFeeRate);
  const gst = Math.round(platformFee * gstRate);
  return {
    quantity: qty,
    subtotal,
    platformFee,
    gst,
    total: subtotal + platformFee + gst,
  };
}

export function computeVelocityStretch(dx: number, dy: number): { scaleX: number; scaleY: number; angleDeg: number } {
  const speed = Math.hypot(dx, dy);
  const clamped = Math.min(speed, 80);
  const stretch = 1 + (clamped / 80) * 0.65;
  const squash = 1 / Math.sqrt(stretch);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return {
    scaleX: Number(stretch.toFixed(3)),
    scaleY: Number(squash.toFixed(3)),
    angleDeg: Number(angleDeg.toFixed(2)),
  };
}

export function matchesScorchEvent(ev: FilterableEvent, criteria: ScorchFilterCriteria): boolean {
  if (criteria.city && criteria.city !== 'All' && ev.city !== criteria.city) {
    return false;
  }
  if (criteria.genre && criteria.genre !== 'All' && !ev.genre.toLowerCase().includes(criteria.genre.toLowerCase())) {
    return false;
  }
  if (criteria.date && criteria.date !== 'All' && ev.dateBucket !== criteria.date) {
    return false;
  }
  if (criteria.priceRange === 'under-2000' && ev.price >= 2000) {
    return false;
  }
  if (criteria.priceRange === '2000-4000' && (ev.price < 2000 || ev.price > 4000)) {
    return false;
  }
  if (criteria.priceRange === '4000-plus' && ev.price <= 4000) {
    return false;
  }
  const q = (criteria.query || '').trim().toLowerCase();
  if (q) {
    const haystack = `${ev.name} ${ev.artist} ${ev.venue} ${ev.city} ${ev.genre} ${ev.category}`.toLowerCase();
    if (!haystack.includes(q)) {
      return false;
    }
  }
  return true;
}

export interface DetailTierSpec {
  key: 'general' | 'vip' | 'backstage' | 'group';
  name: string;
  badge: string;
  priceINR: number;
  serial: string;
  perks: [string, string, string];
}

export function buildDetailTiers(basePriceINR: number): DetailTierSpec[] {
  const base = Math.max(499, Math.round(basePriceINR || 1999));
  const roundTo99 = (val: number) => Math.max(499, Math.round(val / 100) * 100 - 1);
  return [
    {
      key: 'general',
      name: 'General',
      badge: '1 PASS',
      priceINR: base,
      serial: 'GEN-01',
      perks: ['Main Arena Floor Access', 'Instant NFC Phone Entry', 'Zero Paper Stubs'],
    },
    {
      key: 'vip',
      name: 'VIP',
      badge: 'PRIORITY',
      priceINR: roundTo99(base * 1.85),
      serial: 'VIP-02',
      perks: ['Elevated Viewing Deck', 'Fast-Track Laser Lane', 'Dedicated Express Bar'],
    },
    {
      key: 'backstage',
      name: 'Backstage',
      badge: 'LIMITED',
      priceINR: roundTo99(base * 3.3),
      serial: 'BST-03',
      perks: ['Side-Stage Pit Access', 'Artist Lounge Entry', 'Complimentary Coat Check'],
    },
    {
      key: 'group',
      name: 'Group Pass',
      badge: '4 PASSES',
      priceINR: roundTo99(base * 4 * 0.85),
      serial: 'GRP-04',
      perks: ['4 Linked NFC Passes', '15% Bundle Allocation', 'Group Priority Gate'],
    },
  ];
}

export function computeScarcityPercent(ticketsLeft: number, totalPool = 200): { soldPercent: number; label: string } {
  const pool = Math.max(50, totalPool);
  const left = Math.max(1, Math.min(pool - 1, Math.round(ticketsLeft || 25)));
  const raw = Math.round(((pool - left) / pool) * 100);
  const soldPercent = Math.max(55, Math.min(97, raw));
  return {
    soldPercent,
    label: `${soldPercent}% SOLD`,
  };
}

export function getAccentPalette(accent: 'magenta' | 'violet' | 'lime' | string) {
  if (accent === 'violet') {
    return {
      key: 'violet' as const,
      primaryHex: '#6A3DFF',
      secondaryHex: '#FF2E7E',
      primaryRgb: [0.416, 0.239, 1.0] as [number, number, number],
      secondaryRgb: [1.0, 0.18, 0.494] as [number, number, number],
    };
  }
  if (accent === 'lime') {
    return {
      key: 'lime' as const,
      primaryHex: '#C6FF00',
      secondaryHex: '#6A3DFF',
      primaryRgb: [0.58, 0.78, 0.08] as [number, number, number],
      secondaryRgb: [0.416, 0.239, 1.0] as [number, number, number],
    };
  }
  return {
    key: 'magenta' as const,
    primaryHex: '#FF2E7E',
    secondaryHex: '#6A3DFF',
    primaryRgb: [1.0, 0.18, 0.494] as [number, number, number],
    secondaryRgb: [0.416, 0.239, 1.0] as [number, number, number],
  };
}

export interface PromoResult {
  valid: boolean;
  code: string;
  discountRate: number;
  message: string;
}

export function validatePromoCode(rawCode: string): PromoResult {
  const normalized = (rawCode || '').trim().toUpperCase();
  if (!normalized) {
    return { valid: false, code: '', discountRate: 0, message: 'Enter a promo code.' };
  }
  if (normalized === 'SCORCH20') {
    return {
      valid: true,
      code: 'SCORCH20',
      discountRate: 0.2,
      message: 'SCORCH20 applied · 20% off pass subtotal',
    };
  }
  return {
    valid: false,
    code: normalized,
    discountRate: 0,
    message: `Code "${normalized}" is not active. Try SCORCH20.`,
  };
}

export function calculateCheckoutTotals(
  unitPriceINR: number,
  quantity: number,
  discountRate = 0,
  platformFeeRate = 0.05,
  gstRate = 0.18,
  addonsTotalINR = 0,
  rewardDiscountINR = 0
) {
  const qty = Math.max(1, Math.min(20, Math.floor(quantity || 1)));
  const unit = Math.max(0, Math.round(unitPriceINR || 0));
  const subtotal = unit * qty;
  const clampedRate = Math.max(0, Math.min(0.8, Number.isFinite(discountRate) ? discountRate : 0));
  const discountAmount = Math.round(subtotal * clampedRate);
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const addonsSubtotal = Math.max(0, Math.round(Number.isFinite(addonsTotalINR) ? addonsTotalINR : 0));
  const grossPreReward = discountedSubtotal + addonsSubtotal;
  const rewardDiscount = Math.min(grossPreReward, Math.max(0, Math.round(Number.isFinite(rewardDiscountINR) ? rewardDiscountINR : 0)));
  const preFeeTotal = Math.max(0, grossPreReward - rewardDiscount);
  const platformFee = Math.round(preFeeTotal * platformFeeRate);
  const gst = Math.round(platformFee * gstRate);
  return {
    quantity: qty,
    unitPriceINR: unit,
    subtotal,
    discountRate: clampedRate,
    discountAmount,
    discountedSubtotal,
    addonsSubtotal,
    rewardDiscount,
    platformFee,
    gst,
    total: preFeeTotal + platformFee + gst,
  };
}

export interface AttendeeDetails {
  name: string;
  email: string;
  phone: string;
  city?: string;
}

export function validateAttendeeDetails(details: AttendeeDetails): {
  valid: boolean;
  errors: { name?: string; email?: string; phone?: string };
} {
  const errors: { name?: string; email?: string; phone?: string } = {};
  const name = (details.name || '').trim();
  const email = (details.email || '').trim();
  const phoneDigits = (details.phone || '').replace(/\D/g, '');

  if (name.length < 2) {
    errors.name = 'Enter the full attendee name (min 2 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address for your NFC pass.';
  }
  if (!(phoneDigits.length === 10 || (phoneDigits.length === 12 && phoneDigits.startsWith('91')))) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export type PaymentMethod = 'upi' | 'card' | 'wallet';

export interface PaymentValidationInput {
  method: PaymentMethod;
  upiId?: string;
  cardNumber?: string;
  cardExpiry?: string;
  cardCvv?: string;
  walletProvider?: string;
}

export function validatePaymentInput(input: PaymentValidationInput): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  if (input.method === 'upi') {
    const upi = (input.upiId || '').trim();
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(upi)) {
      errors.upiId = 'Enter a valid UPI ID (e.g. aarav@okaxis).';
    }
  } else if (input.method === 'card') {
    const digits = (input.cardNumber || '').replace(/\D/g, '');
    const exp = (input.cardExpiry || '').trim();
    const cvv = (input.cardCvv || '').trim();
    if (digits.length !== 16) {
      errors.cardNumber = 'Enter a 16-digit card number.';
    }
    if (!/^(0[1-9]|1[0-2])\/(\d{2})$/.test(exp)) {
      errors.cardExpiry = 'Use MM/YY format.';
    }
    if (!/^\d{3,4}$/.test(cvv)) {
      errors.cardCvv = '3 or 4 digit CVV.';
    }
  } else if (input.method === 'wallet') {
    if (!(input.walletProvider || '').trim()) {
      errors.walletProvider = 'Select a wallet provider.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export interface OrderAddonItem {
  id: string;
  name: string;
  priceINR: number;
  qty: number;
}

export interface OrderGiftInfo {
  isGift: boolean;
  recipientName: string;
  recipientPhone: string;
  giftMessage: string;
  giftUrl?: string;
}

export interface ScorchOrderRecord {
  orderId: string;
  passCode: string;
  eventId: string;
  eventName: string;
  city: string;
  venue: string;
  venueName?: string;
  fullAddress?: string;
  latitude?: number;
  longitude?: number;
  landmark?: string;
  date: string;
  time: string;
  accent: string;
  tierKey: string;
  tierName: string;
  quantity: number;
  promoCode: string | null;
  attendee: { name: string; email: string; phone: string };
  paymentMethod: PaymentMethod;
  addons?: OrderAddonItem[];
  gift?: OrderGiftInfo;
  totals: ReturnType<typeof calculateCheckoutTotals>;
  issuedAt: string;
}

export function createScorchOrder(params: {
  eventId: string;
  eventName: string;
  city: string;
  venue: string;
  venueName?: string;
  fullAddress?: string;
  latitude?: number;
  longitude?: number;
  landmark?: string;
  date: string;
  time: string;
  accent: string;
  tierKey: string;
  tierName: string;
  quantity: number;
  promoCode: string | null;
  attendee: { name: string; email: string; phone: string };
  paymentMethod: PaymentMethod;
  addons?: OrderAddonItem[];
  gift?: OrderGiftInfo;
  totals: ReturnType<typeof calculateCheckoutTotals>;
  seedSuffix?: string;
}): ScorchOrderRecord {
  const token = (params.seedSuffix || Math.random().toString(36).slice(2, 6)).toUpperCase();
  const shortEvent = params.eventId.replace(/[^a-z0-9]/gi, '').slice(0, 3).toUpperCase() || 'SCR';
  return {
    orderId: `SCR-${shortEvent}-${token}`,
    passCode: `NFC-${shortEvent}-${params.tierKey.slice(0, 3).toUpperCase()}-${token}`,
    eventId: params.eventId,
    eventName: params.eventName,
    city: params.city,
    venue: params.venue,
    ...(params.venueName ? { venueName: params.venueName } : {}),
    ...(params.fullAddress ? { fullAddress: params.fullAddress } : {}),
    ...(typeof params.latitude === 'number' ? { latitude: params.latitude } : {}),
    ...(typeof params.longitude === 'number' ? { longitude: params.longitude } : {}),
    ...(params.landmark ? { landmark: params.landmark } : {}),
    date: params.date,
    time: params.time,
    accent: params.accent,
    tierKey: params.tierKey,
    tierName: params.tierName,
    quantity: params.quantity,
    promoCode: params.promoCode,
    attendee: params.attendee,
    paymentMethod: params.paymentMethod,
    ...(params.addons && params.addons.length ? { addons: params.addons } : {}),
    ...(params.gift && params.gift.isGift ? { gift: params.gift } : {}),
    totals: params.totals,
    issuedAt: new Date().toISOString(),
  };
}

export function isEventTonight(ev: { isTonight?: boolean; date?: string; eventId?: string; id?: string }): boolean {
  if (ev.isTonight) return true;
  const evId = ev.eventId || ev.id;
  if (evId === 'solaris-eclipse' || evId === 'aurora-skydeck') return true;
  return Boolean(ev.date && /tonight/i.test(ev.date));
}

export function buildPassQRMatrix(seed: string, size = 21): number[][] {
  const n = Math.max(17, Math.min(29, size));
  const grid: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  const reserved: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        reserved[r][c] = true;
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          grid[r][c] = 0;
        } else if (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)) {
          grid[r][c] = 1;
        } else {
          grid[r][c] = 0;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  for (let i = 8; i < n - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    const bit = i % 2 === 0 ? 1 : 0;
    grid[6][i] = bit;
    grid[i][6] = bit;
  }

  let hash = 2166136261;
  const text = seed || 'SCORCH-PASS';
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (reserved[r][c]) continue;
      hash ^= (r * 31 + c * 17 + 7);
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 100 < 52 ? 1 : 0;
    }
  }
  return grid;
}

export function computeDeckCardTransform(offsetIndex: number, dragX = 0) {
  const idx = Math.max(0, Math.min(4, offsetIndex));
  if (idx === 0) {
    return {
      translateX: Math.round(dragX),
      translateY: 0,
      scale: 1,
      opacity: 1,
      rotateDeg: Number((dragX * 0.045).toFixed(2)),
      zIndex: 10,
    };
  }
  return {
    translateX: 0,
    translateY: idx * 14,
    scale: Number(Math.max(0.84, 1 - idx * 0.045).toFixed(3)),
    opacity: Number(Math.max(0.45, 1 - idx * 0.18).toFixed(2)),
    rotateDeg: 0,
    zIndex: 10 - idx,
  };
}

export function computeFoilShift(tiltX: number, tiltY: number) {
  const cx = Math.max(-1, Math.min(1, Number.isFinite(tiltX) ? tiltX : 0));
  const cy = Math.max(-1, Math.min(1, Number.isFinite(tiltY) ? tiltY : 0));
  return {
    rotX: Number((-cy * 11).toFixed(2)),
    rotY: Number((cx * 13).toFixed(2)),
    angleDeg: Math.round(125 + cx * 38 + cy * 22),
    bgX: Math.round(50 + cx * 32),
    bgY: Math.round(50 + cy * 32),
  };
}

export type TravelMode = 'driving' | 'transit' | 'walking';

export function buildVenueMapLinks(latitude: number, longitude: number, travelMode: TravelMode = 'driving') {
  const validCoords = Number.isFinite(latitude) && Number.isFinite(longitude);
  if (!validCoords) {
    return { googleSearchUrl: '', googleDirectionsUrl: '', appleMapsUrl: '' };
  }
  const lat = Number(latitude).toFixed(6).replace(/\.?0+$/, '');
  const lng = Number(longitude).toFixed(6).replace(/\.?0+$/, '');
  const mode: TravelMode = travelMode === 'transit' || travelMode === 'walking' ? travelMode : 'driving';
  return {
    googleSearchUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    googleDirectionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${mode}`,
    appleMapsUrl: `https://maps.apple.com/?daddr=${lat},${lng}`,
  };
}

export function isAppleMobileUA(userAgent = ''): boolean {
  return /iPhone|iPad|iPod/i.test(userAgent || '');
}

export function computeHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

export function formatDistanceEta(distanceKm: number, travelMode: TravelMode = 'driving') {
  const safeKm = Math.max(0.1, Number.isFinite(distanceKm) ? Number(distanceKm.toFixed(1)) : 0.1);
  const kmText = `${safeKm.toFixed(1)} km`;
  if (travelMode === 'walking') {
    const mins = Math.max(2, Math.round((safeKm / 4.8) * 60));
    return {
      km: safeKm,
      approxMinutes: mins,
      shortLabel: `${kmText} away`,
      label: `${kmText} away, about ${mins} min on foot (approx.)`,
    };
  }
  if (travelMode === 'transit') {
    const mins = Math.max(5, Math.round((safeKm / 20) * 60 + 6));
    return {
      km: safeKm,
      approxMinutes: mins,
      shortLabel: `${kmText} away`,
      label: `${kmText} away, about ${mins} min by transit (approx.)`,
    };
  }
  // Default city driving speed ~26.5 km/h so ~12.4 km yields ~28 min by car
  const mins = Math.max(3, Math.round((safeKm / 26.5) * 60));
  return {
    km: safeKm,
    approxMinutes: mins,
    shortLabel: `${kmText} away`,
    label: `${kmText} away, about ${mins} min by car (approx.)`,
  };
}

export function formatGatesCountdown(remainingSeconds: number): {
  hh: string;
  mm: string;
  ss: string;
  label: string;
} {
  const total = Math.max(0, Math.floor(Number.isFinite(remainingSeconds) ? remainingSeconds : 0));
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (v: number) => String(v).padStart(2, '0');
  const hh = pad(hours);
  const mm = pad(mins);
  const ss = pad(secs);
  return {
    hh,
    mm,
    ss,
    label: `Gates open in ${hh}:${mm}:${ss}`,
  };
}

export function buildPassIcsContent(params: {
  passCode: string;
  eventName: string;
  venueName: string;
  fullAddress: string;
  city: string;
  dateText: string;
  timeText: string;
  latitude?: number;
  longitude?: number;
  issuedAt?: string;
}): string {
  const escapeIcs = (str: string) =>
    String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

  const links =
    typeof params.latitude === 'number' && typeof params.longitude === 'number'
      ? buildVenueMapLinks(params.latitude, params.longitude, 'driving')
      : { googleSearchUrl: '' };

  const locationCombined = [params.venueName, params.fullAddress || params.city, links.googleSearchUrl]
    .filter(Boolean)
    .join(' - ');

  const stamp = (params.issuedAt ? new Date(params.issuedAt) : new Date())
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');

  // Default upcoming evening window (9:00 PM UTC-adjusted local date anchor if not parsed)
  const startDate = new Date();
  startDate.setDate(startDate.getDate() + 1);
  startDate.setHours(21, 0, 0, 0);
  const endDate = new Date(startDate.getTime() + 5 * 3600 * 1000);
  const fmtDt = (d: Date) =>
    `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}00Z`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SCORCH//Nightlife Pass//EN',
    'BEGIN:VEVENT',
    `UID:${escapeIcs(params.passCode)}@scorch.live`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${fmtDt(startDate)}`,
    `DTEND:${fmtDt(endDate)}`,
    `SUMMARY:${escapeIcs(`${params.eventName} · SCORCH Pass`)}`,
    `LOCATION:${escapeIcs(locationCombined)}`,
    ...(links.googleSearchUrl ? [`URL:${links.googleSearchUrl}`] : []),
    `DESCRIPTION:${escapeIcs(`Pass Code: ${params.passCode} | ${params.dateText} ${params.timeText}${links.googleSearchUrl ? ` | Map: ${links.googleSearchUrl}` : ''}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
}

export function buildPassShareText(params: {
  eventName: string;
  passCode: string;
  venueName: string;
  city: string;
  latitude?: number;
  longitude?: number;
  fallbackUrl?: string;
}): string {
  const links =
    typeof params.latitude === 'number' && typeof params.longitude === 'number'
      ? buildVenueMapLinks(params.latitude, params.longitude, 'driving')
      : { googleSearchUrl: '' };
  const mapPart = links.googleSearchUrl ? `Venue Map: ${links.googleSearchUrl}` : params.fallbackUrl || '';
  return `SCORCH Pass (${params.passCode}) — ${params.eventName} at ${params.venueName}, ${params.city}. ${mapPart}`.trim();
}

export interface TimetableSlot {
  slotId: string;
  eventId: string;
  eventName: string;
  date: string;
  stage: string;
  artistId: string;
  artistName: string;
  startTime: string;
  endTime: string;
}

export function slugifyArtistId(rawName: string): string {
  const cleaned = String(rawName || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\bx\b/gi, ' ')
    .replace(/&/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'artist';
}

export function parseNightMinutes(hhmm: string): number {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return 0;
  const h = Math.max(0, Math.min(23, Number(m[1])));
  const min = Math.max(0, Math.min(59, Number(m[2])));
  // Club/festival night window runs 12:00 through 11:59 next morning
  const baseMinutes = h * 60 + min;
  return h < 12 ? baseMinutes + 1440 : baseMinutes;
}

export function detectScheduleClashes(slots: TimetableSlot[]) {
  const normalized = (slots || []).map((s) => {
    const start = parseNightMinutes(s.startTime);
    let end = parseNightMinutes(s.endTime);
    if (end <= start) end += 1440;
    return { slot: s, start, end };
  });

  const clashIds = new Set<string>();
  const pairs: Array<{ a: TimetableSlot; b: TimetableSlot; reason: string }> = [];

  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      const A = normalized[i];
      const B = normalized[j];
      const sameNight = A.slot.eventId === B.slot.eventId || A.slot.date === B.slot.date;
      if (!sameNight) continue;
      if (A.start < B.end && B.start < A.end) {
        clashIds.add(A.slot.slotId);
        clashIds.add(B.slot.slotId);
        pairs.push({
          a: A.slot,
          b: B.slot,
          reason: `${A.slot.artistName} (${A.slot.stage} ${A.slot.startTime}–${A.slot.endTime}) overlaps ${B.slot.artistName} (${B.slot.stage} ${B.slot.startTime}–${B.slot.endTime})`,
        });
      }
    }
  }

  return {
    hasClash: pairs.length > 0,
    clashCount: pairs.length,
    clashSlotIds: Array.from(clashIds),
    pairs,
  };
}

export interface CheckoutAddonCatalogItem {
  id: 'parking' | 'cloakroom' | 'fast-entry' | 'drinks-2' | 'drinks-5' | 'merch';
  name: string;
  nameHi: string;
  desc: string;
  descHi: string;
  priceINR: number;
  maxQty: number;
}

export const SCORCH_ADDONS: CheckoutAddonCatalogItem[] = [
  { id: 'parking', name: 'Valet Parking', nameHi: 'वैले पार्किंग', desc: 'Reserved gate-side bay', descHi: 'गेट के पास सुरक्षित पार्किंग', priceINR: 299, maxQty: 4 },
  { id: 'cloakroom', name: 'Cloakroom Locker', nameHi: 'क्लोकरूम लॉकर', desc: 'USB-C Locker · Bags & Jackets', descHi: 'बैग व जैकेट के लिए सुरक्षित लॉकर', priceINR: 149, maxQty: 6 },
  { id: 'fast-entry', name: 'Fast-Entry Lane', nameHi: 'फ़ास्ट-एंट्री लेन', desc: 'Zero-queue priority scan', descHi: 'बिना कतार प्राथमिकता प्रवेश', priceINR: 499, maxQty: 6 },
  { id: 'drinks-2', name: 'Drink Coupons (×2)', nameHi: 'ड्रिंक कूपन (×2)', desc: '2 Pre-loaded Bar Tokens', descHi: '2 प्री-लोडेड बार टोकन', priceINR: 799, maxQty: 6 },
  { id: 'drinks-5', name: 'Drink Coupons (×5)', nameHi: 'ड्रिंक कूपन (×5)', desc: '5 Bar Tokens + 10% Saver', descHi: '5 बार टोकन + 10% बचत', priceINR: 1799, maxQty: 4 },
  { id: 'merch', name: 'SCORCH Tour Tee', nameHi: 'SCORCH टूर टी-शर्ट', desc: 'Heavyweight 280GSM Black', descHi: '280GSM ब्लैक कलेक्टर टी', priceINR: 1299, maxQty: 4 },
];

export function calculateAddonsTotal(
  selectedQtyMap: Record<string, number>,
  catalog: CheckoutAddonCatalogItem[] = SCORCH_ADDONS
) {
  let addonsSubtotal = 0;
  const items: OrderAddonItem[] = [];
  for (const item of catalog) {
    const raw = selectedQtyMap?.[item.id] ?? 0;
    const qty = Math.max(0, Math.min(item.maxQty, Math.floor(Number(raw) || 0)));
    if (qty > 0) {
      addonsSubtotal += item.priceINR * qty;
      items.push({ id: item.id, name: item.name, priceINR: item.priceINR, qty });
    }
  }
  return { addonsSubtotal, items };
}

export function validateGiftDetails(input: {
  isGift: boolean;
  recipientName: string;
  recipientPhone: string;
  giftMessage: string;
}) {
  if (!input.isGift) {
    return { valid: true, errors: {} as { recipientName?: string; recipientPhone?: string; giftMessage?: string } };
  }
  const errors: { recipientName?: string; recipientPhone?: string; giftMessage?: string } = {};
  const name = (input.recipientName || '').trim();
  const phoneDigits = (input.recipientPhone || '').replace(/\D/g, '');
  const msg = (input.giftMessage || '').trim();

  if (name.length < 2) {
    errors.recipientName = 'Enter the recipient name (min 2 characters).';
  }
  if (!(phoneDigits.length === 10 || (phoneDigits.length === 12 && phoneDigits.startsWith('91')))) {
    errors.recipientPhone = 'Enter a valid 10-digit Indian mobile number for the recipient.';
  }
  if (msg.length > 140) {
    errors.giftMessage = 'Keep gift note under 140 characters.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function buildGiftShareUrl(params: {
  origin: string;
  pathname?: string;
  orderId: string;
  eventId: string;
  recipientName?: string;
}): string {
  const baseOrigin = (params.origin || 'https://scorch.live').replace(/\/+$/, '');
  const path = params.pathname && params.pathname !== '/' ? params.pathname : '/';
  const qs = new URLSearchParams({
    gift: params.orderId,
    event: params.eventId,
    ...(params.recipientName ? { to: params.recipientName.trim() } : {}),
  });
  return `${baseOrigin}${path}#passes?${qs.toString()}`;
}

export function buildWhatsAppShareUrl(params: {
  eventName: string;
  date: string;
  venue: string;
  passCode?: string;
  ticketUrl: string;
}): string {
  const codePart = params.passCode ? ` | Pass: ${params.passCode}` : '';
  const text = `SCORCH Pass — ${params.eventName} on ${params.date} at ${params.venue}${codePart}. Ticket Link: ${params.ticketUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export type ScorchLang = 'en' | 'hi';

const SCORCH_I18N_CORE: Record<ScorchLang, Record<string, string>> = {
  en: {
    'nav.home': 'Home',
    'nav.events': 'Events',
    'nav.passes': 'Passes',
    'nav.checkout': 'Checkout',
    'nav.bag': 'Bag',
    'nav.cta': 'Get Passes',
    'nav.refund': 'Refund Policy',
    'hero.explore': 'Explore Lineup',
    'hero.season': 'Season Pass',
    'detail.buyNow': 'BUY NOW',
    'detail.venue': 'Venue',
    'detail.timetable': 'Timetable',
    'detail.mySchedule': 'My Schedule',
    'detail.rules': 'Event Rules',
    'artist.follow': 'FOLLOW',
    'artist.following': 'FOLLOWING',
    'checkout.addons': 'Add-Ons & Upgrades',
    'checkout.giftToggle': 'This is a gift',
    'passes.whatsapp': 'SEND VIA WHATSAPP',
    'faq.heading': 'FREQUENTLY ASKED QUESTIONS',
  },
  hi: {
    'nav.home': 'होम',
    'nav.events': 'इवेंट्स',
    'nav.passes': 'पास',
    'nav.checkout': 'चेकआउट',
    'nav.bag': 'बैग',
    'nav.cta': 'पास लें',
    'nav.refund': 'रिफ़ंड नीति',
    'hero.explore': 'लाइनअप देखें',
    'hero.season': 'सीज़न पास',
    'detail.buyNow': 'अभी खरीदें',
    'detail.venue': 'स्थान (वेन्यू)',
    'detail.timetable': 'टाइमटेबल',
    'detail.mySchedule': 'मेरा शेड्यूल',
    'detail.rules': 'इवेंट नियम',
    'artist.follow': 'फ़ॉलो करें',
    'artist.following': 'फ़ॉलो किया गया',
    'checkout.addons': 'ऐड-ऑन और अपग्रेड',
    'checkout.giftToggle': 'यह एक गिफ़्ट है',
    'passes.whatsapp': 'व्हाट्सऐप से भेजें',
    'faq.heading': 'अक्सर पूछे जाने वाले सवाल',
  },
};

export function translateScorchKey(lang: ScorchLang, key: string): string {
  const dict = SCORCH_I18N_CORE[lang] || SCORCH_I18N_CORE.en;
  return dict[key] || SCORCH_I18N_CORE.en[key] || key;
}

// 1. Ticket Transfer & Face-Value Resale Helpers
export type PassLifecycleStatus = 'active' | 'transferred' | 'resale_listed';

export function getPassFaceValueINR(order: {
  totals?: { subtotal?: number; discountedSubtotal?: number; total?: number };
  priceINR?: number;
  quantity?: number;
}): number {
  const raw =
    order?.totals?.discountedSubtotal ??
    order?.totals?.subtotal ??
    order?.totals?.total ??
    ((order?.priceINR || 1999) * (order?.quantity || 1));
  return Math.max(1, Math.round(Number(raw) || 1999));
}

export function validatePassTransferInput(input: { recipientName: string; recipientPhone: string }) {
  const errors: { recipientName?: string; recipientPhone?: string } = {};
  const name = String(input?.recipientName || '').trim();
  const phoneDigits = String(input?.recipientPhone || '').replace(/\D/g, '');
  if (name.length < 2) {
    errors.recipientName = 'Enter the recipient name (min 2 characters).';
  }
  if (!(phoneDigits.length === 10 || (phoneDigits.length === 12 && phoneDigits.startsWith('91')))) {
    errors.recipientPhone = 'Enter a valid 10-digit Indian mobile number.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateResaleListing(priceINR: number, faceValueINR: number) {
  const cap = Math.max(1, Math.round(Number(faceValueINR) || 0));
  const price = Math.round(Number(priceINR));
  if (!Number.isFinite(price) || price < 1) {
    return { valid: false, error: 'Enter a resale price of at least ₹1.', cappedPrice: cap };
  }
  if (price > cap) {
    return {
      valid: false,
      error: `Face-value cap enforced: resale price cannot exceed ${formatINR(cap)}.`,
      cappedPrice: cap,
    };
  }
  return { valid: true, error: '', cappedPrice: price };
}

// 2. Squad Helpers
export interface SquadMember {
  id: string;
  name: string;
  initials: string;
  accent: 'magenta' | 'violet' | 'lime';
  eventIds: string[];
  tierName?: string;
}

export function computeAvatarInitials(fullName: string): string {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SC';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getFriendsForEvent(friends: SquadMember[], eventId: string): SquadMember[] {
  if (!eventId) return [];
  return (friends || []).filter((f) => Array.isArray(f.eventIds) && f.eventIds.includes(eventId));
}

export function formatSquadGoingLabel(count: number, lang: ScorchLang = 'en'): string {
  const safe = Math.max(0, Math.floor(count || 0));
  if (lang === 'hi') {
    if (safe === 0) return 'अभी कोई दोस्त नहीं जुड़ा';
    if (safe === 1) return '1 दोस्त जा रहा है';
    return `${safe} दोस्त जा रहे हैं`;
  }
  if (safe === 0) return 'No squad friends going yet';
  if (safe === 1) return '1 friend is going';
  return `${safe} friends are going`;
}

// 3. Loyalty & Rewards Helpers
export type LoyaltyTier = 'Silver' | 'Gold' | 'Platinum';

export interface RewardVoucher {
  id: string;
  title: string;
  titleHi: string;
  pointsCost: number;
  discountINR: number;
}

export const SCORCH_REWARDS: RewardVoucher[] = [
  { id: 'rew-100', title: '₹100 Off Next Pass', titleHi: 'अगले पास पर ₹100 की छूट', pointsCost: 200, discountINR: 100 },
  { id: 'rew-300', title: '₹300 Off VIP / Drop', titleHi: 'VIP या ड्रॉप पर ₹300 की छूट', pointsCost: 500, discountINR: 300 },
  { id: 'rew-700', title: '₹700 Backstage Boost', titleHi: 'बैकस्टेज पर ₹700 की छूट', pointsCost: 1000, discountINR: 700 },
];

export function calculateLoyaltyPointsEarned(amountSpentINR: number): number {
  const safe = Number.isFinite(amountSpentINR) ? Math.max(0, amountSpentINR) : 0;
  return Math.floor(safe / 10);
}

export function getLoyaltyTierStatus(totalPoints: number): {
  tier: LoyaltyTier;
  nextTier: LoyaltyTier | null;
  currentPoints: number;
  tierFloor: number;
  nextThreshold: number;
  progressPercent: number;
  pointsToNext: number;
} {
  const pts = Math.max(0, Math.floor(Number(totalPoints) || 0));
  if (pts >= 3000) {
    return {
      tier: 'Platinum',
      nextTier: null,
      currentPoints: pts,
      tierFloor: 3000,
      nextThreshold: 3000,
      progressPercent: 100,
      pointsToNext: 0,
    };
  }
  if (pts >= 1000) {
    const span = 3000 - 1000;
    const progressPercent = Math.max(4, Math.min(99, Math.round(((pts - 1000) / span) * 100)));
    return {
      tier: 'Gold',
      nextTier: 'Platinum',
      currentPoints: pts,
      tierFloor: 1000,
      nextThreshold: 3000,
      progressPercent,
      pointsToNext: 3000 - pts,
    };
  }
  const span = 1000;
  const progressPercent = pts === 0 ? 0 : Math.max(4, Math.min(99, Math.round((pts / span) * 100)));
  return {
    tier: 'Silver',
    nextTier: 'Gold',
    currentPoints: pts,
    tierFloor: 0,
    nextThreshold: 1000,
    progressPercent,
    pointsToNext: 1000 - pts,
  };
}

export function canRedeemReward(pointsBalance: number, pointsCost: number): boolean {
  const bal = Math.max(0, Math.floor(Number(pointsBalance) || 0));
  const cost = Math.max(1, Math.floor(Number(pointsCost) || 0));
  return bal >= cost;
}

// 4. Event Day SOS Helpers
export function buildEventSosInfo(params: {
  city?: string;
  venueName?: string;
  tierKey?: string;
  latitude?: number;
  longitude?: number;
}) {
  const cityPhones: Record<string, string> = {
    Mumbai: '+912248907711',
    Goa: '+918324890772',
    Bengaluru: '+918048907733',
    'New Delhi': '+911148907744',
    Pune: '+912048907755',
    Hyderabad: '+914048907766',
  };
  const phone = cityPhones[params.city || ''] || '+912248907700';
  const venue = params.venueName || 'Main Arena';
  const gate =
    params.tierKey === 'backstage'
      ? 'Gate C · Artist & Backstage Desk'
      : params.tierKey === 'vip'
        ? 'Gate V · Priority Fast-Track Desk'
        : 'Gate A · Main Concourse Entry';
  const lat = Number.isFinite(params.latitude) ? Number(params.latitude) : 18.9942;
  const lng = Number.isFinite(params.longitude) ? Number(params.longitude) : 72.8154;
  const helpMapUrl = buildVenueMapLinks(lat, lng, 'walking').googleSearchUrl;

  return {
    helpdeskPhone: phone,
    helpdeskTelHref: `tel:${phone}`,
    medicalPoint: `First-Aid & Ambulance Bay near ${venue} North Concourse`,
    entryGateDetails: `${gate} · Bring valid 21+ physical Photo ID`,
    lostAndFound: `Security Locker Desk opposite Box Office · Unclaimed items held 7 days (sos@scorch.live)`,
    helpMapUrl,
  };
}

// 5. Post-Event Reviews & Gallery Helpers
export interface EventReviewRecord {
  id: string;
  eventId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export function isEventPast(ev: { isPast?: boolean; dateBucket?: string } | null | undefined): boolean {
  if (!ev) return false;
  return Boolean(ev.isPast === true || ev.dateBucket === 'Past');
}

export function computeAverageRating(reviews: EventReviewRecord[]): {
  average: number;
  count: number;
  label: string;
} {
  const list = Array.isArray(reviews) ? reviews : [];
  if (!list.length) {
    return { average: 0, count: 0, label: '' };
  }
  const sum = list.reduce((acc, r) => acc + Math.max(1, Math.min(5, Number(r.rating) || 0)), 0);
  const average = Number((sum / list.length).toFixed(1));
  return {
    average,
    count: list.length,
    label: `★ ${average.toFixed(1)} (${list.length})`,
  };
}

export function canUserReviewEvent(
  ev: { id?: string; isPast?: boolean; dateBucket?: string } | null | undefined,
  orders: Array<{ eventId?: string; status?: string }>
): boolean {
  if (!ev || !ev.id || !isEventPast(ev)) return false;
  return (orders || []).some((o) => o.eventId === ev.id && o.status !== 'transferred');
}

export function validateReviewInput(input: { rating: number; comment: string }) {
  const errors: { rating?: string; comment?: string } = {};
  const rating = Math.round(Number(input?.rating) || 0);
  const comment = String(input?.comment || '').trim();
  if (rating < 1 || rating > 5) {
    errors.rating = 'Select a star rating from 1 to 5.';
  }
  if (comment.length < 5) {
    errors.comment = 'Write a short review (min 5 characters).';
  } else if (comment.length > 280) {
    errors.comment = 'Keep your review under 280 characters.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

// 6. Cab Booking Links (Uber + Ola)
export function buildCabBookingLinks(latitude: number, longitude: number, venueName = 'SCORCH Venue') {
  const valid = Number.isFinite(latitude) && Number.isFinite(longitude);
  if (!valid) {
    return { uberUrl: '', olaUrl: '' };
  }
  const lat = Number(latitude).toFixed(6).replace(/\.?0+$/, '');
  const lng = Number(longitude).toFixed(6).replace(/\.?0+$/, '');
  const nickname = encodeURIComponent(String(venueName || 'SCORCH Venue').trim() || 'SCORCH Venue');
  return {
    uberUrl: `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${lat}&dropoff[longitude]=${lng}&dropoff[nickname]=${nickname}`,
    olaUrl: `https://olawebcdn.com/assets/ola-universal-link.html?lat=${lat}&lng=${lng}`,
  };
}

// 7. Combo Pass & City Season Pass Bundle Helpers
export interface BundlePricedEvent {
  id: string;
  name: string;
  city: string;
  price: number;
  isPast?: boolean;
}

export function calculateComboBundlePrice(events: BundlePricedEvent[]) {
  const list = Array.isArray(events) ? events.slice(0, 3) : [];
  const count = list.length;
  const originalTotal = list.reduce((sum, ev) => sum + Math.max(0, Math.round(Number(ev.price) || 0)), 0);
  const discountRate = count === 3 ? 0.15 : count === 2 ? 0.1 : 0;
  const discountPercent = Math.round(discountRate * 100);
  const savingsINR = Math.round(originalTotal * discountRate);
  const finalTotal = Math.max(0, originalTotal - savingsINR);
  return {
    count,
    originalTotal,
    discountRate,
    discountPercent,
    savingsINR,
    finalTotal,
    saveLabel: `YOU SAVE Rs.${savingsINR.toLocaleString('en-IN')}`,
  };
}

export function calculateCitySeasonBundle(events: BundlePricedEvent[], city: string, discountRate = 0.25) {
  const targetCity = String(city || '').trim();
  const cityEvents = (events || []).filter((e) => e.city === targetCity);
  const activeCityEvents = cityEvents.filter((e) => !e.isPast);
  const bundleEvents = activeCityEvents.length > 0 ? activeCityEvents : cityEvents;
  const originalTotal = bundleEvents.reduce((sum, ev) => sum + Math.max(0, Math.round(Number(ev.price) || 0)), 0);
  const safeRate = Math.max(0.16, Math.min(0.5, Number(discountRate) || 0.25));
  const discountPercent = Math.round(safeRate * 100);
  const savingsINR = Math.round(originalTotal * safeRate);
  const finalTotal = Math.max(0, originalTotal - savingsINR);
  return {
    city: targetCity,
    events: bundleEvents,
    count: bundleEvents.length,
    originalTotal,
    discountRate: safeRate,
    discountPercent,
    savingsINR,
    finalTotal,
    saveLabel: `YOU SAVE Rs.${savingsINR.toLocaleString('en-IN')}`,
  };
}

// 8. Checkout Student & Group Discounts (Non-Stackable with Promo Code)
export function validateStudentVerification(input: { collegeName: string; studentId: string }) {
  const errors: { collegeName?: string; studentId?: string } = {};
  const collegeName = String(input?.collegeName || '').trim();
  const studentId = String(input?.studentId || '').trim().toUpperCase();
  if (collegeName.length < 3) {
    errors.collegeName = 'Enter your college or university name (min 3 characters).';
  }
  if (!/^[A-Z0-9][A-Z0-9/-]{2,19}$/.test(studentId) || !/\d/.test(studentId)) {
    errors.studentId = 'Enter a valid student ID number (min 4 chars with digits).';
  }
  return {
    valid: Object.keys(errors).length === 0,
    collegeName,
    studentId,
    errors,
  };
}

export function getGroupDiscountStatus(quantity: number) {
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  if (qty >= 10) {
    return {
      unlocked: true,
      discountRate: 0.1,
      remainingForGroup: 0,
      label: 'GROUP RATE UNLOCKED · 10% OFF',
    };
  }
  const remaining = 10 - qty;
  return {
    unlocked: false,
    discountRate: 0,
    remainingForGroup: remaining,
    label: `Add ${remaining} more ticket${remaining === 1 ? '' : 's'} to unlock group rate`,
  };
}

export function resolveCheckoutDiscount(params: {
  promoCode: string | null;
  promoRate: number;
  studentVerified: boolean;
  quantity: number;
}): {
  source: 'promo' | 'student' | 'group' | 'none';
  discountRate: number;
  label: string;
  nonStackNote: string;
} {
  const hasPromo = Boolean(params.promoCode && params.promoRate > 0);
  const group = getGroupDiscountStatus(params.quantity);

  if (hasPromo) {
    const blocked: string[] = [];
    if (params.studentVerified) blocked.push('Student (15%)');
    if (group.unlocked) blocked.push('Group (10%)');
    return {
      source: 'promo',
      discountRate: params.promoRate,
      label: `Promo (${params.promoCode} · ${Math.round(params.promoRate * 100)}% off)`,
      nonStackNote: blocked.length
        ? `${blocked.join(' / ')} cannot be stacked with promo code ${params.promoCode}.`
        : '',
    };
  }

  if (params.studentVerified) {
    return {
      source: 'student',
      discountRate: 0.15,
      label: 'Student Verified (15% off)',
      nonStackNote: group.unlocked ? 'Student 15% active (cannot stack with Group 10%).' : '',
    };
  }

  if (group.unlocked) {
    return {
      source: 'group',
      discountRate: 0.1,
      label: 'Group Rate (10% off)',
      nonStackNote: '',
    };
  }

  return {
    source: 'none',
    discountRate: 0,
    label: 'Discount',
    nonStackNote: '',
  };
}

// 9. Stylized Top-View Stage Map Zones (#detail)
export type StageZoneId = 'vip' | 'front-row' | 'mid-zone' | 'balcony';

export interface StageZoneItem {
  id: StageZoneId;
  name: string;
  tierKey: DetailTierSpec['key'];
  priceINR: number;
  left: number;
  soldOut: boolean;
}

export function buildEventStageZones(
  ev: { id?: string; ticketsLeft?: number },
  tiers: DetailTierSpec[]
): { stageLabel: string; zones: StageZoneItem[] } {
  const tierByKey = new Map<DetailTierSpec['key'], DetailTierSpec>();
  (tiers || []).forEach((t) => tierByKey.set(t.key, t));

  const getPrice = (key: DetailTierSpec['key'], fallback: number) =>
    tierByKey.get(key)?.priceINR ?? fallback;

  const id = String(ev?.id || 'solaris-eclipse');
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }

  const baseLeft = Math.max(8, Math.round(Number(ev?.ticketsLeft) || 24));
  const balconySoldOut = id === 'solaris-eclipse' ? true : hash % 2 === 0;
  const frontRowSoldOut = id === 'solaris-eclipse' ? false : !balconySoldOut && hash % 3 === 1;

  const vipLeft = Math.max(3, Math.min(18, Math.round(baseLeft * 0.25) + (hash % 4)));
  const frontRowLeft = frontRowSoldOut ? 0 : Math.max(2, Math.min(12, Math.round(baseLeft * 0.14) + 1));
  const midZoneLeft = Math.max(6, Math.round(baseLeft * 0.62));
  const balconyLeft = balconySoldOut ? 0 : Math.max(2, Math.min(10, Math.round(baseLeft * 0.2) + 2));

  return {
    stageLabel: 'STAGE',
    zones: [
      {
        id: 'vip',
        name: 'VIP',
        tierKey: 'vip',
        priceINR: getPrice('vip', 4599),
        left: vipLeft,
        soldOut: false,
      },
      {
        id: 'front-row',
        name: 'Front Row',
        tierKey: 'backstage',
        priceINR: getPrice('backstage', 8199),
        left: frontRowLeft,
        soldOut: frontRowSoldOut,
      },
      {
        id: 'mid-zone',
        name: 'Mid Zone',
        tierKey: 'general',
        priceINR: getPrice('general', 2499),
        left: midZoneLeft,
        soldOut: false,
      },
      {
        id: 'balcony',
        name: 'Balcony',
        tierKey: 'group',
        priceINR: getPrice('group', 8499),
        left: balconyLeft,
        soldOut: balconySoldOut,
      },
    ],
  };
}

// 10. Checkout Spin & Win Wheel (1 Spin Per Order + LocalStorage Coupon)
export interface SpinWheelReward {
  id: 'off5' | 'off10' | 'drink' | 'pts50' | 'retry';
  label: string;
  shortLabel: string;
  type: 'discount_pct' | 'free_drink' | 'bonus_points' | 'none';
  discountRate: number;
  pointsBonus: number;
  color: string;
}

export const SPIN_WHEEL_REWARDS: SpinWheelReward[] = [
  { id: 'off5', label: '5% off', shortLabel: '5% OFF', type: 'discount_pct', discountRate: 0.05, pointsBonus: 0, color: '#FF2E7E' },
  { id: 'off10', label: '10% off', shortLabel: '10% OFF', type: 'discount_pct', discountRate: 0.1, pointsBonus: 0, color: '#6A3DFF' },
  { id: 'drink', label: 'Free drink coupon', shortLabel: 'FREE DRINK', type: 'free_drink', discountRate: 0, pointsBonus: 0, color: '#C6FF00' },
  { id: 'pts50', label: '50 bonus points', shortLabel: '+50 PTS', type: 'bonus_points', discountRate: 0, pointsBonus: 50, color: '#FF2E7E' },
  { id: 'retry', label: 'Try again', shortLabel: 'TRY AGAIN', type: 'none', discountRate: 0, pointsBonus: 0, color: '#2b2d3b' },
];

export interface SavedSpinCoupon {
  code: string;
  rewardId: SpinWheelReward['id'];
  label: string;
  type: 'discount_pct' | 'free_drink';
  discountRate: number;
  sourceOrderId: string;
  createdAt: string;
  used: boolean;
}

export function pickSpinWheelOutcome(randomVal = Math.random(), jitterNorm = Math.random()) {
  const count = SPIN_WHEEL_REWARDS.length;
  const safeRand = Math.max(0, Math.min(0.999999, Number.isFinite(randomVal) ? randomVal : 0));
  const index = Math.floor(safeRand * count);
  const reward = SPIN_WHEEL_REWARDS[index];
  const sliceDeg = 360 / count;
  const safeJitter = (Math.max(0, Math.min(1, Number.isFinite(jitterNorm) ? jitterNorm : 0.5)) - 0.5) * (sliceDeg * 0.44);
  const fullTurns = 6 * 360;
  const targetRotationDeg = Number((fullTurns + (360 - index * sliceDeg) % 360 + safeJitter).toFixed(2));
  return { index, reward, sliceDeg, targetRotationDeg };
}

export function createSpinCoupon(reward: SpinWheelReward, sourceOrderId: string, seedSuffix = ''): SavedSpinCoupon | null {
  if (!reward || (reward.type !== 'discount_pct' && reward.type !== 'free_drink')) {
    return null;
  }
  const suffix = (seedSuffix || Math.random().toString(36).slice(2, 6)).toUpperCase();
  const prefix = reward.id === 'off10' ? 'SPIN10' : reward.id === 'off5' ? 'SPIN5' : 'DRINK';
  return {
    code: `${prefix}-${suffix}`,
    rewardId: reward.id,
    label: reward.label,
    type: reward.type,
    discountRate: reward.discountRate,
    sourceOrderId,
    createdAt: new Date().toISOString(),
    used: false,
  };
}

// 11. My Passport Collectible Badges
export type PassportBadgeId = 'first-night' | '3-events-club' | 'early-bird' | 'squad-leader' | 'night-owl';

export interface PassportOrderLike {
  eventId?: string;
  eventName?: string;
  date?: string;
  time?: string;
  tierKey?: string;
  quantity?: number;
  promoCode?: string | null;
  bundleType?: string | null;
  bundleEvents?: Array<{ id?: string; name?: string }>;
  status?: string;
}

export interface PassportBadgeStatus {
  id: PassportBadgeId;
  name: string;
  description: string;
  requirement: string;
  icon: string;
  accent: 'magenta' | 'violet' | 'lime';
  unlocked: boolean;
  progressText: string;
}

export function evaluatePassportBadges(
  orders: PassportOrderLike[],
  squadFriendsCount = 0
): PassportBadgeStatus[] {
  const activeOrders = (orders || []).filter((o) => o && o.status !== 'transferred');
  const distinctEvents = new Set<string>();
  let hasEarlyBird = false;
  let hasGroupOrder = false;
  let hasNightOwl = false;

  for (const ord of activeOrders) {
    if (Array.isArray(ord.bundleEvents) && ord.bundleEvents.length) {
      ord.bundleEvents.forEach((b) => {
        if (b?.id) distinctEvents.add(b.id);
      });
    } else if (ord.eventId) {
      distinctEvents.add(ord.eventId);
    }

    const usedPromoOrBundle = Boolean(ord.promoCode || ord.bundleType);
    const isFutureDrop = !isEventTonight({ eventId: ord.eventId, date: ord.date });
    if (usedPromoOrBundle || isFutureDrop) {
      hasEarlyBird = true;
    }

    if ((ord.quantity || 1) >= 4 || ord.tierKey === 'group') {
      hasGroupOrder = true;
    }

    const timeStr = String(ord.time || '');
    if (isEventTonight({ eventId: ord.eventId, date: ord.date }) || /3:00 AM|4:00 AM|5:00 AM/i.test(timeStr)) {
      hasNightOwl = true;
    }
  }

  const firstNightUnlocked = activeOrders.length >= 1;
  const threeEventsUnlocked = distinctEvents.size >= 3;
  const earlyBirdUnlocked = activeOrders.length >= 1 && hasEarlyBird;
  const squadLeaderUnlocked = activeOrders.length >= 1 && (hasGroupOrder || squadFriendsCount >= 4);
  const nightOwlUnlocked = activeOrders.length >= 1 && hasNightOwl;

  return [
    {
      id: 'first-night',
      name: 'First Night',
      description: 'Minted your very first SCORCH NFC entry pass.',
      requirement: 'Complete 1 ticket order',
      icon: '01',
      accent: 'magenta',
      unlocked: firstNightUnlocked,
      progressText: firstNightUnlocked ? 'Unlocked' : '0 / 1 pass minted',
    },
    {
      id: '3-events-club',
      name: '3 Events Club',
      description: 'Attending three or more distinct SCORCH drops across the season.',
      requirement: 'Hold passes for 3 distinct events',
      icon: '03',
      accent: 'violet',
      unlocked: threeEventsUnlocked,
      progressText: threeEventsUnlocked ? 'Unlocked' : `${Math.min(3, distinctEvents.size)} / 3 events`,
    },
    {
      id: 'early-bird',
      name: 'Early Bird',
      description: 'Locked in an upcoming drop early with a promo code, bundle, or advance pass.',
      requirement: 'Use a promo/combo or book a future event',
      icon: 'EB',
      accent: 'lime',
      unlocked: earlyBirdUnlocked,
      progressText: earlyBirdUnlocked ? 'Unlocked' : 'No advance or promo pass yet',
    },
    {
      id: 'squad-leader',
      name: 'Squad Leader',
      description: 'Moved the crew with a 4+ pass drop, Group Pass, or expanded Squad.',
      requirement: 'Buy 4+ tickets / Group Pass or add a friend',
      icon: 'SQ',
      accent: 'magenta',
      unlocked: squadLeaderUnlocked,
      progressText: squadLeaderUnlocked ? 'Unlocked' : 'Need 4+ pass order or Squad +1',
    },
    {
      id: 'night-owl',
      name: 'Night Owl',
      description: 'Certified afterhours regular on Live Tonight & 3AM–5AM closing sets.',
      requirement: 'Claim a Live Tonight or afterhours pass',
      icon: 'NO',
      accent: 'violet',
      unlocked: nightOwlUnlocked,
      progressText: nightOwlUnlocked ? 'Unlocked' : 'No afterhours / tonight pass yet',
    },
  ];
}

export function diffNewlyUnlockedBadges(
  previouslyUnlockedIds: string[],
  evaluated: PassportBadgeStatus[]
): PassportBadgeStatus[] {
  const prevSet = new Set(previouslyUnlockedIds || []);
  return (evaluated || []).filter((b) => b.unlocked && !prevSet.has(b.id));
}

// 12. Home Page "VOTE NEXT LINEUP" Poll
export interface LineupVoteCandidate {
  id: string;
  name: string;
  genre: string;
  cityHint: string;
  baseVotes: number;
}

export interface LineupVoteState {
  votedArtistId: string | null;
  votes: Record<string, number>;
}

export const SCORCH_NEXT_LINEUP_CANDIDATES: LineupVoteCandidate[] = [
  { id: 'anyma', name: 'Anyma (Genesys A/V)', genre: 'Melodic Techno · Live Visuals', cityHint: 'Goa Hilltop', baseVotes: 534 },
  { id: 'charlotte-de-witte', name: 'Charlotte de Witte', genre: 'KNTXT Industrial Techno', cityHint: 'New Delhi Glasshouse', baseVotes: 462 },
  { id: 'amelie-lens', name: 'Amelie Lens', genre: 'Acid / Peak-Time Techno', cityHint: 'Mumbai Warehouse', baseVotes: 418 },
  { id: 'four-tet', name: 'Four Tet', genre: 'Live Electronica / UKG', cityHint: 'Bengaluru Arena', baseVotes: 389 },
];

export function createInitialLineupVoteState(): LineupVoteState {
  const votes: Record<string, number> = {};
  SCORCH_NEXT_LINEUP_CANDIDATES.forEach((c) => {
    votes[c.id] = c.baseVotes;
  });
  return { votedArtistId: null, votes };
}

export function computeVotePercentages(votes: Record<string, number>): {
  totalVotes: number;
  entries: Array<LineupVoteCandidate & { count: number; percent: number }>;
} {
  const counts = SCORCH_NEXT_LINEUP_CANDIDATES.map((c) => Math.max(0, Math.floor(Number(votes?.[c.id] ?? c.baseVotes) || 0)));
  const totalVotes = counts.reduce((sum, n) => sum + n, 0);
  const rawPercents = counts.map((count) => (totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 25));
  const diff = 100 - rawPercents.reduce((s, p) => s + p, 0);
  if (diff !== 0 && rawPercents.length > 0) {
    let topIdx = 0;
    for (let i = 1; i < counts.length; i++) {
      if (counts[i] > counts[topIdx]) topIdx = i;
    }
    rawPercents[topIdx] = Math.max(0, rawPercents[topIdx] + diff);
  }
  const entries = SCORCH_NEXT_LINEUP_CANDIDATES.map((c, idx) => ({
    ...c,
    count: counts[idx],
    percent: rawPercents[idx],
  }));
  return { totalVotes, entries };
}

export function castLineupVote(
  state: LineupVoteState,
  candidateId: string
): { accepted: boolean; reason?: string; state: LineupVoteState } {
  if (!state || !candidateId || !SCORCH_NEXT_LINEUP_CANDIDATES.some((c) => c.id === candidateId)) {
    return { accepted: false, reason: 'invalid_candidate', state };
  }
  if (state.votedArtistId) {
    return { accepted: false, reason: 'already_voted', state };
  }
  const nextVotes: Record<string, number> = { ...(state.votes || {}) };
  nextVotes[candidateId] = Math.max(0, Math.floor(Number(nextVotes[candidateId] ?? 0))) + 1;
  return {
    accepted: true,
    state: {
      votedArtistId: candidateId,
      votes: nextVotes,
    },
  };
}

// 13. Detail "NOTIFY ME BEFORE PRICE RISES" Validation
export function validatePriceAlertContact(contactRaw: string): {
  valid: boolean;
  type: 'email' | 'phone' | null;
  value: string;
  error: string;
} {
  const val = String(contactRaw || '').trim();
  if (!val) {
    return { valid: false, type: null, value: '', error: 'Enter your email or 10-digit mobile number.' };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
    return { valid: true, type: 'email', value: val, error: '' };
  }
  const digits = val.replace(/\D/g, '');
  if (digits.length === 10 || (digits.length === 12 && digits.startsWith('91'))) {
    return { valid: true, type: 'phone', value: digits.slice(-10), error: '' };
  }
  return {
    valid: false,
    type: null,
    value: val,
    error: 'Enter a valid email address or 10-digit Indian mobile number.',
  };
}

// 14. Detail "COMPARE TIERS" Table Matrix
export interface TierCompareCell {
  tierKey: 'general' | 'vip' | 'backstage' | 'group';
  text: string;
  status: 'tick' | 'cross' | 'neutral';
}

export interface TierCompareRow {
  feature: string;
  cells: TierCompareCell[];
}

export function buildTierComparisonRows(tiers: DetailTierSpec[]): TierCompareRow[] {
  const findPrice = (key: DetailTierSpec['key'], fallback: number) =>
    tiers.find((t) => t.key === key)?.priceINR ?? fallback;

  return [
    {
      feature: 'Price',
      cells: [
        { tierKey: 'general', text: formatINR(findPrice('general', 2499)), status: 'neutral' },
        { tierKey: 'vip', text: formatINR(findPrice('vip', 4599)), status: 'neutral' },
        { tierKey: 'backstage', text: formatINR(findPrice('backstage', 8199)), status: 'neutral' },
        { tierKey: 'group', text: formatINR(findPrice('group', 8499)), status: 'neutral' },
      ],
    },
    {
      feature: 'Entry Lane',
      cells: [
        { tierKey: 'general', text: 'Standard NFC Gate', status: 'cross' },
        { tierKey: 'vip', text: 'Fast-Track VIP Lane', status: 'tick' },
        { tierKey: 'backstage', text: 'Artist & AAA Tunnel', status: 'tick' },
        { tierKey: 'group', text: 'Dedicated Group Gate (4×)', status: 'tick' },
      ],
    },
    {
      feature: 'Drinks',
      cells: [
        { tierKey: 'general', text: 'Pay at Bar', status: 'cross' },
        { tierKey: 'vip', text: '2 Craft Bar Tokens', status: 'tick' },
        { tierKey: 'backstage', text: 'Unlimited Artist Bar', status: 'tick' },
        { tierKey: 'group', text: '4 Welcome Drinks', status: 'tick' },
      ],
    },
    {
      feature: 'View',
      cells: [
        { tierKey: 'general', text: 'Main Dancefloor', status: 'neutral' },
        { tierKey: 'vip', text: 'Elevated Laser Deck', status: 'tick' },
        { tierKey: 'backstage', text: 'Behind Booth + Pit', status: 'tick' },
        { tierKey: 'group', text: 'Reserved Lounge Bay', status: 'tick' },
      ],
    },
    {
      feature: 'Perks',
      cells: [
        { tierKey: 'general', text: 'NFC Entry Only', status: 'cross' },
        { tierKey: 'vip', text: 'VIP Lounge & Washrooms', status: 'tick' },
        { tierKey: 'backstage', text: 'Afterhours + Signed Poster', status: 'tick' },
        { tierKey: 'group', text: '4 Bundled Passes + Table', status: 'tick' },
      ],
    },
  ];
}

// 15. Footer Legal & Contact Tab Resolver
export type LegalTabKey = 'refund' | 'terms' | 'privacy' | 'contact';

export function resolveLegalTab(rawTab?: string | null): LegalTabKey {
  const normalized = (rawTab || '').trim().toLowerCase();
  if (normalized === 'terms' || normalized === 'privacy' || normalized === 'contact') {
    return normalized;
  }
  return 'refund';
}
