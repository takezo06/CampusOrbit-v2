import { useEffect, useRef, useState } from 'react';
import { EMAIL_DOMAIN } from '@shared/rules';

// The security policy in public/_headers must allow this address.
const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
let scriptPromise;

// Loaded once, and only on the login page, which is the only place Google is needed.
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      scriptPromise = undefined;
      reject(new Error('Could not load Google sign-in.'));
    };
    document.head.append(script);
  });
  return scriptPromise;
}

/** Google's sign-in button. onCredential receives the ID token, which the server checks. */
export default function GoogleSignIn({ clientId, onCredential }) {
  const buttonRef = useRef(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => onCredential(response.credential),
          hd: EMAIL_DOMAIN,
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          width: 320,
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, onCredential]);

  if (loadFailed) {
    return (
      <p role="alert" className="text-sm font-semibold text-maroon-dark">
        Couldn't load Google sign-in. Check your connection and refresh the page.
      </p>
    );
  }
  return <div ref={buttonRef} className="flex min-h-11 justify-center" />;
}
