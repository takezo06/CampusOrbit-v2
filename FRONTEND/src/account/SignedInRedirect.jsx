import { Navigate, useSearchParams } from 'react-router-dom';

/** Where to go after signing in: back to Report, to Home for someone who has not reported yet, or to the account. */
export default function SignedInRedirect({ account }) {
  const [params] = useSearchParams();
  if (params.get('from') === 'report') return <Navigate to="/report" replace />;
  if (account.reportCount === 0) return <Navigate to="/" state={{ welcome: true }} replace />;
  return <Navigate to="/dashboard" replace />;
}
