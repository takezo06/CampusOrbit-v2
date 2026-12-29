import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import ReportPill from '@/reports/ReportPill';
import { useAutoSend } from '@/reports/useReports';
import { focusHeading } from '@/ui/focusHeading';
import Footer from './Footer';
import Navbar from './Navbar';
import StatusBar from './StatusBar';
import TabBar from './TabBar';
import UpdatePrompt from './UpdatePrompt';

/**
 * Moves to the top of a new page and focuses its heading, so keyboard and screen reader users
 * start there. Only the first part of the path counts: admin tabs keep the focus where it is.
 */
function useFocusOnNewPage() {
  const section = useLocation().pathname.split('/')[1];
  const shown = useRef(section);

  useEffect(() => {
    if (shown.current === section) return;
    shown.current = section;
    window.scrollTo(0, 0);
    focusHeading();
  }, [section]);
}

export default function Layout() {
  const { account } = useAccount();
  useAutoSend(account?.user.id);
  useFocusOnNewPage();

  return (
    <div className="flex min-h-dvh w-full flex-col">
      <a href="#main" className="orbit-btn orbit-btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-[2000]">
        Skip to content
      </a>
      <Navbar />
      <StatusBar />
      {/* No outline: a ring around the whole page says nothing about where you are. */}
      <main id="main" tabIndex={-1} className="flex-grow pb-8 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
      <UpdatePrompt />
      {/* Room for the fixed tab bar, so it never hides the end of a page. It continues the footer's maroon. */}
      <div aria-hidden="true" className="orbit-maroon h-[var(--tab-bar)] shrink-0" />
      {account && <ReportPill userId={account.user.id} />}
      <TabBar />
    </div>
  );
}
