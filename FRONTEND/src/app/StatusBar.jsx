import { Link } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { plural } from '@/lib/text';
import { formatAge } from '@/lib/time';
import { useOutbox } from '@/reports/useReports';
import { useTransit } from '@/transit/useTransit';

/**
 * One line at the top of the page about the connection and saved reports.
 * Shows only the most important message: a refused report, then a signed-out student
 * with saved reports, then being offline.
 */
export default function StatusBar() {
  const { status, updatedAgo, isOffline } = useTransit();
  const { account, isLoaded } = useAccount();
  const { waiting, rejected } = useOutbox(account?.user.id);

  if (account && rejected.length > 0) {
    return (
      <Bar urgent>
        {plural(rejected.length, 'report was', 'reports were')} not accepted.{' '}
        <Link to="/dashboard" className="font-semibold text-maroon underline">See why</Link>
      </Bar>
    );
  }
  if (isLoaded && !account && waiting.length > 0) {
    return (
      <Bar>
        Sign in to send {plural(waiting.length, 'saved report')}.{' '}
        <Link to="/login" className="font-semibold text-maroon underline">Sign in</Link>
      </Bar>
    );
  }
  if (!isOffline) return null;
  if (status === 'empty') return <Bar>You're offline. Connect once to download stops and vehicles.</Bar>;
  return (
    <Bar>
      You're offline. Showing sightings from {formatAge(updatedAgo)}.
      {waiting.length > 0 && ` ${plural(waiting.length, 'report')} will be sent when you're back online.`}
    </Bar>
  );
}

function Bar({ urgent = false, children }) {
  return (
    <div role="status" className={`border-b ${urgent ? 'border-maroon bg-maroon/10' : 'border-line bg-wash'}`}>
      <p className="orbit-container py-3 text-sm font-medium [overflow-wrap:anywhere]">{children}</p>
    </div>
  );
}
