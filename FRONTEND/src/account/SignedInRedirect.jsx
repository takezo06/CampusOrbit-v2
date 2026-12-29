import { Navigate, useSearchParams } from 'react-router-dom';

// Always the same object. <Navigate> goes again whenever its state changes, and this page stays for a moment.
const WELCOME = { welcome: true };

/** Where to go after signing in: back to Report, to Home for someone who has not reported yet, or to the account. */
export default function SignedInRedirect({ account }) {
  const [params] = useSearchParams();
  if (params.get('from') === 'report') return <Navigate to="/report" replace />;
  if (account.reportCount === 0) return <Navigate to="/" state={WELCOME} replace />;
  return <Navigate to="/dashboard" replace />;
}
