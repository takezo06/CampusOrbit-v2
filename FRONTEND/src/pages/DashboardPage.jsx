import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router-dom';
import { useAccount } from '@/hooks/useAccount';
import { useOutbox } from '@/hooks/useReports';
import { useTransit } from '@/hooks/useTransit';
import { api } from '@/lib/api';
import { discardReport } from '@/lib/outbox';
import { formatDateTime } from '@/lib/time';

export default function DashboardPage() {
  const { account, isLoaded } = useAccount();

  if (!isLoaded) {
    return (
      <section className="orbit-container py-8">
        <h1 className="orbit-h1">My account</h1>
        <p className="mt-6 text-[#5f5c5c]">Loading...</p>
      </section>
    );
  }
  if (!account) return <Navigate to="/login" replace />;
  return <Account account={account} />;
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function Account({ account }) {
  const { signOut } = useAccount();
  const userId = account.user.id;
  const outbox = useOutbox();
  const { vehicles, stops } = useTransit();
  const [askFirst, setAskFirst] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  const leaderboard = useQuery({
    queryKey: ['leaderboard'],
    queryFn: () => api('/leaderboard'),
  });

  const mine = outbox.filter((item) => item.userId === userId);
  const waiting = mine.filter((item) => item.state === 'pending');
  const rejected = mine.filter((item) => item.state === 'rejected');

  const plateOf = (vehicleId) => vehicles.find((vehicle) => vehicle.id === vehicleId)?.plateNumber ?? 'Unknown vehicle';
  const stopOf = (stopId) => stops.find((stop) => stop.id === stopId)?.name ?? 'Unknown stop';

  async function doSignOut() {
    setSigningOut(true);
    setSignOutError('');
    try {
      await signOut();
    } catch (error) {
      setSignOutError(error.isTemporary ? 'You need a connection to sign out.' : error.message);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <section className="orbit-container flex flex-col gap-8 py-8">
      <h1 className="orbit-h1">My account</h1>

      <div className="orbit-card flex flex-col gap-2">
        <p className="break-words text-2xl font-bold text-[#1e1e1e]">{account.user.name}</p>
        <p className="break-all text-[#5f5c5c]">{account.user.email}</p>
      </div>

      <div className="orbit-card flex flex-col gap-4">
        <p className="text-xl font-bold text-[#1e1e1e]">
          Level {account.level} · {account.points} points
        </p>
        <progress
          value={100 - account.pointsToNextLevel}
          max={100}
          aria-label="Progress to the next level"
          className="h-4 w-full"
        />
        <p className="text-[#5f5c5c]">{account.pointsToNextLevel} points to level {account.level + 1}</p>
      </div>

      {waiting.length > 0 && (
        <section aria-labelledby="waiting-heading" className="orbit-card flex flex-col gap-4">
          <h2 id="waiting-heading" className="text-xl font-bold text-[#1e1e1e]">Waiting to send</h2>
          <ul className="flex list-none flex-col gap-3 p-0">
            {waiting.map((item) => (
              <li key={item.id} className="break-words border-t border-[#dbdbdb] pt-3">
                {plateOf(item.vehicleId)}, {stopOf(item.stopId)}, {formatDateTime(item.seenAt)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {rejected.length > 0 && (
        <section aria-labelledby="rejected-heading" className="orbit-card flex flex-col gap-4">
          <h2 id="rejected-heading" className="text-xl font-bold text-[#840000]">Not accepted</h2>
          <ul className="flex list-none flex-col gap-3 p-0">
            {rejected.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 border-t border-[#dbdbdb] pt-3">
                <p className="break-words">
                  {plateOf(item.vehicleId)}, {stopOf(item.stopId)}, {formatDateTime(item.seenAt)}
                </p>
                <p className="break-words text-[#5f5c5c]">{item.reason}</p>
                <button
                  type="button"
                  onClick={() => discardReport(item.id)}
                  className="min-h-11 self-start rounded-lg border border-[#840000] px-4 font-semibold text-[#840000] hover:bg-[#840000]/5"
                >
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="recent-heading" className="orbit-card flex flex-col gap-4">
        <h2 id="recent-heading" className="text-xl font-bold text-[#1e1e1e]">Recent reports</h2>
        {account.recent.length === 0 ? (
          <p className="text-[#5f5c5c]">You have not made any reports yet.</p>
        ) : (
          <ul className="flex list-none flex-col gap-3 p-0">
            {account.recent.map((report) => (
              <li key={report.id} className="break-words border-t border-[#dbdbdb] pt-3">
                <p>
                  {report.plateNumber}, {report.stopName}, {formatDateTime(report.seenAt)}
                </p>
                <p className="text-[#5f5c5c]">
                  {report.hidden ? 'Hidden by an admin' : `+${report.points} points`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="leaderboard-heading" className="orbit-card flex flex-col gap-4">
        <h2 id="leaderboard-heading" className="text-xl font-bold text-[#1e1e1e]">Top reporters</h2>
        {leaderboard.data ? (
          leaderboard.data.leaders.length === 0 ? (
            <p className="text-[#5f5c5c]">No points yet.</p>
          ) : (
            <ol className="flex list-none flex-col gap-2 p-0">
              {leaderboard.data.leaders.map((leader) => (
                <li key={`${leader.rank}-${leader.name}`} className="flex justify-between gap-4 break-words">
                  <span>
                    {leader.rank}. {leader.name}
                    {leader.isYou && ' (you)'}
                  </span>
                  <span className="shrink-0">{leader.points} points</span>
                </li>
              ))}
            </ol>
          )
        ) : (
          <p className="text-[#5f5c5c]">
            {leaderboard.isError ? 'Connect to see the leaderboard.' : 'Loading...'}
          </p>
        )}
      </section>

      <div className="flex flex-col gap-4">
        {askFirst && (
          <div className="orbit-card flex flex-col gap-4 border-[#840000]">
            <p className="text-[#1e1e1e]">
              {plural(waiting.length, 'report')} {waiting.length === 1 ? "hasn't" : "haven't"} been sent.{' '}
              {waiting.length === 1 ? 'It' : 'They'} will stay on this phone until you sign in again.
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={doSignOut} disabled={signingOut} className="orbit-btn-maroon disabled:opacity-60">
                Sign out anyway
              </button>
              <button
                type="button"
                onClick={() => setAskFirst(false)}
                className="min-h-11 rounded-lg border border-[#840000] px-4 font-semibold text-[#840000] hover:bg-[#840000]/5"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {!askFirst && (
          <button
            type="button"
            disabled={signingOut}
            onClick={() => (waiting.length > 0 ? setAskFirst(true) : doSignOut())}
            className="orbit-btn-maroon self-start disabled:opacity-60"
          >
            Sign out
          </button>
        )}

        {signOutError && <p role="alert" className="break-words text-[#840000]">{signOutError}</p>}
      </div>
    </section>
  );
}
