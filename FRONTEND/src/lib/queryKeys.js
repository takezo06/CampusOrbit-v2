/** Every download's key, so that what is refreshed or forgotten together is decided in one place. */
const PRIVATE = 'private';

export const queryKeys = {
  config: ['config'],
  transit: ['transit'],
  /** Under transit, so whatever refreshes the sightings refreshes these too. */
  stopHistory: (stopId) => ['transit', 'stop', stopId],
  /** Holds the student's own rating, so each student has their own copy and signing out forgets it. */
  driver: (driverId, userId = null) => [PRIVATE, 'driver', driverId, userId],
  /** Under transit, so whatever refreshes the averages on Home refreshes these too. */
  driverReviews: (driverId) => ['transit', 'driver', driverId, 'reviews'],
  account: ['account'],
  /** Everything only a signed-in user may see. Forgotten on sign-out. */
  private: [PRIVATE],
  leaderboard: [PRIVATE, 'leaderboard'],
  admin: (...rest) => [PRIVATE, 'admin', ...rest],
};
