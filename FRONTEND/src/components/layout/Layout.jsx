import { Outlet } from 'react-router-dom';
import Navbar from '../ui/Navbar.jsx';
import Footer from '../ui/Footer.jsx';
import StatusBar from '../StatusBar.jsx';
import UpdatePrompt from '../UpdatePrompt.jsx';
import { useAccount } from '@/hooks/useAccount';
import { useAutoSend } from '@/hooks/useReports';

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
      <main id="main" className="content-wrapper flex-grow">
        <Outlet />
      </main>
      <Footer />
      <UpdatePrompt />
    </div>
  );
}
