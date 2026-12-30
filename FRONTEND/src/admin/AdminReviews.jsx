import { useId } from 'react';
import { DRIVER_TAGS, MAX_STARS } from '@shared/rules';
import Stars from '@/drivers/Stars';
import { formatFullDateTime } from '@/lib/time';
import { AdminRow } from './AdminList';
import HideableList, { HideButton } from './HideableList';

const TAG_LABELS = Object.fromEntries(DRIVER_TAGS.map(({ id, label }) => [id, label]));

export default function AdminReviews() {
  return (
    <HideableList
      list="reviews"
      title="Reviews"
      emptyText="No drivers have been rated yet."
      nameOf={(review) => `Review of ${review.nickname} by ${review.userName}`}
      Row={ReviewRow}
    />
  );
}

function ReviewRow({ entry: review, busy, onToggle }) {
  const titleId = useId();
  const plateId = useId();
  const studentId = useId();
  return (
    <AdminRow
      actions={
        <HideButton
          hidden={review.hidden}
          busy={busy}
          describedBy={`${titleId} ${plateId} ${studentId}`}
          onToggle={onToggle}
        />
      }
    >
      <h3 id={titleId} tabIndex={-1} className="orbit-h3">{review.nickname}</h3>
      <p id={plateId} className="tabular-nums text-muted">{review.plateNumber}</p>
      <p className="flex flex-wrap items-center gap-x-2">
        <Stars value={review.stars} />
        <span className="tabular-nums">{review.stars} out of {MAX_STARS} stars</span>
      </p>
      {review.tags.length > 0 && (
        <ul aria-label="Tags" className="flex flex-wrap gap-1">
          {review.tags.map((tag) => <li key={tag} className="orbit-badge">{TAG_LABELS[tag] ?? tag}</li>)}
        </ul>
      )}
      {review.comment && <p>{review.comment}</p>}
      <p className="tabular-nums text-muted">Last changed {formatFullDateTime(review.updatedAt)}</p>
      <p id={studentId} className="text-muted">{review.userName}, {review.userEmail}</p>
      {review.hidden && <p className="orbit-badge">Hidden from the public</p>}
    </AdminRow>
  );
}
