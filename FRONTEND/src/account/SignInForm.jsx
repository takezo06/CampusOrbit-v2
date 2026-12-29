import { useCallback, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import ErrorMessage from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import GoogleSignIn from './GoogleSignIn';
import { useAccount } from './useAccount';

/**
 * Google's button, and the development form where that is allowed. Creates the account the first time.
 * It goes nowhere itself: the page around it moves on once there is an account.
 */
export default function SignInForm({ isNew = false }) {
  const { signIn } = useAccount();
  const [email, setEmail] = useState('');
  const config = useQuery({
    queryKey: queryKeys.config,
    queryFn: () => api('/config'),
    staleTime: 60 * 60_000,
  });
  const { mutate, isPending, error } = useMutation({
    mutationFn: ({ path, body }) => signIn(path, body),
  });
  // Kept stable, because GoogleSignIn sets its button up again whenever this changes.
  const onCredential = useCallback(
    (credential) => mutate({ path: '/auth/google', body: { credential } }),
    [mutate],
  );

  if (config.isPending) return <p role="status" className="text-muted">Loading…</p>;
  if (config.isError) {
    return config.error.isTemporary ? (
      <div className="flex flex-col gap-4">
        <p role="alert" className="font-semibold">You need a connection to {isNew ? 'sign up' : 'sign in'}.</p>
        <button type="button" className="orbit-btn orbit-btn-primary md:self-start" onClick={() => config.refetch()}>Try again</button>
      </div>
    ) : (
      <p role="alert" className="font-semibold">{config.error.message}</p>
    );
  }

  const { googleClientId, devLogin } = config.data;
  return (
    <div className="flex flex-col gap-6">
      {googleClientId && (
        <GoogleSignIn clientId={googleClientId} onCredential={onCredential} text={isNew ? 'signup_with' : 'signin_with'} />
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
            {isNew ? 'Sign up' : 'Sign in'} (development only)
          </button>
        </form>
      )}
      {!googleClientId && !devLogin && <p className="font-semibold">Sign-in isn't set up yet.</p>}
      <ErrorMessage error={error} />
    </div>
  );
}
