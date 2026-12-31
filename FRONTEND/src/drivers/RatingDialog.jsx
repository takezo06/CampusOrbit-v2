import { useId, useState } from 'react';
import { COMMENT_MAX, DRIVER_TAGS, MAX_STARS } from '@shared/rules';
import { PiStar, PiStarFill } from 'react-icons/pi';
import { plural } from '@/lib/text';
import Dialog from '@/ui/Dialog';
import ErrorMessage, { Problem } from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import { buzz } from '@/ui/haptics';
import { useRate } from './useDriver';

const WORDS = ['Bad', 'Poor', 'Okay', 'Good', 'Great'];
const EMPTY = { stars: 0, tags: [], comment: '' };

/**
 * Rates a driver, or changes the student's own rating. Keep it mounted and change open.
 * mine: the rating to change, or null; onSaved() is called once the server has it
 */
export default function RatingDialog({ open, driver, userId, mine, onClose, onSaved }) {
  const formId = useId();
  const rate = useRate(String(driver.id), userId);
  // What was filled in and not sent yet. It outlasts closing the dialog, so a slip does not lose a comment.
  const [draft, setDraft] = useState(null);
  const [isMissingStars, setIsMissingStars] = useState(false);
  const { stars, tags, comment } = draft ?? mine ?? EMPTY;
  const change = (part) => setDraft({ stars, tags, comment, ...part });

  function submit(event) {
    event.preventDefault();
    if (rate.isPending) return;
    if (stars === 0) {
      setIsMissingStars(true);
      event.currentTarget.querySelector('input').focus();
      return;
    }
    rate.mutate({ stars, tags, comment }, {
      onSuccess: () => {
        buzz('tap');
        setDraft(null);
        onSaved();
      },
    });
  }

  function close() {
    if (!rate.isPending) rate.reset();
    setIsMissingStars(false);
    onClose();
  }

  return (
    <Dialog
      open={open}
      title={mine ? `Your rating for ${driver.nickname}` : `Rate ${driver.nickname}`}
      onClose={close}
      actions={
        <>
          <button type="button" onClick={close} className="orbit-btn orbit-btn-secondary">Cancel</button>
          <button type="submit" form={formId} aria-disabled={rate.isPending} className="orbit-btn orbit-btn-primary">
            {rate.isPending ? 'Sending…' : mine ? 'Save changes' : 'Send rating'}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <StarChoice
          value={stars}
          problem={isMissingStars && stars === 0 && 'Choose how many stars.'}
          onChange={(value) => change({ stars: value })}
        />

        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 font-semibold">What was good? (optional)</legend>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(max(8.5rem,40%),1fr))] gap-2">
            {DRIVER_TAGS.map(({ id, label }) => (
              <label key={id} className="orbit-choice">
                <input
                  type="checkbox"
                  className="!rounded-md"
                  checked={tags.includes(id)}
                  onChange={(event) => change({ tags: event.target.checked ? [...tags, id] : tags.filter((tag) => tag !== id) })}
                />
                <span className="min-w-0 font-medium">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field
          as="textarea"
          label="Comment (optional)"
          value={comment}
          onChange={(event) => change({ comment: event.target.value })}
          maxLength={COMMENT_MAX}
          rows={3}
          hint={`${comment.length} of ${COMMENT_MAX} characters. Everyone can read it, without your name.`}
        />
        {mine?.hidden && <p className="text-muted">An admin has hidden your review. You can change it, but it stays hidden.</p>}
        {open && <ErrorMessage error={rate.error} />}
      </form>
    </Dialog>
  );
}

/** Five radio buttons that look like stars. Every star up to the chosen one is filled. */
function StarChoice({ value, onChange, problem }) {
  const id = useId();
  return (
    <fieldset aria-describedby={problem ? `${id}-problem` : undefined} className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 font-semibold">How was the ride?</legend>
      <div className="flex justify-between gap-1">
        {WORDS.map((word, index) => {
          const stars = index + 1;
          const Icon = stars <= value ? PiStarFill : PiStar; // Not only another colour
          return (
            <label key={word} data-filled={stars <= value} className="orbit-star">
              <input
                type="radio"
                name={id}
                value={stars}
                checked={stars === value}
                onChange={() => onChange(stars)}
                aria-label={`${plural(stars, 'star')}, ${word}`}
                className="sr-only"
              />
              <Icon aria-hidden="true" className="h-9 w-9" />
            </label>
          );
        })}
      </div>
      {/* Always there, so nothing below moves when a star is chosen. */}
      <p aria-hidden="true" className="text-center font-semibold">
        {value > 0 ? `${value} of ${MAX_STARS}: ${WORDS[value - 1]}` : 'Tap a star'}
      </p>
      {problem && <Problem id={`${id}-problem`} role="alert">{problem}</Problem>}
    </fieldset>
  );
}
