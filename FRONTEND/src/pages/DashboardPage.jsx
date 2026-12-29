import { useState } from 'react';
import { POINTS_PER_LEVEL } from '@shared/rules';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { plural } from '@/lib/text';
import { formatDateTime } from '@/lib/time';
import { discardReport } from '@/reports/outbox';
import { useOutbox } from '@/reports/useReports';
import { useTransit } from '@/transit/useTransit';
import Dialog from '@/ui/Dialog';
import ErrorMessage, { Problem } from '@/ui/ErrorMessage';
import { focusHeading } from '@/ui/focusHeading';
import Page from '@/ui/Page';
import Section from '@/ui/Section';

export default function DashboardPage() {
  const { account, isLoaded } = useAccount();

  if (!isLoaded) return <Page title="My account"><p role="status" className="text-muted">Loading…</p></Page>;
  if (!account) return <Navigate to="/login" replace />;

  return (
    <Page title="My account">
      <div className="orbit-card flex flex-col gap-1">
        <p className="orbit-h2">{account.user.name}</p>
        <p className="text-muted">{account.user.email}</p>
      </div>
      <Level {...account} />
      <SavedReports userId={account.user.id} />
      <RecentReports reports={account.recent} />
      <Leaderboard />
      <div className="flex flex-col gap-4 md:items-start">
        {account.user.isAdmin && <Link to="/admin" className="orbit-btn orbit-btn-secondary">Admin</Link>}
        <SignOut userId={account.user.id} />
      </div>
    </Page>
  );
}

function Level({ level, points, pointsToNextLevel }) {
  return (
    <div data-tour="points" className="orbit-card orbit-maroon flex flex-col gap-3 tabular-nums">
      <p className="orbit-h3">Level {level} · {points} points</p>
      <progress
        value={POINTS_PER_LEVEL - pointsToNextLevel}
        max={POINTS_PER_LEVEL}
        aria-label="Progress to the next level"
        className="h-3 w-full appearance-none [forced-color-adjust:none] forced-colors:border forced-colors:border-[CanvasText] overflow-hidden rounded-full border-0 bg-white/25 [&::-moz-progress-bar]:bg-white [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-white"
      />
      <p>{pointsToNextLevel} points to level {level + 1}</p>
    </div>
  );
}

const Empty = ({ children }) => <p className="orbit-card text-muted">{children}</p>;

function SavedReports({ userId }) {
  const { waiting, rejected } = useOutbox(userId);
  const { plateNumber, stopName } = useTransit();
  const summary = (report) =>
    `${plateNumber(report.vehicleId)}, ${stopName(report.stopId)}, ${formatDateTime(report.seenAt)}`;

  return (
    <>
      {waiting.length > 0 && (
        <Section title="Waiting to send">
          <ul className="orbit-list">
            {waiting.map((report) => <li key={report.id} className="orbit-row">{summary(report)}</li>)}
          </ul>
        </Section>
      )}
      {rejected.length > 0 && (
        <Section title="Not accepted">
          <ul className="orbit-list">
            {rejected.map((report) => (
              <li key={report.id} className="orbit-row flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-4">
                <div className="min-w-0">
                  <p id={`report-${report.id}`}>{summary(report)}</p>
                  <Problem>{report.reason}</Problem>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    focusHeading();
                    discardReport(report.id);
                  }}
                  aria-describedby={`report-${report.id}`}
                  className="orbit-btn orbit-btn-secondary shrink-0"
                >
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
        <div className="orbit-card flex flex-col items-start gap-3">
          <p>You have not made any reports yet. Each one earns 10 points.</p>
          <Link to="/report" className="orbit-btn orbit-btn-primary">Report a sighting</Link>
        </div>
      ) : (
        <ul className="orbit-list">
          {reports.map((report) => (
            <li key={report.id} className="orbit-row flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0">{report.plateNumber}, {report.stopName}, {formatDateTime(report.seenAt)}</p>
              <p className="orbit-badge">{report.hidden ? 'Hidden by an admin' : `+${report.points} points`}</p>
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
  if (!data) body = <Empty>{isError ? 'Connect to see the leaderboard.' : 'Loading…'}</Empty>;
  else if (data.leaders.length === 0) body = <Empty>No points yet.</Empty>;
  else {
    body = (
      <ol className="orbit-list tabular-nums">
        {data.leaders.map((leader, index) => (
          <li key={index} className={`orbit-row flex justify-between gap-4 ${leader.isYou ? 'font-semibold' : ''}`}>
            <span className="min-w-0">
              {leader.rank}. {leader.name}
              {leader.isYou && ' (you)'}
            </span>
            <span className="shrink-0 text-muted">{leader.points} points</span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <Section title="Top reporters">
      {body}
      <p className="text-sm text-muted">Updated once a day, at midnight. Your own points above are always up to date.</p>
    </Section>
  );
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
    <>
      <button
        type="button"
        // Not disabled, because that would drop keyboard focus.
        aria-disabled={busy}
        onClick={() => !busy && (waiting.length > 0 ? setAskFirst(true) : doSignOut())}
        className="orbit-btn orbit-btn-secondary"
      >
        Sign out
      </button>
      <Dialog
        open={askFirst}
        title="Sign out?"
        onClose={() => setAskFirst(false)}
        actions={
          <>
            <button type="button" onClick={() => setAskFirst(false)} className="orbit-btn orbit-btn-secondary">Cancel</button>
            <button
              type="button"
              onClick={() => {
                setAskFirst(false);
                doSignOut();
              }}
              className="orbit-btn orbit-btn-primary"
            >
              Sign out anyway
            </button>
          </>
        }
      >
        {/* A closed dialog stays in the page, so the message is only there while it is being asked. */}
        {askFirst && (
          <p>
            {plural(waiting.length, "report hasn't", "reports haven't")} been sent.{' '}
            {waiting.length === 1 ? 'It' : 'They'} will stay on this phone until you sign in again.
          </p>
        )}
      </Dialog>
      <ErrorMessage error={error} />
    </>
  );
}
