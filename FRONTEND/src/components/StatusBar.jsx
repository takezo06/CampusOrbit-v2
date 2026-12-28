import { Link } from 'react-router-dom';
import { useAccount } from '@/hooks/useAccount';
import { useOutbox } from '@/hooks/useReports';
import { useTransit } from '@/hooks/useTransit';
import { formatAge } from '@/lib/time';

const plural = (count, one, many) => (count === 1 ? one : many);

/**
 * One line at the top of the page about the connection and saved reports.
 * Shows only the most important message: a refused report, then a signed-out student
 * with saved reports, then being offline.
 */
export default function StatusBar() {
  const { status, updatedAgo, isOffline } = useTransit();
  const { account, isLoaded } = useAccount();
  const outbox = useOutbox();
  const signedOut = isLoaded && !account;
  // On a shared phone, a signed-in student is only told about their own reports.
  const reports = account ? outbox.filter((report) => report.userId === account.user.id) : outbox;
  const rejected = account ? reports.filter((report) => report.state === 'rejected').length : 0;
  const waiting = reports.filter((report) => report.state === 'pending').length;

  let message = null;
  if (rejected > 0) {
    message = (
      <>
        {`${rejected} ${plural(rejected, 'report was', 'reports were')} not accepted. `}
        <Link to="/dashboard" className="font-semibold underline">See why</Link>
      </>
    );
  } else if (signedOut && waiting > 0) {
    message = (
      <>
        {`Sign in to send ${waiting} saved ${plural(waiting, 'report', 'reports')}. `}
        <Link to="/login" className="font-semibold underline">Sign in</Link>
      </>
    );
  } else if (isOffline && status === 'empty') {
    message = "You're offline. Connect once to download stops and vehicles.";
  } else if (isOffline) {
    message = `You're offline. Showing sightings from ${formatAge(updatedAgo)}.`;
    if (waiting > 0) {
      message += ` ${waiting} ${plural(waiting, 'report', 'reports')} will be sent when you're back online.`;
    }
  }

  if (!message) return null;

  const tone = rejected > 0 ? 'bg-red-50 text-maroon-dark border-maroon/20' : 'bg-[#f3f3f3] text-[#1e1e1e] border-line';
  return (
    <div role="status" className={`border-b ${tone}`}>
      <p className="orbit-container py-3 text-sm font-medium">{message}</p>
    </div>
  );
}
