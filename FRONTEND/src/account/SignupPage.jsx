import { Link, useLocation } from 'react-router-dom';
import { TOUR_START, useTourSeen } from '@/tour/useTour';
import BoardingPage from './BoardingPage';
import SignInForm from './SignInForm';
import SignedInRedirect from './SignedInRedirect';
import { useAccount } from './useAccount';

/** For students who have never used the app: try it first, then create an account. */
export default function SignupPage() {
  const { account, isLoaded } = useAccount();
  const { search } = useLocation();
  const isTourSeen = useTourSeen();

  if (isLoaded && account) return <SignedInRedirect account={account} />;

  return (
    <BoardingPage
      title="Sign up"
      intro="CampusOrbit shows where the campus jeep was last seen, because students who spot it tell everyone else."
    >
      {/* Waits for the phone's answer, so the parts do not swap places while someone reaches for them. */}
      {isTourSeen === false && <><TryIt /><SignInForm isNew /></>}
      {isTourSeen === true && (
        <>
          <SignInForm isNew />
          <Link to={TOUR_START} className="orbit-btn orbit-btn-secondary md:self-start">See how it works again</Link>
        </>
      )}
      <p>
        Already have an account?{' '}
        <Link to={{ pathname: '/login', search }} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">Sign in</Link>
      </p>
    </BoardingPage>
  );
}

function TryIt() {
  return (
    <div className="orbit-card flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="orbit-h2">Try it before you join</h2>
        <p>Four quick tips on the real app, then a practice report. It takes under a minute.</p>
      </div>
      <Link to={TOUR_START} className="orbit-btn orbit-btn-primary md:self-start">Show me how it works</Link>
    </div>
  );
}
