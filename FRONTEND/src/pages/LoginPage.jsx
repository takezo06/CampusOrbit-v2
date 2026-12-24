import { useCallback, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAccount } from '@/hooks/useAccount';
import GoogleSignIn from '@/components/GoogleSignIn';

export default function LoginPage() {
  const navigate = useNavigate();
  const { account, isLoaded, refresh } = useAccount();
  const [email, setEmail] = useState('');
  const config = useQuery({
    queryKey: ['config'],
    queryFn: () => api('/config'),
    staleTime: 60 * 60_000,
  });
  const signIn = useMutation({
    mutationFn: async ({ path, body }) => {
      await api(path, { method: 'POST', body });
      // Wait for the account to be saved on the phone, so the dashboard opens signed in.
      await refresh();
    },
    onSuccess: () => navigate('/dashboard', { replace: true }),
  });
  const { mutate } = signIn;
  // Kept stable, because GoogleSignIn sets its button up again whenever this changes.
  const onCredential = useCallback(
    (credential) => mutate({ path: '/auth/google', body: { credential } }),
    [mutate],
  );

  if (isLoaded && account) return <Navigate to="/dashboard" replace />;

  let body;
  if (config.isPending) {
    body = <p role="status">Loading...</p>;
  } else if (config.isError) {
    body = config.error.isTemporary ? (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="font-semibold">You need a connection to sign in.</p>
        <button type="button" className="orbit-btn-maroon" onClick={() => config.refetch()}>Try again</button>
      </div>
    ) : (
      <p role="alert" className="font-semibold">{config.error.message}</p>
    );
  } else {
    const { googleClientId, devLogin } = config.data;
    body = (
      <div className="flex flex-col gap-6">
        {googleClientId && (
          <GoogleSignIn clientId={googleClientId} onCredential={onCredential} />
        )}
        {devLogin && (
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              mutate({ path: '/auth/dev', body: { email } });
            }}
          >
            <label htmlFor="dev-email" className="font-semibold">Email</label>
            <input
              id="dev-email"
              type="email"
              autoComplete="email"
              className="orbit-input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <button type="submit" className="orbit-btn-green" disabled={signIn.isPending}>
              Sign in (development only)
            </button>
          </form>
        )}
        {!googleClientId && !devLogin && <p className="font-semibold">Sign-in isn't set up yet.</p>}
        {signIn.isError && <p role="alert" className="font-semibold text-maroon-dark">{signIn.error.message}</p>}
      </div>
    );
  }

  return (
    <section className="orbit-container flex justify-center py-10 md:py-14">
      <div className="orbit-card flex w-full max-w-[480px] flex-col gap-6">
        <h1 className="orbit-h1">Sign in</h1>
        <p className="text-muted">
          Use your @up.edu.ph Google account. Signing in lets you send reports and see your points.
          Viewing sightings does not need an account.
        </p>
        {body}
      </div>
    </section>
  );
}
