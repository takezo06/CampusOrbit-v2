import { Outlet } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { useAutoSend } from '@/reports/useReports';
import Footer from './Footer';
import Navbar from './Navbar';
import StatusBar from './StatusBar';
import UpdatePrompt from './UpdatePrompt';

export default function Layout() {
  const { account } = useAccount();
  useAutoSend(account?.user.id);

  return (
    <div className="flex min-h-screen w-full flex-col bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[2000] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-maroon-dark"
      >
        Skip to content
      </a>
      <Navbar />
      <StatusBar />
      <main id="main" className="flex-grow pb-12">
        <Outlet />
      </main>
      <Footer />
      <UpdatePrompt />
    </div>
  );
}
