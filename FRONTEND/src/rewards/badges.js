import { PiChecksBold, PiEyeFill, PiMapPinFill, PiPathBold, PiPersonSimpleWalkBold, PiSunHorizonFill } from 'react-icons/pi';

/** What the website calls each badge in SHARED/rules.ts. */
const LOOKS = {
  first: { name: 'First sighting', how: 'Report your first jeep', Icon: PiMapPinFill },
  regular: { name: 'Campus regular', how: 'Report 25 jeeps', Icon: PiPersonSimpleWalkBold },
  loop: { name: 'Full loop', how: 'Report from 8 different stops', Icon: PiPathBold },
  early: { name: 'Early ride', how: 'Report a jeep between 4 and 7 AM', Icon: PiSunHorizonFill },
  backed: { name: 'Backed up', how: 'Have 5 sightings confirmed by 2 students each', Icon: PiChecksBold },
  eyes: { name: 'Good eye', how: 'Earn points for confirming 25 times', Icon: PiEyeFill },
};

const isEarned = ({ have, need }) => have >= need;

/** An account's badges with their names, leaving out any that a newer API has added. */
export const describeBadges = (badges) =>
  badges.filter(({ id }) => LOOKS[id]).map((badge) => ({ ...badge, ...LOOKS[badge.id], isEarned: isEarned(badge) }));

/** The ids of the badges a student has, or undefined for an account saved before badges. */
export const earnedBadges = (badges) => badges?.filter(isEarned).map(({ id }) => id);
