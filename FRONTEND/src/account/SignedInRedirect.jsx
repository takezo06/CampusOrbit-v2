import { Navigate, useSearchParams } from 'react-router-dom';

// Always the same object. <Navigate> goes again whenever its state changes, and this page stays for a moment.
const WELCOME = { welcome: true };

/** Where to go after signing in: back to Report or the driver they wanted to rate, to Home for someone who has not reported yet, or to the account. */
export default function SignedInRedirect({ account }) {
  const [params] = useSearchParams();
  const from = params.get('from') ?? '';
  if (from === 'report') return <Navigate to="/report" replace />;
  const driver = /^driver-(\d+)$/.exec(from); // Only a number, so a link cannot send anyone elsewhere
  if (driver) return <Navigate to={`/drivers/${driver[1]}`} replace />;
  if (account.reportCount === 0) return <Navigate to="/" state={WELCOME} replace />;
  return <Navigate to="/dashboard" replace />;
}
