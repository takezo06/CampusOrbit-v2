/** Tells screen readers the result of a search or change. Keep it mounted: only changes are read out. */
export default function Announcement({ message }) {
  return <p role="status" className="sr-only">{message}</p>;
}
