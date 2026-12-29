import { PiXBold } from 'react-icons/pi';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { focusHeading } from '@/ui/focusHeading';
import { TOUR_START, markTourSeen, useTourSeen } from './useTour';

/** One short card above the sightings on Home: an invitation for newcomers, or a welcome right after joining. */
export default function HomeInvites() {
  const { account, isLoaded } = useAccount();
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const isSeen = useTourSeen();

  if (!isLoaded) return null;
  if (account) {
    if (!state?.welcome || account.reportCount > 0) return null;
    return (
      <Card onDismiss={() => navigate('/', { replace: true })}>
        <p role="status"><span className="font-semibold">You’re in.</span> Tap Report when you see a jeep.</p>
      </Card>
    );
  }
  if (isSeen !== false || new URLSearchParams(search).has('tour')) return null;
  return (
    <Card onDismiss={markTourSeen}>
      <p>
        <span className="font-semibold">New here?</span>{' '}
        <Link to={TOUR_START} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">See how it works</Link>
      </p>
    </Card>
  );
}

function Card({ onDismiss, children }) {
  return (
    <div className="orbit-card flex items-center justify-between gap-2 !py-2 !pr-2">
      {children}
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => {
          focusHeading();
          onDismiss();
        }}
        className="orbit-btn orbit-btn-quiet w-11 shrink-0 !px-0"
      >
        <PiXBold aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );
}
