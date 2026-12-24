/** Says what went wrong, or nothing when error is empty. */
export default function ErrorMessage({ error }) {
  if (!error) return null;
  return <p role="alert" className="break-words text-maroon">{error.message}</p>;
}
