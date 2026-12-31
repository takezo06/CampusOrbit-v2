import { BADGES } from '@shared/rules';
import { saveAccount as save } from '@/account/savedAccount';
import { writeSaved } from '@/lib/db';

export const stops = [
  { id: 1, name: 'Gate 1', description: '', lat: null, lng: null, sightings: [], hasMore: false },
  { id: 2, name: 'Library', description: '', lat: null, lng: null, sightings: [], hasMore: false },
];

/** What GET /admin/fares answers, and GET /transit as fares. */
export const fares = { regular: 10, special: [{ stopIds: [1, 3], pesos: 15 }] };

export const sighting = (overrides = {}) => ({
  id: 's1', stopId: 1, lat: null, lng: null, note: '', seenAt: Date.now() - 60_000, confirmations: 0, ...overrides,
});

export const vehicle = (overrides = {}) => ({
  id: 1, plateNumber: 'VFK307', bodyNumber: '01', type: 'ikot', sightings: [sighting()], ...overrides,
});

/** A vehicle's driver. Vehicles saved on a phone before there were drivers lack the whole field. */
export const driver = (overrides = {}) => ({
  id: 3, nickname: 'Kuya Ben', photoUrl: null, average: 4.8, ratingCount: 23, ...overrides,
});

/** A sighting as a stop lists it, with its vehicle. */
export const stopSighting = (overrides = {}) => ({
  id: 's1', plateNumber: 'VFK307', bodyNumber: '01', note: '', seenAt: Date.now() - 60_000, confirmations: 0, ...overrides,
});

/** What GET /transit answers. */
export const transit = (vehicles = [vehicle()]) => ({ serverTime: Date.now(), stops, vehicles });

/** An account saved on a phone before points for confirming, ranks and badges. The website must work with it too. */
export const oldStudent = {
  user: { id: 'u1', name: 'Sam Reyes Cruz', email: 'sam@up.edu.ph', isAdmin: false },
  points: 30, level: 1, pointsToNextLevel: 70, reportCount: 1, recent: [],
};

/** What GET /me answers for a student. */
export const student = {
  ...oldStudent,
  serverTime: Date.now(),
  today: { points: 0, confirmPoints: 0, lastPaidConfirmAt: null },
  confirmed: [],
  badges: BADGES.map(({ id, need }) => ({ id, have: id === 'first' ? 1 : 0, need })),
};

export const admin = { ...student, user: { id: 'a1', name: 'Ada Admin', email: 'admin@up.edu.ph', isAdmin: true } };

/** A report waiting on the phone, as the outbox stores it. */
export const savedReport = (overrides = {}) => ({
  id: 'w', userId: 'u1', vehicleId: 1, stopId: 1, note: '', seenAt: Date.now(), state: 'pending', reason: '', ...overrides,
});

export const saveTransit = (vehicles = [vehicle()], minutesAgo = 0) =>
  writeSaved('transit', { stops, vehicles, fetchedAt: Date.now() - minutesAgo * 60_000, clockOffset: 0 });

export const saveAccount = (account = student) => save(account);
