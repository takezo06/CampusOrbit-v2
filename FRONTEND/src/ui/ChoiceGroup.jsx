import { Fragment, useId } from 'react';
import { Problem } from './ErrorMessage';

/** Lets a long name such as "CHSS/Admin" wrap after its slash instead of in the middle of a word. */
const wrapAtSlash = (text) =>
  text.split('/').map((part, index) => <Fragment key={index}>{index > 0 && <>/<wbr /></>}{part}</Fragment>);

/**
 * Pick one option from a visible list of radio buttons.
 * options: [{ value, label, detail? }] with string values; value: the chosen one, or '' for none
 * onChange(value); problem: what is wrong with the choice; ref: given the first radio, to move focus there
 */
export default function ChoiceGroup({ label, options, value, onChange, problem, ref }) {
  const id = useId();
  const problemId = `${id}-problem`;
  return (
    <div
      role="radiogroup"
      aria-labelledby={id}
      aria-invalid={problem ? 'true' : undefined}
      aria-describedby={problem ? problemId : undefined}
      className="flex flex-col gap-2"
    >
      <p id={id} className="font-semibold">{label}</p>
      {problem && <Problem id={problemId}>{problem}</Problem>}
      {/* Two columns, or one when the screen is too narrow or the text too large for them. */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(max(8.5rem,40%),1fr))] gap-2">
        {options.map((option, index) => {
          const optionId = `${id}-${option.value}`;
          return (
            <label key={option.value} className="orbit-choice">
              <input
                ref={index === 0 ? ref : undefined}
                type="radio"
                name={id}
                value={option.value}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
                aria-labelledby={`${optionId}-label`}
                aria-describedby={option.detail ? `${optionId}-detail` : undefined}
              />
              <span className="min-w-0">
                <span id={`${optionId}-label`} className="block font-medium">{wrapAtSlash(option.label)}</span>
                {option.detail && <span id={`${optionId}-detail`} className="block text-sm text-muted">{option.detail}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
