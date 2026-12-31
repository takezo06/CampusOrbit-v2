import { useEffect, useRef, useState } from 'react';
import { DRIVER_TAGS, MAX_STARS } from '@shared/rules';
import { PiStarFill } from 'react-icons/pi';
import { Link, useParams } from 'react-router-dom';
import { plural } from '@/lib/text';
import { formatAge } from '@/lib/time';
import { Problem } from '@/ui/ErrorMessage';
import { focusHeading } from '@/ui/focusHeading';
import Page from '@/ui/Page';
import Section from '@/ui/Section';
import Skeleton, { Bone, SkeletonRows } from '@/ui/Skeleton';
import DriverPhoto from './DriverPhoto';
import RatingDialog from './RatingDialog';
import { formatAverage } from './formatAverage';
import Stars from './Stars';
import { useDriver, useReviews } from './useDriver';

const month = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const formatMonth = (yearAndMonth) => month.format(new Date(`${yearAndMonth}-01T00:00:00Z`));
const TAG_LABELS = Object.fromEntries(DRIVER_TAGS.map(({ id, label }) => [id, label]));
const labelsOf = (ids) => ids.map((id) => TAG_LABELS[id]).filter(Boolean); // A newer server may know more tags

export default function DriverPage() {
  const { id } = useParams();
  // The key starts afresh for another driver, for example with a dialog that was filled in.
  return <Driver key={id} id={id} />;
}

/** The page changes when the driver arrives, which takes the focused heading away. Then the new heading gets the focus. */
function Driver({ id }) {
  const driver = useDriver(id);
  const hadFocus = useRef(false);

  useEffect(() => {
    if (hadFocus.current && document.activeElement === document.body) focusHeading();
  }, [driver.status]);

  return (
    <div onFocus={() => {
      hadFocus.current = true;
    }}>
      <Content id={id} {...driver} />
    </div>
  );
}

function Content({ id, status, refetch, ...known }) {
  if (status === 'missing') {
    return (
      <Page title="Driver not found" intro="This driver is not listed any more.">
        <Link className="orbit-btn orbit-btn-primary self-start" to="/">See the latest sightings</Link>
      </Page>
    );
  }
  if (status === 'loading') {
    return <Page title="Driver"><SkeletonRows label="Loading the driver…" /></Page>;
  }
  if (status === 'failed') {
    return (
      <Page title="Driver" intro="This driver could not be loaded. Check your connection.">
        <button type="button" onClick={() => refetch()} className="orbit-btn orbit-btn-primary self-start">Try again</button>
      </Page>
    );
  }
  return <Profile id={id} refetch={refetch} {...known} />;
}

/** On phones one column, with the photo from edge to edge. From md the card stays in place while the reviews scroll. */
function Profile({ id, driver, vehicle, latest, stopName, now, details, problem, refetch, account, isAccountLoaded }) {
  const [isRating, setIsRating] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.title = `${driver.nickname} · CampusOrbit`;
  }, [driver.nickname]);

  return (
    <div className="orbit-profile">
      <div aria-hidden="true" className="orbit-profile-backdrop orbit-maroon">
        {driver.photoUrl && <DriverPhoto src={driver.photoUrl} className="w-full" />}
      </div>

      <div className="orbit-container orbit-profile-columns">
        <header className="orbit-profile-card orbit-maroon">
          <div className="orbit-profile-photo"><DriverPhoto src={driver.photoUrl} className="w-full" /></div>
          <div className="orbit-profile-text">
            {/* tabIndex lets the app move focus here when the page changes. */}
            <h1 tabIndex={-1} className="orbit-hero [overflow-wrap:anywhere]">{driver.nickname}</h1>
            <p className="font-semibold tabular-nums"><span translate="no">{vehicle.plateNumber}</span>, body no. {vehicle.bodyNumber}</p>
            {latest && <p>Last seen at {stopName(latest.stopId)}, {formatAge(now - latest.seenAt)}</p>}
            <div className="flex flex-col gap-2 pt-3">
              {isAccountLoaded && (
                <RateButton driver={driver} account={account} details={details} problem={problem} onRate={() => {
                  setNotice('');
                  setIsRating(true);
                }} />
              )}
              <p role="status" className="font-semibold empty:hidden">{notice}</p>
            </div>
          </div>
        </header>

        <div className="orbit-enter flex min-w-0 flex-col gap-6 md:gap-8">
          <Ratings driver={driver} details={details} problem={problem} onRetry={refetch} />
          <Reviews id={id} mineId={details?.mine?.id} />
        </div>
      </div>

      {account && details && (
        <RatingDialog
          key={account.user.id} // On a shared phone, the next student starts with an empty form
          open={isRating}
          driver={driver}
          userId={account.user.id}
          mine={details.mine}
          onClose={() => setIsRating(false)}
          onSaved={() => {
            setIsRating(false);
            setNotice('Your rating is saved. Thank you!');
          }}
        />
      )}
    </div>
  );
}

const onMaroon = 'orbit-btn bg-white text-maroon hover:bg-white/90';

function RateButton({ driver, account, details, problem, onRate }) {
  if (!account) return <Link to={`/signup?from=driver-${driver.id}`} className={onMaroon}>Sign up to rate</Link>;
  // Without the details nobody knows yet whether this student has a rating, and it must not be replaced unseen.
  if (!details && problem) return <p>You need a connection to rate {driver.nickname}.</p>;
  return (
    <button type="button" aria-disabled={!details} onClick={() => details && onRate()} className={onMaroon}>
      {details?.mine ? 'Change your rating' : `Rate ${driver.nickname}`}
    </button>
  );
}

function Ratings({ driver, details, problem, onRetry }) {
  const { average, ratingCount } = driver;
  return (
    <Section title="Ratings">
      <div className="orbit-card flex flex-col gap-5">
        {ratingCount === 0 ? (
          <p>No ratings yet. {driver.nickname} could use the first one.</p>
        ) : (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
            <div className="flex items-center gap-4 sm:flex-col sm:gap-1">
              <p className="orbit-profile-average">{formatAverage(average)}<span className="sr-only"> out of 5</span></p>
              <div className="flex flex-col gap-1 sm:items-center">
                <Stars value={average} className="text-xl" />
                <p className="tabular-nums text-muted">{plural(ratingCount, 'rating')}</p>
              </div>
            </div>
            {details && <Spread stars={details.stars} />}
          </div>
        )}
        {details?.tags.length > 0 && (
          <ul aria-label="What students liked" className="flex list-none flex-wrap gap-2 p-0">
            {details.tags.filter(({ id }) => TAG_LABELS[id]).map(({ id, count }) => (
              <li key={id} className="orbit-badge !px-3 !py-1.5 !text-sm">{TAG_LABELS[id]} <span className="text-ink">{count}</span></li>
            ))}
          </ul>
        )}
        {!details && !problem && ratingCount > 0 && <Skeleton label="Loading ratings…"><Bone className="w-full" /><Bone className="w-4/5" /></Skeleton>}
        {!details && problem === 'offline' && <p className="text-muted">The rest will load when you’re back online.</p>}
        {!details && problem === 'failed' && <Retry onRetry={onRetry}>The rest could not be loaded.</Retry>}
      </div>
    </Section>
  );
}

/** How many gave each number of stars. The longest bar is the most common one. */
function Spread({ stars }) {
  const most = Math.max(1, ...stars.map(({ count }) => count));
  return (
    <ul className="flex min-w-0 flex-1 list-none flex-col gap-1 p-0">
      {stars.map((row) => (
        <li key={row.stars} className="flex items-center gap-2 tabular-nums">
          <span className="sr-only">{plural(row.stars, 'star')}: {row.count}</span>
          <span aria-hidden="true" className="flex w-8 shrink-0 items-center gap-1 text-muted">{row.stars}<PiStarFill className="h-3.5 w-3.5" /></span>
          <span aria-hidden="true" className="orbit-spread"><span style={{ width: `${(row.count / most) * 100}%` }} /></span>
          <span aria-hidden="true" className="w-8 shrink-0 text-right text-muted">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}

function Reviews({ id, mineId }) {
  const { reviews, error, isPaused, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useReviews(id);
  const list = useRef(null);
  const button = useRef(null);
  // How many were listed when Show more was pressed.
  const countBefore = useRef(null);
  const count = reviews?.length;

  // Show more moves down or disappears, so continue from the first new review. Not if the reader has moved on.
  useEffect(() => {
    if (countBefore.current === null || !(count > countBefore.current)) return;
    if ([button.current, document.body].includes(document.activeElement)) {
      list.current.children[countBefore.current].focus({ preventScroll: true });
    }
    countBefore.current = null;
  }, [count]);

  const showMore = () => {
    if (isFetchingNextPage) return;
    countBefore.current = count;
    fetchNextPage();
  };

  return (
    <Section title="Reviews">
      {!reviews && isPaused && <p className="orbit-card text-muted">Reviews will load when you’re back online.</p>}
      {!reviews && !isPaused && !error && <SkeletonRows label="Loading reviews…" count={3} />}
      {!reviews && !isPaused && error && <div className="orbit-card"><Retry onRetry={refetch}>Reviews could not be loaded.</Retry></div>}
      {count === 0 && <p className="orbit-card text-muted">No reviews yet.</p>}
      {count > 0 && (
        <ul ref={list} className="orbit-list orbit-appear">
          {reviews.map((review) => <Review key={review.id} review={review} isMine={review.id === mineId} />)}
        </ul>
      )}
      {hasNextPage && (
        <button
          ref={button}
          type="button"
          onClick={showMore}
          // Not disabled, because that would drop keyboard focus.
          aria-disabled={isFetchingNextPage}
          className="orbit-btn orbit-btn-secondary sm:self-start"
        >
          {isFetchingNextPage ? 'Loading…' : 'Show more'}
        </button>
      )}
      {reviews && error && <Problem role="alert">More reviews could not be loaded.</Problem>}
    </Section>
  );
}

function Review({ review: { stars, tags, comment, month: writtenIn }, isMine }) {
  const labels = labelsOf(tags);
  return (
    // tabIndex lets Show more move focus here.
    <li tabIndex={-1} className="orbit-row flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-2">
          <Stars value={stars} className="text-lg" />
          <span className="sr-only">{stars} out of {MAX_STARS} stars</span>
          {isMine && <span className="orbit-badge">Your review</span>}
        </span>
        <span className="text-sm text-muted">{formatMonth(writtenIn)}</span>
      </div>
      {comment && <p className="whitespace-pre-line [overflow-wrap:anywhere]">{comment}</p>}
      {labels.length > 0 && <p className="text-sm text-muted">{labels.join(', ')}</p>}
    </li>
  );
}

function Retry({ onRetry, children }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Problem role="alert">{children}</Problem>
      <button type="button" onClick={() => onRetry()} className="orbit-btn orbit-btn-secondary">Try again</button>
    </div>
  );
}
