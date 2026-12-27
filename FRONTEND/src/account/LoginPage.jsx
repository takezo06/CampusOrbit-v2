import { useCallback, useState } from 'react';
import { EMAIL_DOMAIN } from '@shared/rules';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import ErrorMessage from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import Page from '@/ui/Page';
import GoogleSignIn from './GoogleSignIn';
import { useAccount } from './useAccount';

export default function LoginPage() {
  const navigate = useNavigate();
  const { account, isLoaded, signIn } = useAccount();
  const [email, setEmail] = useState('');
  const config = useQuery({
    queryKey: queryKeys.config,
    queryFn: () => api('/config'),
    staleTime: 60 * 60_000,
  });
  const { mutate, isPending, error } = useMutation({
    mutationFn: ({ path, body }) => signIn(path, body),
    onSuccess: () => navigate('/dashboard', { replace: true }),
  });
  // Kept stable, because GoogleSignIn sets its button up again whenever this changes.
  const onCredential = useCallback(
    (credential) => mutate({ path: '/auth/google', body: { credential } }),
    [mutate],
  );

  if (isLoaded && account) return <Navigate to="/dashboard" replace />;

  let body;
  if (config.isPending) {
    body = <p role="status" className="text-muted">Loading…</p>;
  } else if (config.isError) {
    body = config.error.isTemporary ? (
      <div className="flex flex-col gap-4">
        <p role="alert" className="font-semibold">You need a connection to sign in.</p>
        <button type="button" className="orbit-btn orbit-btn-primary md:self-start" onClick={() => config.refetch()}>Try again</button>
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
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!isPending) mutate({ path: '/auth/dev', body: { email } });
            }}
          >
            <Field
              label="Email"
              type="email"
              name="email"
              spellCheck={false}
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <button type="submit" className="orbit-btn orbit-btn-primary" aria-disabled={isPending}>
              Sign in (development only)
            </button>
          </form>
        )}
        {!googleClientId && !devLogin && <p className="font-semibold">Sign-in isn't set up yet.</p>}
        <ErrorMessage error={error} />
      </div>
    );
  }

  return (
    <Page
      title="Sign in"
      intro={`Use your @${EMAIL_DOMAIN} Google account. Signing in lets you send reports and see your points. Viewing sightings does not need an account.`}
      narrow
    >
      <div className="orbit-card flex flex-col gap-6">{body}</div>
    </Page>
  );
}
