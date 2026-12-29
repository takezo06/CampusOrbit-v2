import { useEffect, useRef, useState } from 'react';
import { EMAIL_DOMAIN } from '@shared/rules';
import { useTheme } from '@/ui/useTheme';

// The security policy in public/_headers must allow this address.
const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
let scriptPromise;

// Loaded once, and only on the sign-up and sign-in pages, the only places Google is needed.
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

/** Google's button. onCredential receives the ID token, which the server checks. text: Google's name for the words on it. */
export default function GoogleSignIn({ clientId, onCredential, text }) {
  const buttonRef = useRef(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const { theme } = useTheme();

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
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, onCredential]);

  // Google fixes a button's colours when it draws it, so a theme change needs a new one.
  useEffect(() => {
    if (!ready) return;
    const holder = buttonRef.current;
    holder.replaceChildren();
    window.google.accounts.id.renderButton(holder, {
      theme: theme === 'dark' ? 'filled_black' : 'outline',
      size: 'large',
      text,
      // Google needs a number, and 320 px is wider than the card on a small phone.
      width: Math.min(320, holder.clientWidth || 320),
    });
  }, [ready, theme, text]);

  if (loadFailed) {
    return (
      <p role="alert" className="font-semibold text-accent">
        Couldn't load Google sign-in. Check your connection and refresh the page.
      </p>
    );
  }
  // Google's button is an iframe. If its color-scheme differs from ours, dark mode paints a white box behind it.
  return <div ref={buttonRef} className="flex min-h-11 justify-center [color-scheme:light]" />;
}
