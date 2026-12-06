import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseScorchHash,
  formatINR,
  calculatePassTotal,
  computeVelocityStretch,
  matchesScorchEvent,
  buildDetailTiers,
  computeScarcityPercent,
  getAccentPalette,
  validatePromoCode,
  calculateCheckoutTotals,
  validateAttendeeDetails,
  validatePaymentInput,
  createScorchOrder,
  isEventTonight,
  buildPassQRMatrix,
  computeDeckCardTransform,
  computeFoilShift,
  buildVenueMapLinks,
  isAppleMobileUA,
  computeHaversineKm,
  formatDistanceEta,
  formatGatesCountdown,
  buildPassIcsContent,
  buildPassShareText,
  slugifyArtistId,
  parseNightMinutes,
  detectScheduleClashes,
  calculateAddonsTotal,
  validateGiftDetails,
  buildGiftShareUrl,
  buildWhatsAppShareUrl,
  translateScorchKey,
  getPassFaceValueINR,
  validatePassTransferInput,
  validateResaleListing,
  computeAvatarInitials,
  getFriendsForEvent,
  formatSquadGoingLabel,
  calculateLoyaltyPointsEarned,
  getLoyaltyTierStatus,
  canRedeemReward,
  buildEventSosInfo,
  isEventPast,
  computeAverageRating,
  canUserReviewEvent,
  validateReviewInput,
  buildCabBookingLinks,
  calculateComboBundlePrice,
  calculateCitySeasonBundle,
  validateStudentVerification,
  getGroupDiscountStatus,
  resolveCheckoutDiscount,
  buildEventStageZones,
  type FilterableEvent,
  type TimetableSlot,
  type SquadMember,
  type EventReviewRecord,
} from './scorchLogic';

const SAMPLE_EVENTS: FilterableEvent[] = [
  {
    id: 'solaris-eclipse',
    name: 'SOLARIS ECLIPSE',
    artist: 'Klangkuenstler, Blot!',
    venue: 'Dome NSCI',
    city: 'Mumbai',
    date: 'Sat 12 Dec',
    dateBucket: 'This Week',
    genre: 'Techno',
    category: 'Club Night',
    price: 2499,
    ticketsLeft: 34,
    accent: 'magenta',
  },
  {
    id: 'nocturne-valley',
    name: 'NOCTURNE VALLEY',
    artist: 'Dixon, Ame (Live)',
    venue: 'Vagator Hilltop',
    city: 'Goa',
    date: 'Fri 18 Dec',
    dateBucket: 'Dec',
    genre: 'Electronic',
    category: 'EDM Festival',
    price: 6999,
    ticketsLeft: 19,
    accent: 'violet',
  },
  {
    id: 'subbass-protocol',
    name: 'SUBBASS PROTOCOL',
    artist: 'Hamdi, Sikka',
    venue: 'Whitefield Concrete Arena',
    city: 'Bengaluru',
    date: 'Sat 26 Dec',
    dateBucket: 'Dec',
    genre: 'Bass',
    category: 'Club Night',
    price: 1899,
    ticketsLeft: 47,
    accent: 'lime',
  },
];

test('parseScorchHash resolves valid routes and query params', () => {
  assert.deepEqual(parseScorchHash(''), { route: 'home', params: {} });
  assert.deepEqual(parseScorchHash('#home'), { route: 'home', params: {} });
  assert.deepEqual(parseScorchHash('#events'), { route: 'events', params: {} });
  assert.deepEqual(parseScorchHash('#detail?id=solaris-eclipse'), {
    route: 'detail',
    params: { id: 'solaris-eclipse' },
  });
  assert.deepEqual(parseScorchHash('#unknown-route'), { route: 'home', params: {} });
});

test('formatINR formats Indian Rupees cleanly without decimals', () => {
  assert.equal(formatINR(2499), '₹2,499');
  assert.equal(formatINR(120000), '₹1,20,000');
  assert.equal(formatINR(-50), '₹0');
});

test('calculatePassTotal computes subtotal, platform fee, GST, and total', () => {
  const res = calculatePassTotal(2000, 2);
  assert.equal(res.quantity, 2);
  assert.equal(res.subtotal, 4000);
  assert.equal(res.platformFee, 200);
  assert.equal(res.gst, 36);
  assert.equal(res.total, 4236);
});

test('computeVelocityStretch preserves area and caps maximum deformation', () => {
  const still = computeVelocityStretch(0, 0);
  assert.equal(still.scaleX, 1);
  assert.equal(still.scaleY, 1);

  const fast = computeVelocityStretch(200, 0);
  assert.equal(fast.scaleX, 1.65);
  assert.ok(fast.scaleY < 1);
  assert.equal(fast.angleDeg, 0);
});

test('matchesScorchEvent filters by city, genre, date, priceRange, and query', () => {
  const all = SAMPLE_EVENTS.filter((e) =>
    matchesScorchEvent(e, { city: 'All', genre: 'All', date: 'All', priceRange: 'All', query: '' })
  );
  assert.equal(all.length, 3);

  const under2k = SAMPLE_EVENTS.filter((e) =>
    matchesScorchEvent(e, { city: 'All', genre: 'All', date: 'All', priceRange: 'under-2000', query: '' })
  );
  assert.deepEqual(under2k.map((e) => e.id), ['subbass-protocol']);

  const searchArtist = SAMPLE_EVENTS.filter((e) =>
    matchesScorchEvent(e, { city: 'All', genre: 'All', date: 'All', priceRange: 'All', query: 'dixon' })
  );
  assert.deepEqual(searchArtist.map((e) => e.id), ['nocturne-valley']);

  const combo = SAMPLE_EVENTS.filter((e) =>
    matchesScorchEvent(e, { city: 'Mumbai', genre: 'Techno', date: 'This Week', priceRange: '2000-4000', query: '' })
  );
  assert.deepEqual(combo.map((e) => e.id), ['solaris-eclipse']);
});

test('buildDetailTiers produces 4 standard INR tiers with perks', () => {
  const tiers = buildDetailTiers(2499);
  assert.deepEqual(
    tiers.map((t) => t.name),
    ['General', 'VIP', 'Backstage', 'Group Pass']
  );
  assert.equal(tiers[0].priceINR, 2499);
  assert.ok(tiers[1].priceINR > tiers[0].priceINR);
  assert.ok(tiers[2].priceINR > tiers[1].priceINR);
  assert.ok(tiers[3].priceINR > tiers[2].priceINR);
  assert.equal(tiers[3].perks.length, 3);
});

test('computeScarcityPercent clamps sold percentage and formats label', () => {
  const s = computeScarcityPercent(34, 200);
  assert.equal(s.soldPercent, 83);
  assert.equal(s.label, '83% SOLD');

  const high = computeScarcityPercent(1, 200);
  assert.equal(high.soldPercent, 97);
});

test('getAccentPalette maps magenta, violet, and lime accents accurately', () => {
  assert.equal(getAccentPalette('magenta').primaryHex, '#FF2E7E');
  assert.equal(getAccentPalette('violet').primaryHex, '#6A3DFF');
  assert.equal(getAccentPalette('lime').primaryHex, '#C6FF00');
});

test('validatePromoCode recognizes SCORCH20 and rejects inactive codes', () => {
  const valid = validatePromoCode('  scorch20 ');
  assert.equal(valid.valid, true);
  assert.equal(valid.discountRate, 0.2);
  assert.equal(valid.code, 'SCORCH20');

  const bad = validatePromoCode('VIP50');
  assert.equal(bad.valid, false);
  assert.equal(bad.discountRate, 0);
});

test('calculateCheckoutTotals applies 20% discount before platform fee and GST', () => {
  const full = calculateCheckoutTotals(2500, 2, 0);
  assert.equal(full.subtotal, 5000);
  assert.equal(full.discountAmount, 0);
  assert.equal(full.platformFee, 250);
  assert.equal(full.gst, 45);
  assert.equal(full.total, 5295);

  const discounted = calculateCheckoutTotals(2500, 2, 0.2);
  assert.equal(discounted.subtotal, 5000);
  assert.equal(discounted.discountAmount, 1000);
  assert.equal(discounted.discountedSubtotal, 4000);
  assert.equal(discounted.platformFee, 200);
  assert.equal(discounted.gst, 36);
  assert.equal(discounted.total, 4236);
});

test('validateAttendeeDetails checks name, email, and 10-digit Indian phone', () => {
  const invalid = validateAttendeeDetails({ name: 'A', email: 'bad', phone: '123' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.phone);

  const valid = validateAttendeeDetails({ name: 'Aarav Mehta', email: 'aarav@example.com', phone: '+91 98765 43210' });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('validatePaymentInput validates UPI, card, and wallet methods', () => {
  assert.equal(validatePaymentInput({ method: 'upi', upiId: 'aarav@okhdfcbank' }).valid, true);
  assert.equal(validatePaymentInput({ method: 'upi', upiId: 'invalid-upi' }).valid, false);
  assert.equal(
    validatePaymentInput({ method: 'card', cardNumber: '4242 4242 4242 4242', cardExpiry: '12/28', cardCvv: '742' }).valid,
    true
  );
  assert.equal(validatePaymentInput({ method: 'wallet', walletProvider: 'PhonePe' }).valid, true);
});

test('createScorchOrder produces deterministic order and NFC pass codes', () => {
  const totals = calculateCheckoutTotals(4599, 2, 0.2);
  const order = createScorchOrder({
    eventId: 'solaris-eclipse',
    eventName: 'SOLARIS ECLIPSE',
    city: 'Mumbai',
    venue: 'Dome NSCI, Worli',
    venueName: 'Dome NSCI, SVP Stadium',
    fullAddress: 'SVP Stadium, Worli, Mumbai',
    latitude: 18.9942,
    longitude: 72.8154,
    landmark: 'Opposite Worli Sea Face',
    date: 'Sat 12 Dec',
    time: '10:00 PM – 4:00 AM',
    accent: 'magenta',
    tierKey: 'vip',
    tierName: 'VIP',
    quantity: 2,
    promoCode: 'SCORCH20',
    attendee: { name: 'Aarav Mehta', email: 'aarav@example.com', phone: '9876543210' },
    paymentMethod: 'upi',
    totals,
    seedSuffix: '9K4P',
  });
  assert.equal(order.orderId, 'SCR-SOL-9K4P');
  assert.equal(order.passCode, 'NFC-SOL-VIP-9K4P');
  assert.equal(order.latitude, 18.9942);
  assert.equal(order.longitude, 72.8154);
  assert.equal(order.totals.total, totals.total);
});

test('isEventTonight flags live tonight events cleanly', () => {
  assert.equal(isEventTonight({ eventId: 'solaris-eclipse' }), true);
  assert.equal(isEventTonight({ isTonight: true }), true);
  assert.equal(isEventTonight({ eventId: 'nocturne-valley', date: 'Fri 18 Dec' }), false);
});

test('buildPassQRMatrix builds deterministic 21x21 matrix with finder patterns', () => {
  const m1 = buildPassQRMatrix('NFC-SOL-VIP-1234');
  const m2 = buildPassQRMatrix('NFC-SOL-VIP-1234');
  assert.equal(m1.length, 21);
  assert.equal(m1[0].length, 21);
  assert.deepEqual(m1, m2);
  // Top-left finder core
  assert.equal(m1[0][0], 1);
  assert.equal(m1[3][3], 1);
  assert.equal(m1[1][1], 0);
});

test('computeDeckCardTransform and computeFoilShift map stack offsets and tilt ranges', () => {
  const top = computeDeckCardTransform(0, 60);
  assert.equal(top.translateX, 60);
  assert.equal(top.scale, 1);
  assert.equal(top.zIndex, 10);

  const behind = computeDeckCardTransform(2, 0);
  assert.equal(behind.translateY, 28);
  assert.ok(behind.scale < 1);
  assert.ok(behind.zIndex < top.zIndex);

  const foil = computeFoilShift(1, -1);
  assert.equal(foil.rotY, 13);
  assert.equal(foil.rotX, 11);
  assert.ok(foil.bgX > 50 && foil.bgY < 50);
});

test('buildVenueMapLinks builds Google Maps search, directions, and Apple Maps links', () => {
  const driving = buildVenueMapLinks(18.559, 73.9136, 'driving');
  assert.equal(driving.googleSearchUrl, 'https://www.google.com/maps/search/?api=1&query=18.559,73.9136');
  assert.equal(driving.googleDirectionsUrl, 'https://www.google.com/maps/dir/?api=1&destination=18.559,73.9136&travelmode=driving');
  assert.equal(driving.appleMapsUrl, 'https://maps.apple.com/?daddr=18.559,73.9136');

  const transit = buildVenueMapLinks(18.559, 73.9136, 'transit');
  assert.ok(transit.googleDirectionsUrl.endsWith('travelmode=transit'));
});

test('isAppleMobileUA detects iPhone/iPad/iPod user agents only', () => {
  assert.equal(isAppleMobileUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
  assert.equal(isAppleMobileUA('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), false);
});

test('computeHaversineKm and formatDistanceEta calculate accurate Haversine distance & approximate ETA', () => {
  // ~12.4 km north of Worli Dome NSCI (18.9942, 72.8154 -> ~19.1056, 72.8154)
  const km = computeHaversineKm(19.1056, 72.8154, 18.9942, 72.8154);
  assert.ok(km >= 12.2 && km <= 12.6);

  const etaDrive = formatDistanceEta(12.4, 'driving');
  assert.equal(etaDrive.label, '12.4 km away, about 28 min by car (approx.)');
  assert.equal(etaDrive.shortLabel, '12.4 km away');

  const etaWalk = formatDistanceEta(2.4, 'walking');
  assert.ok(etaWalk.label.includes('on foot (approx.)'));
});

test('formatGatesCountdown formats HH:MM:SS cleanly', () => {
  assert.equal(formatGatesCountdown(2 * 3600 + 14 * 60 + 33).label, 'Gates open in 02:14:33');
  assert.equal(formatGatesCountdown(0).label, 'Gates open in 00:00:00');
});

test('buildPassIcsContent and buildPassShareText embed venue Google Maps link', () => {
  const ics = buildPassIcsContent({
    passCode: 'NFC-SOL-VIP-9K4P',
    eventName: 'SOLARIS ECLIPSE',
    venueName: 'Dome NSCI, SVP Stadium',
    fullAddress: 'SVP Stadium, Worli, Mumbai',
    city: 'Mumbai',
    dateText: 'Sat 12 Dec',
    timeText: '10:00 PM – 4:00 AM',
    latitude: 18.9942,
    longitude: 72.8154,
    issuedAt: '2026-12-01T10:00:00.000Z',
  });
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('LOCATION:Dome NSCI\\, SVP Stadium'));
  assert.ok(ics.includes('https://www.google.com/maps/search/?api=1&query=18.9942,72.8154'));

  const share = buildPassShareText({
    eventName: 'SOLARIS ECLIPSE',
    passCode: 'NFC-SOL-VIP-9K4P',
    venueName: 'Dome NSCI, SVP Stadium',
    city: 'Mumbai',
    latitude: 18.9942,
    longitude: 72.8154,
  });
  assert.ok(share.includes('SOLARIS ECLIPSE'));
  assert.ok(share.includes('https://www.google.com/maps/search/?api=1&query=18.9942,72.8154'));
});

test('parseScorchHash handles artist and refund routes with params', () => {
  assert.deepEqual(parseScorchHash('#artist?id=klangkuenstler'), {
    route: 'artist',
    params: { id: 'klangkuenstler' },
  });
  assert.deepEqual(parseScorchHash('#refund'), {
    route: 'refund',
    params: {},
  });
});

test('slugifyArtistId and detectScheduleClashes identify overlapping cross-stage late-night sets', () => {
  assert.equal(slugifyArtistId('Ame (Live)'), 'ame');
  assert.equal(slugifyArtistId('Tech Panda x Kenzani'), 'tech-panda-kenzani');
  assert.equal(parseNightMinutes('23:00') < parseNightMinutes('01:30'), true);

  const slots: TimetableSlot[] = [
    {
      slotId: 's1',
      eventId: 'solaris-eclipse',
      eventName: 'SOLARIS ECLIPSE',
      date: 'Sat 12 Dec',
      stage: 'MAIN VAULT',
      artistId: 'blot',
      artistName: 'Blot!',
      startTime: '22:30',
      endTime: '00:00',
    },
    {
      slotId: 's2',
      eventId: 'solaris-eclipse',
      eventName: 'SOLARIS ECLIPSE',
      date: 'Sat 12 Dec',
      stage: 'LASER BUNKER',
      artistId: 'sequel',
      artistName: 'Sequel',
      startTime: '23:15',
      endTime: '01:00',
    },
    {
      slotId: 's3',
      eventId: 'solaris-eclipse',
      eventName: 'SOLARIS ECLIPSE',
      date: 'Sat 12 Dec',
      stage: 'MAIN VAULT',
      artistId: 'klangkuenstler',
      artistName: 'Klangkuenstler',
      startTime: '01:00',
      endTime: '03:30',
    },
  ];

  const report = detectScheduleClashes(slots);
  assert.equal(report.hasClash, true);
  assert.equal(report.clashCount, 1);
  assert.deepEqual(report.clashSlotIds.sort(), ['s1', 's2']);
});

test('calculateAddonsTotal and calculateCheckoutTotals include add-ons in fee and grand total', () => {
  const addons = calculateAddonsTotal({ parking: 1, 'drinks-2': 2, cloakroom: 0 });
  assert.equal(addons.addonsSubtotal, 299 + 799 * 2);
  assert.equal(addons.items.length, 2);

  const totals = calculateCheckoutTotals(2000, 1, 0, 0.05, 0.18, addons.addonsSubtotal);
  const preFee = 2000 + addons.addonsSubtotal; // 3897
  const expectedFee = Math.round(preFee * 0.05); // 195
  const expectedGst = Math.round(expectedFee * 0.18); // 35
  assert.equal(totals.addonsSubtotal, addons.addonsSubtotal);
  assert.equal(totals.platformFee, expectedFee);
  assert.equal(totals.gst, expectedGst);
  assert.equal(totals.total, preFee + expectedFee + expectedGst);
});

test('validateGiftDetails and buildGiftShareUrl validate recipient info cleanly', () => {
  assert.equal(validateGiftDetails({ isGift: false, recipientName: '', recipientPhone: '', giftMessage: '' }).valid, true);

  const badGift = validateGiftDetails({ isGift: true, recipientName: 'R', recipientPhone: '123', giftMessage: '' });
  assert.equal(badGift.valid, false);
  assert.ok(badGift.errors.recipientName);
  assert.ok(badGift.errors.recipientPhone);

  const goodGift = validateGiftDetails({ isGift: true, recipientName: 'Riya Kapoor', recipientPhone: '9820112233', giftMessage: 'See you on the floor!' });
  assert.equal(goodGift.valid, true);

  const giftUrl = buildGiftShareUrl({ origin: 'https://scorch.live', orderId: 'SCR-SOL-9K4P', eventId: 'solaris-eclipse', recipientName: 'Riya Kapoor' });
  assert.ok(giftUrl.includes('#passes?gift=SCR-SOL-9K4P'));
  assert.ok(giftUrl.includes('Riya+Kapoor') || giftUrl.includes('Riya%20Kapoor'));
});

test('buildWhatsAppShareUrl encodes event name, date, venue, and ticket link', () => {
  const wa = buildWhatsAppShareUrl({
    eventName: 'SOLARIS ECLIPSE',
    date: 'Sat 12 Dec',
    venue: 'Dome NSCI, Worli',
    passCode: 'NFC-SOL-VIP-9K4P',
    ticketUrl: 'https://scorch.live/#passes?pass=NFC-SOL-VIP-9K4P',
  });
  assert.ok(wa.startsWith('https://wa.me/?text='));
  const decoded = decodeURIComponent(wa.split('text=')[1]);
  assert.ok(decoded.includes('SOLARIS ECLIPSE'));
  assert.ok(decoded.includes('Sat 12 Dec'));
  assert.ok(decoded.includes('Dome NSCI, Worli'));
  assert.ok(decoded.includes('https://scorch.live/#passes?pass=NFC-SOL-VIP-9K4P'));
});

test('translateScorchKey resolves English and Hindi labels', () => {
  assert.equal(translateScorchKey('en', 'detail.buyNow'), 'BUY NOW');
  assert.equal(translateScorchKey('hi', 'detail.buyNow'), 'अभी खरीदें');
  assert.equal(translateScorchKey('hi', 'passes.whatsapp'), 'व्हाट्सऐप से भेजें');
});

test('transfer & face-value resale helpers enforce phone validation and face-value price cap', () => {
  assert.equal(getPassFaceValueINR({ totals: { subtotal: 4599, discountedSubtotal: 3679, total: 3896 } }), 3679);

  const badTransfer = validatePassTransferInput({ recipientName: 'R', recipientPhone: '987' });
  assert.equal(badTransfer.valid, false);
  assert.ok(badTransfer.errors.recipientName);
  assert.ok(badTransfer.errors.recipientPhone);

  const goodTransfer = validatePassTransferInput({ recipientName: 'Ananya Rao', recipientPhone: '+91 98111 22233' });
  assert.equal(goodTransfer.valid, true);

  const overCap = validateResaleListing(2800, 2499);
  assert.equal(overCap.valid, false);
  assert.ok(overCap.error.includes('₹2,499'));

  const atFace = validateResaleListing(2499, 2499);
  assert.equal(atFace.valid, true);
  assert.equal(atFace.cappedPrice, 2499);
});

test('squad helpers derive initials, filter friends per event, and format labels', () => {
  assert.equal(computeAvatarInitials('Kabir Singh'), 'KS');
  assert.equal(computeAvatarInitials('Meera'), 'ME');

  const squad: SquadMember[] = [
    { id: 'f1', name: 'Aarav Mehta', initials: 'AM', accent: 'magenta', eventIds: ['solaris-eclipse', 'subbass-protocol'] },
    { id: 'f2', name: 'Tara Nair', initials: 'TN', accent: 'violet', eventIds: ['solaris-eclipse'] },
    { id: 'f3', name: 'Kabir Bedi', initials: 'KB', accent: 'lime', eventIds: ['nocturne-valley'] },
  ];

  const solarisSquad = getFriendsForEvent(squad, 'solaris-eclipse');
  assert.equal(solarisSquad.length, 2);
  assert.equal(formatSquadGoingLabel(3, 'en'), '3 friends are going');
  assert.equal(formatSquadGoingLabel(1, 'en'), '1 friend is going');
});

test('loyalty helpers compute 1 pt per Rs.10, tier progress, and checkout reward deduction', () => {
  assert.equal(calculateLoyaltyPointsEarned(2647), 264);
  assert.equal(calculateLoyaltyPointsEarned(9), 0);

  const silver = getLoyaltyTierStatus(450);
  assert.equal(silver.tier, 'Silver');
  assert.equal(silver.nextTier, 'Gold');
  assert.equal(silver.progressPercent, 45);
  assert.equal(silver.pointsToNext, 550);

  const gold = getLoyaltyTierStatus(1500);
  assert.equal(gold.tier, 'Gold');
  assert.equal(gold.nextTier, 'Platinum');
  assert.equal(gold.progressPercent, 25);

  const plat = getLoyaltyTierStatus(3400);
  assert.equal(plat.tier, 'Platinum');
  assert.equal(plat.nextTier, null);
  assert.equal(plat.progressPercent, 100);

  assert.equal(canRedeemReward(450, 200), true);
  assert.equal(canRedeemReward(450, 500), false);

  const withReward = calculateCheckoutTotals(2000, 1, 0, 0.05, 0.18, 0, 100);
  assert.equal(withReward.rewardDiscount, 100);
  assert.equal(withReward.platformFee, Math.round(1900 * 0.05));
});

test('buildEventSosInfo provides calm emergency phone, medical bay, gate, and map link', () => {
  const sos = buildEventSosInfo({
    city: 'Mumbai',
    venueName: 'Dome NSCI, SVP Stadium',
    tierKey: 'vip',
    latitude: 18.9942,
    longitude: 72.8154,
  });
  assert.ok(sos.helpdeskTelHref.startsWith('tel:+91'));
  assert.ok(sos.medicalPoint.includes('Dome NSCI'));
  assert.ok(sos.entryGateDetails.includes('Gate V'));
  assert.ok(sos.helpMapUrl.includes('google.com/maps'));
});

test('review helpers gate submission by past event & non-transferred ticket ownership', () => {
  const pastEv = { id: 'waves-zero-hour', isPast: true, dateBucket: 'Past' };
  const upcomingEv = { id: 'solaris-eclipse', isPast: false, dateBucket: 'This Week' };
  assert.equal(isEventPast(pastEv), true);
  assert.equal(isEventPast(upcomingEv), false);

  assert.equal(canUserReviewEvent(pastEv, []), false);
  assert.equal(canUserReviewEvent(pastEv, [{ eventId: 'waves-zero-hour', status: 'transferred' }]), false);
  assert.equal(canUserReviewEvent(pastEv, [{ eventId: 'waves-zero-hour', status: 'active' }]), true);
  assert.equal(canUserReviewEvent(upcomingEv, [{ eventId: 'solaris-eclipse', status: 'active' }]), false);

  const reviews: EventReviewRecord[] = [
    { id: 'r1', eventId: 'waves-zero-hour', authorName: 'Aarav', rating: 5, comment: 'Unreal lasers.', createdAt: '2026-11-22' },
    { id: 'r2', eventId: 'waves-zero-hour', authorName: 'Meera', rating: 4, comment: 'Clean sound all night.', createdAt: '2026-11-22' },
  ];
  const avg = computeAverageRating(reviews);
  assert.equal(avg.average, 4.5);
  assert.equal(avg.count, 2);
  assert.equal(avg.label, '★ 4.5 (2)');

  assert.equal(validateReviewInput({ rating: 0, comment: 'Great' }).valid, false);
  assert.equal(validateReviewInput({ rating: 5, comment: 'Massive sub-bass rig.' }).valid, true);
});

test('buildCabBookingLinks generates exact Uber and Ola deep links with encoded venue nickname', () => {
  const links = buildCabBookingLinks(18.9942, 72.8154, 'Dome NSCI, SVP Stadium');
  assert.equal(
    links.uberUrl,
    'https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=18.9942&dropoff[longitude]=72.8154&dropoff[nickname]=Dome%20NSCI%2C%20SVP%20Stadium'
  );
  assert.equal(links.olaUrl, 'https://olawebcdn.com/assets/ola-universal-link.html?lat=18.9942&lng=72.8154');
});

test('combo pass & city season pass bundle pricing apply 10% (2 events), 15% (3 events), and 25% (season)', () => {
  const two = calculateComboBundlePrice(SAMPLE_EVENTS.slice(0, 2)); // 2499 + 6999 = 9498
  assert.equal(two.count, 2);
  assert.equal(two.discountPercent, 10);
  assert.equal(two.savingsINR, 950);
  assert.equal(two.finalTotal, 8548);
  assert.equal(two.saveLabel, 'YOU SAVE Rs.950');

  const three = calculateComboBundlePrice(SAMPLE_EVENTS); // 2499 + 6999 + 1899 = 11397
  assert.equal(three.count, 3);
  assert.equal(three.discountPercent, 15);
  assert.equal(three.savingsINR, 1710);
  assert.equal(three.finalTotal, 9687);

  const cityEvents = [
    ...SAMPLE_EVENTS,
    { id: 'obsidian', name: 'OBSIDIAN', city: 'Mumbai', price: 3899 },
  ];
  const mumbaiSeason = calculateCitySeasonBundle(cityEvents, 'Mumbai'); // 2499 + 3899 = 6398
  assert.equal(mumbaiSeason.count, 2);
  assert.equal(mumbaiSeason.discountPercent, 25);
  assert.equal(mumbaiSeason.savingsINR, 1600);
  assert.equal(mumbaiSeason.finalTotal, 4798);
});

test('student verification, group 10+ discount, and non-stacking promo rules behave deterministically', () => {
  assert.equal(validateStudentVerification({ collegeName: 'IT', studentId: 'ABC' }).valid, false);
  const stuOk = validateStudentVerification({ collegeName: 'COEP Pune', studentId: '24b1042' });
  assert.equal(stuOk.valid, true);
  assert.equal(stuOk.studentId, '24B1042');

  const g4 = getGroupDiscountStatus(4);
  assert.equal(g4.unlocked, false);
  assert.equal(g4.remainingForGroup, 6);
  assert.equal(g4.label, 'Add 6 more tickets to unlock group rate');

  const g10 = getGroupDiscountStatus(10);
  assert.equal(g10.unlocked, true);
  assert.equal(g10.discountRate, 0.1);

  const qty12Totals = calculateCheckoutTotals(1000, 12, 0.1);
  assert.equal(qty12Totals.quantity, 12);
  assert.equal(qty12Totals.discountAmount, 1200);

  // Non-stackable discount resolution
  const promoOverStudent = resolveCheckoutDiscount({
    promoCode: 'SCORCH20',
    promoRate: 0.2,
    studentVerified: true,
    quantity: 12,
  });
  assert.equal(promoOverStudent.source, 'promo');
  assert.equal(promoOverStudent.discountRate, 0.2);
  assert.ok(promoOverStudent.nonStackNote.includes('cannot be stacked'));

  const studentOnly = resolveCheckoutDiscount({
    promoCode: null,
    promoRate: 0,
    studentVerified: true,
    quantity: 12,
  });
  assert.equal(studentOnly.source, 'student');
  assert.equal(studentOnly.discountRate, 0.15);

  const groupOnly = resolveCheckoutDiscount({
    promoCode: null,
    promoRate: 0,
    studentVerified: false,
    quantity: 10,
  });
  assert.equal(groupOnly.source, 'group');
  assert.equal(groupOnly.discountRate, 0.1);
});

test('buildEventStageZones returns Stage label, 4 shaped zones matching tiers, prices, left counts, and soldOut state', () => {
  const tiers = buildDetailTiers(2499);
  const map = buildEventStageZones({ id: 'solaris-eclipse', ticketsLeft: 34 }, tiers);
  assert.equal(map.stageLabel, 'STAGE');
  assert.deepEqual(
    map.zones.map((z) => z.name),
    ['VIP', 'Front Row', 'Mid Zone', 'Balcony']
  );
  const vip = map.zones.find((z) => z.id === 'vip')!;
  assert.equal(vip.tierKey, 'vip');
  assert.equal(vip.priceINR, tiers.find((t) => t.key === 'vip')!.priceINR);
  assert.equal(vip.soldOut, false);
  assert.ok(vip.left > 0);

  const balcony = map.zones.find((z) => z.id === 'balcony')!;
  assert.equal(balcony.soldOut, true);
  assert.equal(balcony.left, 0);
});

import {
  SPIN_WHEEL_REWARDS,
  pickSpinWheelOutcome,
  createSpinCoupon,
  evaluatePassportBadges,
  diffNewlyUnlockedBadges,
} from './scorchLogic';

test('Spin & Win wheel has all 5 required rewards, deterministic angle, and coupon persistence payload', () => {
  assert.deepEqual(
    SPIN_WHEEL_REWARDS.map((r) => r.label),
    ['5% off', '10% off', 'Free drink coupon', '50 bonus points', 'Try again']
  );

  const win10 = pickSpinWheelOutcome(0.25, 0.5);
  assert.equal(win10.reward.id, 'off10');
  assert.equal(win10.targetRotationDeg, 2448);

  const coupon = createSpinCoupon(win10.reward, 'SCR-SOL-1234', 'AB12');
  assert.ok(coupon);
  assert.equal(coupon!.code, 'SPIN10-AB12');
  assert.equal(coupon!.discountRate, 0.1);
  assert.equal(coupon!.used, false);

  const drinkOutcome = pickSpinWheelOutcome(0.5, 0.5);
  const drinkCoupon = createSpinCoupon(drinkOutcome.reward, 'SCR-SOL-1234', 'CD34');
  assert.equal(drinkCoupon?.type, 'free_drink');

  const retryOutcome = pickSpinWheelOutcome(0.95, 0.5);
  assert.equal(createSpinCoupon(retryOutcome.reward, 'SCR-SOL-1234'), null);
});

test('evaluatePassportBadges unlocks First Night, 3 Events Club, Early Bird, Squad Leader, and Night Owl accurately', () => {
  const emptyBadges = evaluatePassportBadges([], 3);
  assert.equal(emptyBadges.every((b) => !b.unlocked), true);

  const singleTonight = evaluatePassportBadges([
    { eventId: 'solaris-eclipse', date: 'Sat 12 Dec', time: '10:00 PM – 4:00 AM', quantity: 1, tierKey: 'general' },
  ], 3);
  const unlocked1 = singleTonight.filter((b) => b.unlocked).map((b) => b.id);
  assert.deepEqual(unlocked1.sort(), ['first-night', 'night-owl']);

  const newly = diffNewlyUnlockedBadges([], singleTonight);
  assert.equal(newly.length, 2);

  const fullHistory = evaluatePassportBadges([
    { eventId: 'solaris-eclipse', date: 'Sat 12 Dec', time: '10:00 PM – 4:00 AM', quantity: 4, tierKey: 'group' },
    {
      eventId: 'combo-1',
      bundleType: 'combo',
      bundleEvents: [
        { id: 'nocturne-valley', name: 'NOCTURNE VALLEY' },
        { id: 'velvet-static', name: 'VELVET STATIC' },
      ],
      date: 'Fri 18 Dec',
      quantity: 1,
      promoCode: 'SCORCH20',
    },
  ], 3);
  assert.equal(fullHistory.every((b) => b.unlocked), true);
  assert.deepEqual(diffNewlyUnlockedBadges(unlocked1, fullHistory).map((b) => b.id).sort(), ['3-events-club', 'early-bird', 'squad-leader']);
});

import {
  SCORCH_NEXT_LINEUP_CANDIDATES,
  createInitialLineupVoteState,
  computeVotePercentages,
  castLineupVote,
  validatePriceAlertContact,
  buildTierComparisonRows,
  resolveLegalTab,
} from './scorchLogic';

test('VOTE NEXT LINEUP poll allows 1 vote per user, increments count, and normalizes percentages to 100%', () => {
  assert.equal(SCORCH_NEXT_LINEUP_CANDIDATES.length, 4);
  const init = createInitialLineupVoteState();
  const initialStats = computeVotePercentages(init.votes);
  assert.equal(initialStats.entries.reduce((s, e) => s + e.percent, 0), 100);

  const firstVote = castLineupVote(init, 'anyma');
  assert.equal(firstVote.accepted, true);
  assert.equal(firstVote.state.votedArtistId, 'anyma');
  assert.equal(firstVote.state.votes.anyma, init.votes.anyma + 1);

  const secondVote = castLineupVote(firstVote.state, 'four-tet');
  assert.equal(secondVote.accepted, false);
  assert.equal(secondVote.reason, 'already_voted');
  assert.equal(secondVote.state.votedArtistId, 'anyma');
});

test('validatePriceAlertContact accepts valid email or 10-digit Indian phone and rejects bad values', () => {
  const okEmail = validatePriceAlertContact('riya@scorch.in');
  assert.equal(okEmail.valid, true);
  assert.equal(okEmail.type, 'email');

  const okPhone = validatePriceAlertContact('+91 98765-43210');
  assert.equal(okPhone.valid, true);
  assert.equal(okPhone.type, 'phone');
  assert.equal(okPhone.value, '9876543210');

  const badEmpty = validatePriceAlertContact('   ');
  assert.equal(badEmpty.valid, false);

  const badShort = validatePriceAlertContact('12345');
  assert.equal(badShort.valid, false);
});

test('buildTierComparisonRows builds Price, Entry Lane, Drinks, View, and Perks across all 4 tiers with tick/cross marks', () => {
  const tiers = buildDetailTiers(2499);
  const rows = buildTierComparisonRows(tiers);
  assert.deepEqual(
    rows.map((r) => r.feature),
    ['Price', 'Entry Lane', 'Drinks', 'View', 'Perks']
  );
  assert.equal(rows[0].cells.length, 4);
  assert.equal(rows[2].cells.find((c) => c.tierKey === 'general')?.status, 'cross');
  assert.equal(rows[2].cells.find((c) => c.tierKey === 'vip')?.status, 'tick');
  assert.equal(rows[4].cells.find((c) => c.tierKey === 'backstage')?.status, 'tick');
  assert.equal(rows[4].cells.find((c) => c.tierKey === 'group')?.status, 'tick');
});

test('resolveLegalTab maps terms, privacy, contact, and defaults safely to refund', () => {
  assert.equal(resolveLegalTab('terms'), 'terms');
  assert.equal(resolveLegalTab(' PRIVACY '), 'privacy');
  assert.equal(resolveLegalTab('contact'), 'contact');
  assert.equal(resolveLegalTab('unknown'), 'refund');
  assert.equal(resolveLegalTab(undefined), 'refund');
});
