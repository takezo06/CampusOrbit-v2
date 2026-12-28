import { useState } from 'react';
import { POINTS_PER_LEVEL } from '@shared/rules';
import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { plural } from '@/lib/text';
import { formatDateTime } from '@/lib/time';
import { discardReport } from '@/reports/outbox';
import { useOutbox } from '@/reports/useReports';
import { useTransit } from '@/transit/useTransit';
import ErrorMessage from '@/ui/ErrorMessage';
import Page from '@/ui/Page';

export default function DashboardPage() {
  const { account, isLoaded } = useAccount();

  if (!isLoaded) return <Page title="My account"><p className="text-muted">Loading...</p></Page>;
  if (!account) return <Navigate to="/login" replace />;

  return (
    <Page title="My account">
      <div className="orbit-card flex flex-col gap-2">
        <p className="break-words text-2xl font-bold">{account.user.name}</p>
        <p className="break-all text-muted">{account.user.email}</p>
      </div>
      <Level {...account} />
      <SavedReports userId={account.user.id} />
      <RecentReports reports={account.recent} />
      <Leaderboard />
      <SignOut userId={account.user.id} />
    </Page>
  );
}

function Level({ level, points, pointsToNextLevel }) {
  return (
    <div className="orbit-card flex flex-col gap-4">
      <p className="text-xl font-bold">Level {level} · {points} points</p>
      <progress
        value={POINTS_PER_LEVEL - pointsToNextLevel}
        max={POINTS_PER_LEVEL}
        aria-label="Progress to the next level"
        className="h-4 w-full"
      />
      <p className="text-muted">{pointsToNextLevel} points to level {level + 1}</p>
    </div>
  );
}

function Section({ title, urgent = false, children }) {
  return (
    <section aria-label={title} className="orbit-card flex flex-col gap-4">
      <h2 className={`text-xl font-bold ${urgent ? 'text-maroon' : ''}`}>{title}</h2>
      {children}
    </section>
  );
}

const itemClass = 'flex flex-col gap-2 break-words border-t border-line pt-3';

function SavedReports({ userId }) {
  const { waiting, rejected } = useOutbox(userId);
  const { plateNumber, stopName } = useTransit();
  const summary = (report) =>
    `${plateNumber(report.vehicleId)}, ${stopName(report.stopId)}, ${formatDateTime(report.seenAt)}`;

  return (
    <>
      {waiting.length > 0 && (
        <Section title="Waiting to send">
          <ul className="flex list-none flex-col gap-3 p-0">
            {waiting.map((report) => <li key={report.id} className={itemClass}>{summary(report)}</li>)}
          </ul>
        </Section>
      )}
      {rejected.length > 0 && (
        <Section title="Not accepted" urgent>
          <ul className="flex list-none flex-col gap-3 p-0">
            {rejected.map((report) => (
              <li key={report.id} className={itemClass}>
                <p>{summary(report)}</p>
                <p className="text-muted">{report.reason}</p>
                <button type="button" onClick={() => discardReport(report.id)} className="orbit-btn-outline self-start">
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function RecentReports({ reports }) {
  return (
    <Section title="Recent reports">
      {reports.length === 0 ? (
        <p className="text-muted">You have not made any reports yet.</p>
      ) : (
        <ul className="flex list-none flex-col gap-3 p-0">
          {reports.map((report) => (
            <li key={report.id} className="break-words border-t border-line pt-3">
              <p>{report.plateNumber}, {report.stopName}, {formatDateTime(report.seenAt)}</p>
              <p className="text-muted">{report.hidden ? 'Hidden by an admin' : `+${report.points} points`}</p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Leaderboard() {
  const { data, isError } = useQuery({ queryKey: queryKeys.leaderboard, queryFn: () => api('/leaderboard') });

  let body;
  if (!data) body = <p className="text-muted">{isError ? 'Connect to see the leaderboard.' : 'Loading...'}</p>;
  else if (data.leaders.length === 0) body = <p className="text-muted">No points yet.</p>;
  else {
    body = (
      <ol className="flex list-none flex-col gap-2 p-0">
        {data.leaders.map((leader, index) => (
          <li key={index} className="flex justify-between gap-4 break-words">
            <span>
              {leader.rank}. {leader.name}
              {leader.isYou && ' (you)'}
            </span>
            <span className="shrink-0">{leader.points} points</span>
          </li>
        ))}
      </ol>
    );
  }
  return <Section title="Top reporters">{body}</Section>;
}

function SignOut({ userId }) {
  const { signOut } = useAccount();
  const { waiting } = useOutbox(userId);
  const [askFirst, setAskFirst] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function doSignOut() {
    setBusy(true);
    setError(null);
    try {
      await signOut();
    } catch (failure) {
      setError(failure.isTemporary ? new Error('You need a connection to sign out.') : failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {askFirst ? (
        <div className="orbit-card flex flex-col gap-4 border-maroon">
          <p>
            {plural(waiting.length, "report hasn't", "reports haven't")} been sent.{' '}
            {waiting.length === 1 ? 'It' : 'They'} will stay on this phone until you sign in again.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={doSignOut} disabled={busy} className="orbit-btn-maroon">Sign out anyway</button>
            <button type="button" onClick={() => setAskFirst(false)} className="orbit-btn-outline">Cancel</button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => (waiting.length > 0 ? setAskFirst(true) : doSignOut())}
          className="orbit-btn-maroon self-start"
        >
          Sign out
        </button>
      )}
      <ErrorMessage error={error} />
    </div>
  );
}
