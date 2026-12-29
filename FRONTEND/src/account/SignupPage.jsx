import { EMAIL_DOMAIN } from '@shared/rules';
import { Link, useLocation } from 'react-router-dom';
import { TOUR_START, useTourSeen } from '@/tour/useTour';
import Jeep from '@/ui/Jeep';
import Page from '@/ui/Page';
import Section from '@/ui/Section';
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
    <Page
      title="Sign up"
      intro="CampusOrbit shows where the campus jeep was last seen, because students who spot it tell everyone else."
      narrow
    >
      {/* Waits for the phone's answer, so the parts do not swap places while someone reaches for them. */}
      {isTourSeen === false && <><TryIt /><CreateAccount /></>}
      {isTourSeen === true && (
        <>
          <CreateAccount />
          <Link to={TOUR_START} className="orbit-btn orbit-btn-secondary md:self-start">See how it works again</Link>
        </>
      )}
      <p>
        Already have an account?{' '}
        <Link to={{ pathname: '/login', search }} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">Sign in</Link>
      </p>
    </Page>
  );
}

function TryIt() {
  return (
    <div className="orbit-card orbit-maroon flex flex-col gap-4">
      <div aria-hidden="true" className="orbit-road"><Jeep className="-mb-px ml-2 w-28" /></div>
      <div className="flex flex-col gap-1">
        <h2 className="orbit-h2">Try it before you join</h2>
        <p>Four quick tips on the real app, then a practice report. It takes under a minute.</p>
      </div>
      <Link to={TOUR_START} className="orbit-btn bg-white text-maroon hover:bg-white/90 md:self-start">Show me how it works</Link>
    </div>
  );
}

function CreateAccount() {
  return (
    <Section title="Create your account">
      <div className="orbit-card flex flex-col gap-4">
        <p>
          You need an <span className="font-semibold">@{EMAIL_DOMAIN}</span> Google account. With it you can report jeeps,
          confirm what others saw and earn points.
        </p>
        <SignInForm isNew />
      </div>
    </Section>
  );
}
