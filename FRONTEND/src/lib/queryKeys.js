/** Every download's key, so that what is refreshed or forgotten together is decided in one place. */
const PRIVATE = 'private';

export const queryKeys = {
  config: ['config'],
  transit: ['transit'],
  /** Under transit, so whatever refreshes the sightings refreshes these too. */
  stopHistory: (stopId) => ['transit', 'stop', stopId],
  /** Under transit too, because Home shows the same name and average. */
  driver: (driverId) => ['transit', 'driver', driverId],
  driverReviews: (driverId) => ['transit', 'driver', driverId, 'reviews'],
  account: ['account'],
  /** Everything only a signed-in user may see. Forgotten on sign-out. */
  private: [PRIVATE],
  leaderboard: [PRIVATE, 'leaderboard'],
  admin: (...rest) => [PRIVATE, 'admin', ...rest],
};
