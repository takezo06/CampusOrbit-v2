import { PiWarningCircleFill } from 'react-icons/pi';

/** The look of every problem. The icon matters in the dark theme, where the words are not coloured. */
export function Problem({ children, ...props }) {
  return (
    <p {...props} className="flex items-start gap-2 font-medium text-accent">
      <PiWarningCircleFill aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}

/** Says what went wrong, or nothing when error is empty. */
export default function ErrorMessage({ error }) {
  if (!error) return null;
  return <Problem role="alert">{error.message}</Problem>;
}
