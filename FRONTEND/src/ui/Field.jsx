import { useId } from 'react';
import { Problem } from './ErrorMessage';

/** A labelled form control. as is 'input', 'select' or 'textarea'; other props go to the control. */
export default function Field({ as: Control = 'input', label, problem, hint, wide = false, ...control }) {
  const id = useId();
  const problemId = `${id}-problem`;
  return (
    <div className={`flex flex-col gap-2 ${wide ? 'md:col-span-2' : ''}`}>
      <label htmlFor={id} className="font-semibold">{label}</label>
      <Control
        id={id}
        aria-invalid={problem ? 'true' : undefined}
        aria-describedby={problem ? problemId : undefined}
        className="orbit-input"
        // Browsers leave a tall text box partly behind the phone tab bar.
        onFocus={(event) => event.currentTarget.scrollIntoView?.({ block: 'nearest' })}
        {...control}
      />
      {problem && <Problem id={problemId}>{problem}</Problem>}
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}
