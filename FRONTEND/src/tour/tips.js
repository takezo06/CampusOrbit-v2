import {
  BACKED_UP_AT, BACKED_UP_POINTS, DAILY_POINTS_CAP, EMAIL_DOMAIN, OLD_AFTER_MS, POINTS_PER_CONFIRM, POINTS_PER_LEVEL,
  POINTS_PER_REPORT,
} from '@shared/rules';

const lastSeen = {
  id: 'last-seen',
  target: 'sighting',
  title: 'Where the jeep was last seen',
  text: 'Each card is one jeep. The stop on it is where a student last saw that jeep.',
};
const age = {
  id: 'age',
  target: 'age',
  title: 'How long ago that was',
  text: `Green means it was seen in the last ${OLD_AFTER_MS / 60_000} minutes. After that it says "Old sighting", because the jeep has probably moved on.`,
};
const stops = {
  id: 'stops',
  target: 'stops',
  title: 'Check your stop',
  text: 'Open the stop you are waiting at to see which jeeps were seen there, and when.',
};
const report = {
  id: 'report',
  target: 'report',
  title: 'Seen a jeep? Tell the others',
  text: 'Choose the jeep and the stop, then send. That is all a report needs.',
};
const practice = {
  ...report,
  id: 'practice',
  text: 'Choose the jeep and the stop, then send. Try it now: this is practice, so nothing is really sent.',
};

/** The tour for newcomers, in order. Guests get the report form in practice mode, students the real one. */
export const tourSteps = (isGuest) => [
  { path: '/', tip: lastSeen },
  { path: '/', tip: age },
  { path: '/stops', tip: stops },
  { path: isGuest ? '/report?practice=1' : '/report', tip: isGuest ? practice : report },
];

const account = {
  id: 'account',
  title: 'One button for both',
  text: `Use your @${EMAIL_DOMAIN} Google account. The same button creates your account the first time and signs you in after that.`,
};
const general = {
  id: 'general',
  title: 'What CampusOrbit does',
  text: 'It shows where the jeep was last seen. Look on Home or Stops while you wait, and tap Report when you see a jeep.',
};

const driver = {
  id: 'driver',
  title: 'Who drives this jeep',
  text: 'Students rate the drivers they have ridden with. You can rate each driver once, and change it later. Your name is never shown.',
};

/** What the help button explains on a page: always at least one tip. */
export function helpTips(pathname, { isGuest, isPractice }) {
  if (pathname.startsWith('/drivers/')) return [driver];
  switch (pathname) {
    case '/':
      return [lastSeen, age];
    case '/stops':
      return [stops];
    case '/report':
      if (!isGuest) return [report];
      if (isPractice) return [practice];
      return [{
        id: 'guest-report',
        title: 'Reporting needs an account',
        text: 'Anyone can look at sightings. You need an account to report one, but you can practise without it.',
      }];
    case '/dashboard':
      return [{
        id: 'points',
        target: 'points',
        title: 'Your points',
        text: `A report earns ${POINTS_PER_REPORT} points and confirming a sighting earns ${POINTS_PER_CONFIRM}. You get ${BACKED_UP_POINTS} more when ${BACKED_UP_AT} students confirm yours. You can earn up to ${DAILY_POINTS_CAP} a day, and every ${POINTS_PER_LEVEL} is a new level.`,
      }];
    case '/signup':
    case '/login':
      return [account];
    default:
      return [general];
  }
}
