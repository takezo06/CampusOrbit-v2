import { useEffect, useRef, useState } from 'react';
import { EMAIL_DOMAIN, NOTE_MAX } from '@shared/rules';
import { PiCheckCircleFill, PiClockFill, PiWarningCircleFill } from 'react-icons/pi';
import { Link } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import TransitGate from '@/transit/TransitGate';
import { useTransit } from '@/transit/useTransit';
import ChoiceGroup from '@/ui/ChoiceGroup';
import Field from '@/ui/Field';
import Page from '@/ui/Page';
import { useCooldown, useReport } from './useReports';

export default function ReportPage() {
  const { account, isLoaded } = useAccount();

  return (
    <Page title="Report a sighting" narrow>
      {isLoaded &&
        (account ? (
          <ReportForm userId={account.user.id} />
        ) : (
          <div className="orbit-card flex flex-col gap-4">
            <p>
              Sign in with your @{EMAIL_DOMAIN} account to report a jeep you have seen. Your report is saved on this phone
              first, so it still sends if you lose signal.
            </p>
            <Link to="/login" className="orbit-btn orbit-btn-primary md:self-start">Sign in to report</Link>
          </div>
        ))}
    </Page>
  );
}

function formatCountdown(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const OUTCOMES = {
  sent: { message: () => 'Thanks! Your sighting is live.', Icon: PiCheckCircleFill, tone: 'text-fresh' },
  saved: { message: () => 'Saved on your phone. It will be sent when you have signal.', Icon: PiClockFill, tone: 'text-muted' },
  rejected: { message: (reason) => `Not accepted: ${reason}`, Icon: PiWarningCircleFill, tone: 'text-accent' },
  failed: { message: (reason) => reason, Icon: PiWarningCircleFill, tone: 'text-accent' },
};

/** The result of the last report. Always on the page, so that screen readers announce what appears in it. */
function Outcome({ outcome }) {
  const message = useRef(null);
  // Sending disables the button, which drops keyboard focus. Moving here keeps the student's place
  // and scrolls the result into view above the phone tab bar.
  useEffect(() => {
    if (outcome) message.current.focus();
  }, [outcome]);

  const shown = outcome && OUTCOMES[outcome.status];
  return (
    <p
      ref={message}
      role="status"
      tabIndex={-1}
      className={shown ? 'orbit-card flex items-start gap-3 text-lg font-semibold' : 'sr-only'}
    >
      {shown && (
        <>
          <shown.Icon aria-hidden="true" className={`h-7 w-7 shrink-0 ${shown.tone}`} />
          <span className="min-w-0">{shown.message(outcome.reason)}</span>
        </>
      )}
    </p>
  );
}

function ReportForm({ userId }) {
  const { vehicles, stops } = useTransit();
  const report = useReport();
  const waitMs = useCooldown(userId);
  const cooling = waitMs > 0;

  const [vehicleChoice, setVehicleChoice] = useState('');
  const [stopChoice, setStopChoice] = useState('');
  const [note, setNote] = useState('');
  const [problems, setProblems] = useState({});
  const [outcome, setOutcome] = useState(null);
  const [busy, setBusy] = useState(false);
  const vehicleField = useRef(null);
  const stopField = useRef(null);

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

    setBusy(true);
    setOutcome(null);
    try {
      const result = await report({ userId, vehicleId: Number(vehicleId), stopId: Number(stopId), note });
      setOutcome(result);
      if (result.status !== 'rejected') {
        setVehicleChoice('');
        setStopChoice('');
        setNote('');
      }
    } catch (error) {
      setOutcome({ status: 'failed', reason: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Only the fields are inside the gate, so a note and the last result survive the list becoming empty. */}
      <TransitGate>
        {() => (
          <form onSubmit={submit} noValidate className="orbit-card flex flex-col gap-6">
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

            <button type="submit" disabled={cooling || busy} className="orbit-btn orbit-btn-primary tabular-nums md:self-start">
              {busy ? 'Sending…' : cooling ? `You can report again in ${formatCountdown(waitMs)}` : 'Report sighting'}
            </button>
          </form>
        )}
      </TransitGate>

      <Outcome outcome={outcome} />
    </div>
  );
}
