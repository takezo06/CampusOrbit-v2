import { useCallback, useId, useState } from 'react';
import { EMAIL_DOMAIN } from '@shared/rules';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import ErrorMessage from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import BoardingScene from './BoardingScene';
import GoogleSignIn from './GoogleSignIn';
import { useAccount } from './useAccount';

const linkClass = 'font-semibold underline underline-offset-4';

/** Whether the account was downloaded. signIn does not say so, because the student is signed in either way. */
function hasAccount(client) {
  const { status, fetchStatus, data } = client.getQueryState(queryKeys.account) ?? {};
  return status === 'success' && fetchStatus !== 'paused' && Boolean(data.user);
}

/**
 * The maroon panel with Google's button, and the development form where that is allowed. Creates the account the first time.
 * It goes nowhere itself: the page around it moves on once there is an account.
 */
export default function SignInForm({ isNew = false }) {
  const { signIn } = useAccount();
  const client = useQueryClient();
  const titleId = useId();
  const [email, setEmail] = useState('');
  const config = useQuery({
    queryKey: queryKeys.config,
    queryFn: () => api('/config'),
    staleTime: 60 * 60_000,
  });
  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationFn: async ({ path, body }) => {
      await signIn(path, body);
      if (!hasAccount(client)) throw new Error('Signed in, but your account could not be loaded. Try again.');
    },
  });
  // Kept stable, because GoogleSignIn sets its button up again whenever this changes.
  const onCredential = useCallback(
    (credential) => mutate({ path: '/auth/google', body: { credential } }),
    [mutate],
  );

  const { googleClientId, devLogin } = config.data ?? {};
  let action;
  if (config.isPending) {
    // arrival.css draws the empty box as the button that is coming.
    action = <><p role="status" className="sr-only">Loading…</p><div className="orbit-board-button" /></>;
  } else if (config.isError) {
    action = config.error.isTemporary ? (
      <>
        <p role="alert" className="font-semibold">You need a connection to {isNew ? 'sign up' : 'sign in'}.</p>
        <button type="button" className="orbit-btn bg-white text-maroon hover:bg-white/90" onClick={() => config.refetch()}>Try again</button>
      </>
    ) : (
      <p role="alert" className="font-semibold">{config.error.message}</p>
    );
  } else if (googleClientId) {
    action = (
      <GoogleSignIn clientId={googleClientId} onCredential={onCredential} text={isNew ? 'signup_with' : 'signin_with'} />
    );
  } else if (!devLogin) {
    action = <p className="font-semibold">Sign-in isn't set up yet.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby={titleId} className="orbit-board orbit-maroon">
        {/* Once signed in the jeep keeps going, so it does not come back just before the next page. */}
        <BoardingScene isLeaving={isPending || isSuccess} />
        <div className="orbit-board-content">
          <div className="flex flex-col gap-1">
            <h2 id={titleId} className="orbit-h2">{isNew ? 'Create your account' : 'Hop back on'}</h2>
            <p className="text-balance">
              Use your <span className="font-semibold">@{EMAIL_DOMAIN}</span> Google account
              {isNew && ' to report jeeps, confirm what others saw and earn points'}.
            </p>
          </div>
          {/* The button stays in place while signing in, so nothing moves and it is there to try again. */}
          <div inert={isPending} className={`orbit-board-action transition-opacity duration-200 ${isPending ? 'opacity-40' : ''}`}>
            {action}
          </div>
          {/* On both pages, because the same button creates the account the first time. */}
          <p className="text-balance text-sm">
            By continuing, you agree to the <Link to="/terms" className={linkClass}>Terms of Use</Link> and
            the <Link to="/privacy" className={linkClass}>Privacy Policy</Link>.
          </p>
          <p role="status" className="font-semibold empty:hidden">{isPending && 'Signing you in…'}</p>
          {/* Problems are normally maroon, which cannot be read here. */}
          <div className="empty:hidden [&_p]:text-white"><ErrorMessage error={error} /></div>
        </div>
      </section>
      {devLogin && (
        <form
          className="orbit-card flex flex-col gap-4"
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
    </div>
  );
}
