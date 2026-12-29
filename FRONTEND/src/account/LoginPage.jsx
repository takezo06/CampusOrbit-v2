import { Link, useLocation } from 'react-router-dom';
import BoardingPage from './BoardingPage';
import SignInForm from './SignInForm';
import SignedInRedirect from './SignedInRedirect';
import { useAccount } from './useAccount';

/** The quick way in for students who already have an account. SignupPage is for everyone else. */
export default function LoginPage() {
  const { account, isLoaded } = useAccount();
  const { search } = useLocation();

  if (isLoaded && account) return <SignedInRedirect account={account} />;

  return (
    <BoardingPage title="Sign in">
      <SignInForm />
      <p>
        New to CampusOrbit?{' '}
        <Link to={{ pathname: '/signup', search }} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">Sign up</Link>
      </p>
    </BoardingPage>
  );
}
