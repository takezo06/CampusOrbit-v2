import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { useAutoSend } from '@/reports/useReports';
import Footer from './Footer';
import Navbar from './Navbar';
import StatusBar from './StatusBar';
import TabBar from './TabBar';
import UpdatePrompt from './UpdatePrompt';

/**
 * Moves to the top of a new page and focuses its heading, so keyboard and screen reader users
 * start there. Only the first part of the path counts: admin tabs keep the focus where it is.
 */
function useFocusOnNewPage(mainRef) {
  const section = useLocation().pathname.split('/')[1];
  const shown = useRef(section);

  useEffect(() => {
    if (shown.current === section) return;
    shown.current = section;
    window.scrollTo(0, 0);
    // A page that is still downloading has no heading yet.
    const heading = mainRef.current.querySelector('h1');
    if (heading && !heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    (heading ?? mainRef.current).focus({ preventScroll: true });
  }, [section, mainRef]);
}

export default function Layout() {
  const { account } = useAccount();
  useAutoSend(account?.user.id);
  const mainRef = useRef(null);
  useFocusOnNewPage(mainRef);

  return (
    <div className="flex min-h-dvh w-full flex-col">
      <a href="#main" className="orbit-btn orbit-btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-[2000]">
        Skip to content
      </a>
      <Navbar />
      <StatusBar />
      {/* No outline: a ring around the whole page says nothing about where you are. */}
      <main id="main" ref={mainRef} tabIndex={-1} className="flex-grow pb-8 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
      <UpdatePrompt />
      {/* Room for the fixed tab bar, so it never hides the end of a page. */}
      <div aria-hidden="true" className="h-[calc(4rem+env(safe-area-inset-bottom))] shrink-0 md:hidden" />
      <TabBar />
    </div>
  );
}
