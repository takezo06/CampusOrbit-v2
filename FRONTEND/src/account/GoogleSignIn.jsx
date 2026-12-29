import { useEffect, useRef, useState } from 'react';
import { EMAIL_DOMAIN } from '@shared/rules';

// The security policy in public/_headers must allow this address. hl and locale below keep the button in English,
// like the app. Otherwise Google picks a language from where the phone is.
const SCRIPT_URL = 'https://accounts.google.com/gsi/client?hl=en';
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

/**
 * Google's own button, as a white pill for the maroon panel around it. Google draws it and allows no other
 * way to start this kind of sign-in, so its look can only be chosen from the options below.
 * onCredential receives the ID token, which the server checks. text: Google's name for the words on it.
 */
export default function GoogleSignIn({ clientId, onCredential, text }) {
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
        const holder = buttonRef.current;
        holder.replaceChildren();
        window.google.accounts.id.renderButton(holder, {
          theme: 'outline',
          shape: 'pill',
          size: 'large',
          text,
          locale: 'en',
          // Google needs a number, and 320 px is wider than the panel on a small phone.
          width: Math.min(320, holder.clientWidth || 320),
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, onCredential, text]);

  if (loadFailed) {
    return (
      <p role="alert" className="font-semibold">
        Couldn't load Google sign-in. Check your connection and refresh the page.
      </p>
    );
  }
  // Google's button is an iframe. If its color-scheme differs from ours, dark mode paints a white box behind it.
  // The pill behind it holds its place until Google has drawn it.
  return <div ref={buttonRef} className="orbit-board-button [color-scheme:light]" />;
}
