import { useState } from 'react';
import { BACKED_UP_AT, POINTS_PER_REPORT } from '@shared/rules';
import { useQuery } from '@tanstack/react-query';
import { PiCheckCircleFill } from 'react-icons/pi';
import { Link, Navigate } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { plural } from '@/lib/text';
import { formatDateTime } from '@/lib/time';
import { discardReport } from '@/reports/outbox';
import { useOutbox } from '@/reports/useReports';
import { earnedBadges } from '@/rewards/badges';
import Badges from '@/rewards/Badges.jsx'; // Without .jsx, Windows and Macs find badges.js instead
import { hasNews, reportsWithCounts, seenConfirmationsKey, toSeen } from '@/rewards/confirmations';
import LevelCard from '@/rewards/LevelCard';
import { rankFor } from '@/rewards/ranks';
import { useLastSeen } from '@/rewards/useLastSeen';
import { useRewards } from '@/rewards/useRewards';
import { useTransit } from '@/transit/useTransit';
import Dialog from '@/ui/Dialog';
import ErrorMessage, { Problem } from '@/ui/ErrorMessage';
import { focusHeading } from '@/ui/focusHeading';
import Page from '@/ui/Page';
import Reveal from '@/ui/Reveal';
import Section from '@/ui/Section';
import { Bone, RowBones, SectionBones } from '@/ui/Skeleton';

export default function DashboardPage() {
  const { account, isLoaded } = useAccount();
  const rewards = useRewards();
  useLeaderboard(Boolean(account)); // Starts the download while the skeleton is still showing

  if (isLoaded && !account) return <Navigate to="/login" replace />;

  return (
    <Page title="My account">
      <Reveal label="Loading your account…" page="dashboard" isReady={rewards !== null} skeleton={<AccountBones />}>
        {rewards && <Student key={rewards.account.user.id} {...rewards} />}
      </Reveal>
    </Page>
  );
}

/** The name, the level, the badges, the reports and the leaderboard. */
function AccountBones() {
  return (
    <>
      <div className="orbit-card">
        <Bone className="!h-5 w-2/5" />
        <Bone className="mt-2 w-3/5" />
      </div>
      <div className="orbit-card">
        <Bone className="w-20" />
        <Bone className="!h-7 w-2/5" />
        <Bone className="mt-8 w-full" />
        <Bone className="mt-4 w-1/2" />
      </div>
      <SectionBones><RowBones count={3} /></SectionBones>
      <SectionBones><RowBones count={3} lines={1} /></SectionBones>
      <SectionBones><RowBones count={5} lines={1} /></SectionBones>
    </>
  );
}

/** Everything about one student. Opening it is what marks their points, badges and confirmations as seen. */
function Student({ account, points, level, pointsToNextLevel }) {
  const { id, name, email, isAdmin } = account.user;
  const seen = useLastSeen(`seenRewards:${id}`, { points, badges: earnedBadges(account.badges) });
  if (seen === undefined) return null; // Only for the moment it takes to read it from the phone

  return (
    <>
      <div className="orbit-card flex flex-col gap-1">
        <p className="orbit-h2">{name}</p>
        <p className="text-muted">{email}</p>
      </div>
      <LevelCard points={points} level={level} pointsToNextLevel={pointsToNextLevel} seenPoints={seen?.points} />
      {account.badges && <Badges badges={account.badges} seen={seen?.badges} />}
      <SavedReports userId={id} />
      <RecentReports account={account} />
      <Leaderboard />
      <div className="flex flex-col gap-4 md:items-start">
        {isAdmin && <Link to="/admin" className="orbit-btn orbit-btn-secondary">Admin</Link>}
        <SignOut userId={id} />
        <DeleteAccount userId={id} />
      </div>
    </>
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

function RecentReports({ account }) {
  const seen = useLastSeen(seenConfirmationsKey(account.user.id), reportsWithCounts(account), toSeen);

  return (
    <Section title="Recent reports">
      {account.recent.length === 0 ? (
        <div className="orbit-card flex flex-col items-start gap-3">
          <p>You have not made any reports yet. Each one earns {POINTS_PER_REPORT} points.</p>
          <Link to="/report" className="orbit-btn orbit-btn-primary">Report a sighting</Link>
        </div>
      ) : (
        <ul className="orbit-list">
          {account.recent.map((report) => (
            <li key={report.id} className="orbit-row flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0">{report.plateNumber}, {report.stopName}, {formatDateTime(report.seenAt)}</p>
              <div className="flex flex-wrap gap-2 tabular-nums">
                {report.hidden ? <p className="orbit-badge">Hidden by an admin</p> : (
                  <>
                    <BackedUp {...report} seenCount={seen?.[report.id] ?? 0} isNew={hasNews(report, seen)} />
                    <p className="orbit-badge">+{report.points} points</p>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** What other students' confirmations did for a report: always the bonus, and the count only while it is news. Never who. */
function BackedUp({ bonus, confirmations, seenCount, isNew }) {
  const isNewBonus = isNew && seenCount < BACKED_UP_AT;
  return (
    <>
      {bonus > 0 && <Mark isNew={isNewBonus}>Backed up +{bonus}</Mark>}
      {isNew && !(bonus > 0 && isNewBonus) && <Mark isNew>Confirmed by {plural(confirmations, 'student')}</Mark>}
    </>
  );
}

function Mark({ isNew, children }) {
  if (!isNew) return <p className="orbit-badge">{children}</p>;
  return (
    <p className="orbit-badge-fresh orbit-points">
      <PiCheckCircleFill aria-hidden="true" className="h-4 w-4" />
      <span className="sr-only">New: </span>
      {children}
    </p>
  );
}

const useLeaderboard = (enabled = true) =>
  useQuery({ queryKey: queryKeys.leaderboard, queryFn: () => api('/leaderboard'), enabled });

function Leaderboard() {
  const { data, isError } = useLeaderboard();

  let body = null;
  if (isError && !data) body = <Empty>Connect to see the leaderboard.</Empty>;
  else if (data?.leaders.length === 0) body = <Empty>No points yet.</Empty>;
  else if (data) {
    body = (
      <ol className="orbit-list tabular-nums">
        {data.leaders.map((leader, index) => (
          <li key={index} className={`orbit-row flex justify-between gap-4 ${leader.isYou ? 'font-semibold' : ''}`}>
            <span className="min-w-0">
              {leader.rank}. {leader.name}
              {leader.isYou && ' (you)'}
            </span>
            <span className="shrink-0 text-right text-muted">
              {/* An API from before this version sends no level, but everyone's points. Only your own may show. */}
              {leader.level && `${rankFor(leader.level).name}, level ${leader.level}`}{' '}
              {leader.isYou && leader.points !== undefined && <span className="block">{plural(leader.points, 'point')}</span>}
            </span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <Section title="Top reporters">
      <Reveal label="Loading the leaderboard…" isReady={body !== null} skeleton={<RowBones count={5} lines={1} />}>{body}</Reveal>
      <p className="text-sm text-muted">Updated once a day, at midnight. Your points at the top of this page are always up to date.</p>
    </Section>
  );
}

function SignOut({ userId }) {
  const { signOut } = useAccount();
  const { waiting } = useOutbox(userId);
  const [askFirst, setAskFirst] = useState(false);
  // Counted when asking. The words must not change or go while the dialog is leaving.
  const [askedAbout, setAskedAbout] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  function ask() {
    setAskedAbout(waiting.length);
    setAskFirst(true);
  }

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
        onClick={() => !busy && (waiting.length > 0 ? ask() : doSignOut())}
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
        {askedAbout > 0 && (
          <p>
            {plural(askedAbout, "report hasn't", "reports haven't")} been sent.{' '}
            {askedAbout === 1 ? 'It' : 'They'} will stay on this phone until you sign in again.
          </p>
        )}
      </Dialog>
      <ErrorMessage error={error} />
    </>
  );
}

function DeleteAccount({ userId }) {
  const { deleteAccount } = useAccount();
  const [isAsking, setIsAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function doDelete() {
    setIsAsking(false);
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(userId);
    } catch (failure) {
      setError(failure.isTemporary ? new Error('You need a connection to delete your account.') : failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" aria-disabled={busy} onClick={() => !busy && setIsAsking(true)} className="orbit-btn orbit-btn-quiet">
        Delete my account
      </button>
      <Dialog
        open={isAsking}
        title="Delete your account?"
        onClose={() => setIsAsking(false)}
        actions={
          <>
            <button type="button" onClick={() => setIsAsking(false)} className="orbit-btn orbit-btn-secondary">Cancel</button>
            <button type="button" onClick={doDelete} className="orbit-btn orbit-btn-primary">Delete for good</button>
          </>
        }
      >
        <p>
          This erases your name, email, points and badges, your ratings of drivers, and any reports not sent yet.
          Sightings you already reported stay for other students, without your name or notes. It can't be undone.
        </p>
      </Dialog>
      <ErrorMessage error={error} />
    </>
  );
}
