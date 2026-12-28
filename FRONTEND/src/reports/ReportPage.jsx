import { useRef, useState } from 'react';
import { EMAIL_DOMAIN, NOTE_MAX } from '@shared/rules';
import { Link } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import TransitGate from '@/transit/TransitGate';
import { useTransit } from '@/transit/useTransit';
import Field from '@/ui/Field';
import Page from '@/ui/Page';
import { useCooldown, useReport } from './useReports';

export default function ReportPage() {
  const { account, isLoaded } = useAccount();

  return (
    <Page title="Report a sighting">
      {isLoaded && (
        <div className="orbit-card flex max-w-xl flex-col gap-6">
          {account ? (
            <ReportForm userId={account.user.id} />
          ) : (
            <>
              <p>
                Sign in with your @{EMAIL_DOMAIN} account to report a jeep you have seen. Your report is saved on this phone
                first, so it still sends if you lose signal.
              </p>
              <Link to="/login" className="orbit-btn-maroon self-start">Sign in to report</Link>
            </>
          )}
        </div>
      )}
    </Page>
  );
}

function formatCountdown(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const MESSAGES = {
  sent: () => 'Thanks! Your sighting is live.',
  saved: () => 'Saved on your phone. It will be sent when you have signal.',
  rejected: (reason) => `Not accepted: ${reason}`,
  failed: (reason) => reason,
};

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

  // With only one vehicle on the route there is nothing to choose.
  const vehicleId = vehicleChoice || (vehicles.length === 1 ? String(vehicles[0].id) : '');

  async function submit(event) {
    event.preventDefault();

    const found = {};
    if (!vehicleId) found.vehicle = 'Choose a vehicle.';
    if (!stopChoice) found.stop = 'Choose a stop.';
    setProblems(found);
    if (found.vehicle) return vehicleField.current.focus();
    if (found.stop) return stopField.current.focus();

    setBusy(true);
    setOutcome(null);
    try {
      const result = await report({ userId, vehicleId: Number(vehicleId), stopId: Number(stopChoice), note });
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
    <>
      {/* Only the fields are inside the gate, so a note and the last result survive the list becoming empty. */}
      <TransitGate>
        {() => (
          <form onSubmit={submit} noValidate className="flex flex-col gap-6">
            <Field
              as="select"
              label="Vehicle"
              ref={vehicleField}
              value={vehicleId}
              onChange={(event) => {
                setVehicleChoice(event.target.value);
                setProblems((current) => ({ ...current, vehicle: undefined }));
              }}
              problem={problems.vehicle}
            >
              <option value="">Choose a vehicle</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.plateNumber} (body no. {vehicle.bodyNumber})
                </option>
              ))}
            </Field>

            <Field
              as="select"
              label="Stop"
              ref={stopField}
              value={stopChoice}
              onChange={(event) => {
                setStopChoice(event.target.value);
                setProblems((current) => ({ ...current, stop: undefined }));
              }}
              problem={problems.stop}
            >
              <option value="">Choose a stop</option>
              {stops.map((stop) => (
                <option key={stop.id} value={stop.id}>{stop.name}</option>
              ))}
            </Field>

            <Field
              as="textarea"
              label="Note (optional)"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={NOTE_MAX}
              rows={3}
              hint={`${note.length} of ${NOTE_MAX} characters`}
            />

            <button type="submit" disabled={cooling || busy} className="orbit-btn-maroon self-start">
              {busy ? 'Sending...' : cooling ? `You can report again in ${formatCountdown(waitMs)}` : 'Report sighting'}
            </button>
          </form>
        )}
      </TransitGate>

      <p role="status" className="break-words">{outcome && MESSAGES[outcome.status](outcome.reason)}</p>
    </>
  );
}
