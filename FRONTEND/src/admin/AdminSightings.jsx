import { useId } from 'react';
import { formatDateTime } from '@/lib/time';
import { AdminRow } from './AdminList';
import HideableList, { HideButton } from './HideableList';

const LATE_AFTER_MS = 2 * 60_000;

export default function AdminSightings() {
  return (
    <HideableList
      list="sightings"
      title="Sightings"
      emptyText="No sightings have been reported yet."
      nameOf={(sighting) => `${sighting.plateNumber} sighting`}
      Row={SightingRow}
    />
  );
}

function SightingRow({ entry: sighting, busy, onToggle }) {
  const titleId = useId();
  const timeId = useId();
  return (
    <AdminRow
      actions={
        <HideButton hidden={sighting.hidden} busy={busy} describedBy={`${titleId} ${timeId}`} onToggle={onToggle} />
      }
    >
      <h3 id={titleId} tabIndex={-1} className="orbit-h3">
        {sighting.plateNumber} at {sighting.stopName ?? 'an unknown stop'}
      </h3>
      <p id={timeId} className="tabular-nums text-muted">Seen {formatDateTime(sighting.seenAt)}</p>
      {sighting.receivedAt - sighting.seenAt > LATE_AFTER_MS && (
        <p className="tabular-nums text-muted">Sent late, received {formatDateTime(sighting.receivedAt)}</p>
      )}
      {sighting.note && <p>{sighting.note}</p>}
      <p className="tabular-nums text-muted">
        {sighting.userId ? `${sighting.userName}, ${sighting.userEmail}` : 'No student (device)'} ·{' '}
        {sighting.confirmations} confirmed
      </p>
      {sighting.hidden && <p className="orbit-badge">Hidden from the public</p>}
    </AdminRow>
  );
}
