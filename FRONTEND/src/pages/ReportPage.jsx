import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { useAccount } from '@/hooks/useAccount';
import { useOutbox, useReport } from '@/hooks/useReports';
import { useTransit } from '@/hooks/useTransit';
import { cooldownLeft } from '@/lib/outbox';

export default function ReportPage() {
  const { account, isLoaded } = useAccount();

  if (!isLoaded) {
    return (
      <section className="orbit-container py-8">
        <h1 className="orbit-h1">Report a sighting</h1>
      </section>
    );
  }
  if (!account) {
    return (
      <section className="orbit-container flex flex-col gap-8 py-8">
        <h1 className="orbit-h1">Report a sighting</h1>
        <div className="orbit-card flex max-w-xl flex-col gap-6">
          <p className="text-[#1e1e1e]">
            Sign in with your @up.edu.ph account to report a jeep you have seen. Your report is saved on this phone first,
            so it still sends if you lose signal.
          </p>
          <Link to="/login" className="orbit-btn-maroon self-start">Sign in to report</Link>
        </div>
      </section>
    );
  }
  return <ReportForm userId={account.user.id} />;
}

function formatCountdown(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function ReportForm({ userId }) {
  const { status, vehicles, stops } = useTransit();
  const report = useReport();
  const outbox = useOutbox();

  const [vehicleChoice, setVehicleChoice] = useState('');
  const [stopChoice, setStopChoice] = useState('');
  const [note, setNote] = useState('');
  const [problems, setProblems] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const vehicleField = useRef(null);
  const stopField = useRef(null);

  // The cooldown is read from saved data, so it also holds after a reload.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((count) => count + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const waitMs = useLiveQuery(() => cooldownLeft(userId), [userId, tick], 0);
  const cooling = waitMs > 0;

  // With only one vehicle on the route there is nothing to choose.
  const vehicleId = vehicleChoice || (vehicles.length === 1 ? String(vehicles[0].id) : '');

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;

    const found = {};
    if (!vehicleId) found.vehicle = 'Choose a vehicle.';
    if (!stopChoice) found.stop = 'Choose a stop.';
    setProblems(found);
    if (found.vehicle) return vehicleField.current.focus();
    if (found.stop) return stopField.current.focus();

    sending.current = true;
    setBusy(true);
    setResult(null);
    try {
      const outcome = await report({ userId, vehicleId: Number(vehicleId), stopId: Number(stopChoice), note });
      setResult(outcome);
      if (outcome !== 'rejected') {
        setVehicleChoice('');
        setStopChoice('');
        setNote('');
      }
    } catch (error) {
      setResult({ error: error.message });
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  if (status === 'loading') {
    return (
      <section className="orbit-container py-8">
        <h1 className="orbit-h1">Report a sighting</h1>
        <p className="mt-6 text-[#5f5c5c]">Loading...</p>
      </section>
    );
  }

  const rejectedReason = outbox.find((item) => item.userId === userId && item.state === 'rejected')?.reason;

  let message = '';
  if (result === 'sent') message = 'Thanks! Your sighting is live.';
  else if (result === 'saved') message = 'Saved on your phone. It will be sent when you have signal.';
  else if (result === 'rejected') message = `Not accepted: ${rejectedReason || 'the server did not accept this report.'}`;
  else if (result?.error) message = result.error;

  return (
    <section className="orbit-container flex flex-col gap-8 py-8">
      <h1 className="orbit-h1">Report a sighting</h1>

      <div className="orbit-card flex max-w-xl flex-col gap-6">
        {status === 'empty' ? (
          <p className="text-[#5f5c5c]">No sightings saved on this phone yet. Connect to the internet once to download them.</p>
        ) : vehicles.length === 0 ? (
          <p className="text-[#5f5c5c]">No vehicles are running in the pilot right now.</p>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <label htmlFor="report-vehicle" className="font-semibold text-[#1e1e1e]">Vehicle</label>
              <select
                id="report-vehicle"
                ref={vehicleField}
                value={vehicleId}
                onChange={(event) => {
                  setVehicleChoice(event.target.value);
                  setProblems((current) => ({ ...current, vehicle: undefined }));
                }}
                aria-invalid={problems.vehicle ? 'true' : undefined}
                aria-describedby={problems.vehicle ? 'report-vehicle-error' : undefined}
                className="orbit-input"
              >
                <option value="">Choose a vehicle</option>
                {vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.plateNumber} (body no. {vehicle.bodyNumber})
                  </option>
                ))}
              </select>
              {problems.vehicle && <p id="report-vehicle-error" className="text-[#840000]">{problems.vehicle}</p>}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="report-stop" className="font-semibold text-[#1e1e1e]">Stop</label>
              <select
                id="report-stop"
                ref={stopField}
                value={stopChoice}
                onChange={(event) => {
                  setStopChoice(event.target.value);
                  setProblems((current) => ({ ...current, stop: undefined }));
                }}
                aria-invalid={problems.stop ? 'true' : undefined}
                aria-describedby={problems.stop ? 'report-stop-error' : undefined}
                className="orbit-input"
              >
                <option value="">Choose a stop</option>
                {stops.map((stop) => (
                  <option key={stop.id} value={stop.id}>{stop.name}</option>
                ))}
              </select>
              {problems.stop && <p id="report-stop-error" className="text-[#840000]">{problems.stop}</p>}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="report-note" className="font-semibold text-[#1e1e1e]">Note (optional)</label>
              <textarea
                id="report-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={200}
                rows={3}
                className="orbit-input"
              />
              <p className="text-sm text-[#5f5c5c]">{note.length} of 200 characters</p>
            </div>

            <button
              type="submit"
              disabled={cooling || busy}
              className="orbit-btn-maroon self-start disabled:opacity-60"
            >
              {busy ? 'Sending...' : cooling ? `You can report again in ${formatCountdown(waitMs)}` : 'Report sighting'}
            </button>
          </form>
        )}

        <p role="status" className="break-words text-[#1e1e1e]">{message}</p>
      </div>
    </section>
  );
}
