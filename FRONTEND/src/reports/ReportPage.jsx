import { useRef, useState } from 'react';
import { EMAIL_DOMAIN, NOTE_MAX } from '@shared/rules';
import { Link } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import TransitGate from '@/transit/TransitGate';
import { useTransit } from '@/transit/useTransit';
import ChoiceGroup from '@/ui/ChoiceGroup';
import ErrorMessage from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import Page from '@/ui/Page';
import { report, useCooldown } from './useReports';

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

function ReportForm({ userId }) {
  const { vehicles, stops } = useTransit();
  const waitMs = useCooldown(userId);
  const cooling = waitMs > 0;

  const [vehicleChoice, setVehicleChoice] = useState('');
  const [stopChoice, setStopChoice] = useState('');
  const [note, setNote] = useState('');
  const [problems, setProblems] = useState({});
  const [error, setError] = useState(null);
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
    setError(null);
    try {
      await report({ userId, vehicleId: Number(vehicleId), stopId: Number(stopId), note });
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
    <div className="flex flex-col gap-4">
      {/* Only the fields are inside the gate, so a note survives the list becoming empty. */}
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
              {cooling ? `You can report again in ${formatCountdown(waitMs)}` : 'Report sighting'}
            </button>
          </form>
        )}
      </TransitGate>

      <ErrorMessage error={error} />
    </div>
  );
}
