import { useLayoutEffect, useState } from 'react';
import Page from '@/ui/Page';
import SignedInRedirect from './SignedInRedirect';
import { useAccount } from './useAccount';

/**
 * A page around SignInForm, for guests. On phones and tablets its scene is a panel in a slim column. On computers
 * the scene fills the whole page and the column stands on its left. The change is all in styles/arrival.css.
 * Anyone with an account goes on to their next page. The scene opens into it for a student who signed in here.
 */
export default function BoardingPage({ title, intro, children }) {
  const { account, isLoaded } = useAccount();
  const [wasGuest, setWasGuest] = useState(false);
  if (isLoaded && !account && !wasGuest) setWasGuest(true);

  if (account && !wasGuest) return <SignedInRedirect account={account} />;

  return (
    <div className="orbit-board-page">
      <Page title={title} intro={intro} narrow>{children}</Page>
      {/* Beside the page and not instead of it, so the browser still has a scene to open. */}
      {account && <><Boarding /><SignedInRedirect account={account} /></>}
    </div>
  );
}

let removal; // The timer that takes the mark off <html>. One, because there is one <html>

/** Marks this one page change on <html>, so that arrival.css opens the scene and leaves every other change alone. */
function Boarding() {
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    clearTimeout(removal); // From an earlier clean-up. Strict Mode does one right after the start.
    dataset.boarding = '';
    // This page goes when the change starts, and the mark has to outlast it.
    return () => {
      removal = setTimeout(() => delete dataset.boarding, 1000);
    };
  }, []);
  return null;
}
