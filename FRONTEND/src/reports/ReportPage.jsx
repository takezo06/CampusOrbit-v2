import { useEffect, useRef, useState } from 'react';
import { COOLDOWN_MS, EMAIL_DOMAIN, NOTE_MAX } from '@shared/rules';
import { Link, useSearchParams } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { useNow } from '@/lib/useNow';
import AgeBadge from '@/transit/AgeBadge';
import TransitGate from '@/transit/TransitGate';
import { useTransit } from '@/transit/useTransit';
import ChoiceGroup from '@/ui/ChoiceGroup';
import ErrorMessage from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import Jeep from '@/ui/Jeep';
import { prefersReducedMotion } from '@/ui/motion';
import Page from '@/ui/Page';
import Reveal from '@/ui/Reveal';
import { Bone } from '@/ui/Skeleton';
import { report, useCooldown } from './useReports';

export default function ReportPage() {
  const { account, isLoaded } = useAccount();
  const isPractice = useSearchParams()[0].has('practice') && !account;
  const isInvite = isLoaded && !account && !isPractice;
  const { status } = useTransit();

  return (
    <Page title={isLoaded && isPractice ? 'Practice report' : 'Report a sighting'} narrow>
      <Reveal
        label="Loading the form…"
        page="report"
        isReady={isInvite || (isLoaded && status !== 'loading')}
        skeleton={isInvite ? <InviteBones /> : <FormBones />}
      >
        {account && <StudentReport userId={account.user.id} />}
        {isPractice && <PracticeReport />}
        {isInvite && <GuestInvite />}
      </Reveal>
    </Page>
  );
}

function GuestInvite() {
  return (
    <div className="orbit-card flex flex-col gap-4">
      <p>
        Sign up with your @{EMAIL_DOMAIN} account to report a jeep you have seen. Your report is saved on this phone
        first, so it still sends if you lose signal.
      </p>
      <div className="flex flex-col gap-2 md:flex-row">
        <Link to="/signup?from=report" className="orbit-btn orbit-btn-primary">Sign up to report</Link>
        <Link to="/report?practice=1" className="orbit-btn orbit-btn-secondary">Practise first</Link>
      </div>
    </div>
  );
}

function StudentReport({ userId }) {
  const waitMs = useCooldown(userId);
  return <ReportForm onReport={(details) => report({ userId, ...details })} submitLabel="Report sighting" waitMs={waitMs} />;
}

/** The real form for guests, but the report only stays on this page. Nothing is saved or sent. */
function PracticeReport() {
  const [practised, setPractised] = useState(null);

  if (practised) return <PracticeResult {...practised} onAgain={() => setPractised(null)} />;
  return (
    <>
      <p className="orbit-card font-semibold">This is practice. Nothing is saved or sent.</p>
      <ReportForm onReport={(details) => setPractised({ ...details, seenAt: Date.now() })} submitLabel="Send practice report" />
      <Link to="/signup" className="orbit-btn orbit-btn-quiet self-start">Skip to sign up</Link>
    </>
  );
}

/** Shows the practice report as others would see it on Home. */
function PracticeResult({ vehicleId, stopId, note, seenAt, onAgain }) {
  const { stopName, plateNumber } = useTransit();
  const now = useNow(15_000);
  const heading = useRef(null);

  // The form that had the focus is gone.
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 ref={heading} tabIndex={-1} className="orbit-h2">That’s all it takes</h2>
        <p className="text-muted">If this were real, everyone would now see this on Home:</p>
      </div>
      <div className="orbit-card flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="orbit-stop">{stopName(stopId)}</p>
          <AgeBadge seenAt={seenAt} now={Math.max(now, seenAt)} />
        </div>
        <p className="tabular-nums text-muted">{plateNumber(vehicleId)}</p>
        {note.trim() && <p className="break-words">{note}</p>}
      </div>
      <div className="flex flex-col gap-2 md:flex-row">
        <Link to="/signup" className="orbit-btn orbit-btn-primary">Sign up to report for real</Link>
        <button type="button" onClick={onAgain} className="orbit-btn orbit-btn-secondary">Practise again</button>
      </div>
    </>
  );
}

function formatCountdown(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * onReport({ vehicleId, stopId, note }) may throw, and the form then shows why and keeps its answers.
 * waitMs: how long until this student can report again
 */
function ReportForm({ onReport, submitLabel, waitMs = 0 }) {
  const { vehicles, stops } = useTransit();

  const [vehicleChoice, setVehicleChoice] = useState('');
  const [stopChoice, setStopChoice] = useState('');
  const [note, setNote] = useState('');
  const [problems, setProblems] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const vehicleField = useRef(null);
  const stopField = useRef(null);
  const sendButton = useRef(null);

  // A choice that has since left the list shows as nothing chosen, so it must not be sent.
  const listed = (list, choice) => (list.some((item) => String(item.id) === choice) ? choice : '');
  // With only one vehicle on the route there is nothing to choose.
  const vehicleId = vehicles.length === 1 ? String(vehicles[0].id) : listed(vehicles, vehicleChoice);
  const stopId = listed(stops, stopChoice);

  async function submit(event) {
    event.preventDefault();

    const found = {};
    if (!vehicleId) found.vehicle = 'Choose a vehicle.';
    if (!stopId) found.stop = 'Choose a stop.';
    setProblems(found);
    if (found.vehicle) return vehicleField.current.focus();
    if (found.stop) return stopField.current.focus();

    // ReportPill is about to cover the end of the screen. rewards.css says how much room it needs.
    sendButton.current.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    setBusy(true);
    setError(null);
    setSentCount((count) => count + 1);
    try {
      await onReport({ vehicleId: Number(vehicleId), stopId: Number(stopId), note });
      setVehicleChoice('');
      setStopChoice('');
      setNote('');
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="orbit-enter flex flex-col gap-4">
      {/* Only the fields are inside the gate, so a note survives the list becoming empty. */}
      <TransitGate label="Loading the form…" skeleton={<FormBones />}>
        {() => (
          <form onSubmit={submit} noValidate className="orbit-card flex flex-col gap-6">
            <div data-tour="report">
              <ChoiceGroup
                label="Vehicle"
                ref={vehicleField}
                options={vehicles.map((vehicle) => ({
                  value: String(vehicle.id),
                  label: vehicle.plateNumber,
                  detail: `Body no. ${vehicle.bodyNumber}`,
                }))}
                value={vehicleId}
                onChange={(value) => {
                  setVehicleChoice(value);
                  setProblems((current) => ({ ...current, vehicle: undefined }));
                }}
                problem={problems.vehicle}
              />
            </div>

            <ChoiceGroup
              label="Stop"
              ref={stopField}
              options={stops.map((stop) => ({ value: String(stop.id), label: stop.name }))}
              value={stopId}
              onChange={(value) => {
                setStopChoice(value);
                setProblems((current) => ({ ...current, stop: undefined }));
              }}
              problem={problems.stop}
            />

            <Field
              as="textarea"
              label="Note (optional)"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={NOTE_MAX}
              rows={3}
              hint={`${note.length} of ${NOTE_MAX} characters`}
            />

            <button ref={sendButton} type="submit" disabled={waitMs > 0 || busy} className="orbit-send orbit-btn orbit-btn-primary tabular-nums md:self-start">
              {(waitMs > 0 || busy) && <SendScene key={sentCount} label={submitLabel} waitMs={waitMs} isDriving={sentCount > 0} />}
              <span className="relative">{waitMs > 0 ? `You can report again in ${formatCountdown(waitMs)}` : submitLabel}</span>
            </button>
          </form>
        )}
      </TransitGate>

      <ErrorMessage error={error} />
    </div>
  );
}

/** The two groups of choices, in the same columns as ChoiceGroup, the note and the button. */
function FormBones() {
  return (
    <div className="orbit-card flex flex-col gap-6">
      {[2, 6].map((count) => (
        <div key={count} className="flex flex-col gap-2">
          <Bone className="w-20" />
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: count }, (_, index) => <Bone key={index} className="!my-0 !h-12 !rounded-xl" />)}
          </div>
        </div>
      ))}
      <div className="flex flex-col gap-2">
        <Bone className="w-32" />
        <Bone className="!my-0 !h-24 !rounded-xl" />
      </div>
      <Bone className="!my-0 !h-12 !rounded-full md:w-40" />
    </div>
  );
}

/** What guests see instead of the form. */
function InviteBones() {
  return (
    <div className="orbit-card flex flex-col gap-4">
      <div>
        <Bone className="w-full" />
        <Bone className="mt-2 w-11/12" />
        <Bone className="mt-2 w-3/5" />
      </div>
      <div className="flex flex-col gap-2 md:flex-row">
        <Bone className="!my-0 !h-12 !rounded-full md:w-40" />
        <Bone className="!my-0 !h-12 !rounded-full md:w-32" />
      </div>
    </div>
  );
}

/**
 * Inside the button while it cannot be used. The jeep drives off with the old look of the button and leaves the
 * wait behind it, which then fills up. A page that is opened during the wait has only the filling.
 */
function SendScene({ label, waitMs, isDriving }) {
  return (
    <span aria-hidden="true" className="orbit-send-scene">
      <span className="orbit-send-wait" style={{ transform: `scaleX(${waitMs > 0 ? 1 - waitMs / COOLDOWN_MS : 0})` }} />
      {isDriving && (
        <>
          <span className="orbit-send-label">{label}</span>
          <span className="orbit-send-jeep"><Jeep className="w-full" /></span>
        </>
      )}
    </span>
  );
}
