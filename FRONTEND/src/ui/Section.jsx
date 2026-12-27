import { useId } from 'react';

/** Part of a page, labelled by its heading. */
export default function Section({ title, children }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="orbit-h2">{title}</h2>
      {children}
    </section>
  );
}
