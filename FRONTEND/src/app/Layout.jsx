import { Suspense, lazy, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import ReportPill from '@/reports/ReportPill';
import { useAutoSend } from '@/reports/useReports';
import Tour from '@/tour/Tour';
import { focusHeading } from '@/ui/focusHeading';
import Footer from './Footer';
import Navbar from './Navbar';
import StatusBar from './StatusBar';
import TabBar from './TabBar';
import UpdatePrompt from './UpdatePrompt';
import { pageOf } from './useShownLocation';

// Downloaded after the page. Without it, for example on a lost connection, everything else still works.
const RankScene = lazy(() => import('@/rewards/RankScene').catch(() => ({ default: () => null })));

/**
 * Moves to the top of a new page and focuses its heading, so keyboard and screen reader users
 * start there. Only the first part of the path counts: admin tabs keep the focus where it is.
 */
function useFocusOnNewPage() {
  const page = pageOf(useLocation());
  const shown = useRef(page);

  useEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    window.scrollTo(0, 0);
    focusHeading();
  }, [page]);
}

export default function Layout() {
  const { account } = useAccount();
  const isAdminPage = useLocation().pathname.startsWith('/admin');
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
      {/* At least a full screen tall, with room at the end, so the footer only shows to those who scroll on to it. */}
      <main id="main" tabIndex={-1} className="min-h-[100lvh] flex-grow pb-[25vh] focus:outline-none">
        <Outlet />
      </main>
      <Footer />
      <UpdatePrompt />
      {/* Room for the fixed tab bar, so it never hides the end of a page. It continues the footer's maroon. */}
      <div aria-hidden="true" className="orbit-maroon h-[var(--tab-bar)] shrink-0" />
      {account && <ReportPill userId={account.user.id} />}
      <TabBar />
      {account && <Suspense fallback={null}><RankScene /></Suspense>}
      {!isAdminPage && <Tour />}
    </div>
  );
}
