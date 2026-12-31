import { useEffect, useId, useRef, useState } from 'react';
import { NICKNAME_MAX } from '@shared/rules';
import DriverPhoto from '@/drivers/DriverPhoto';
import Field from '@/ui/Field';
import { shrinkPhoto } from './shrinkPhoto';

/**
 * Adds a driver to a vehicle, edits its driver, or describes the one who takes over.
 * kind: 'add', 'edit' or 'change'; driver: the present one, unless kind is 'add'
 * problem: why saving failed; onSubmit(body): given only what was filled in or, for 'edit', changed
 */
export default function DriverForm({ kind, driver, plate, busy, problem, announce, onSubmit, onCancel }) {
  const titleId = useId();
  const saved = kind === 'edit' ? driver : undefined;
  const nicknameBox = useRef(null);
  const [nicknameProblem, setNicknameProblem] = useState('');
  // undefined: as it was; null: removed; otherwise what shrinkPhoto made
  const [photo, setPhoto] = useState(undefined);
  const [isPreparing, setIsPreparing] = useState(false);

  useEffect(() => nicknameBox.current.focus(), []);

  // The names say whom each button is about, because screen readers can list buttons without their form.
  const { title, submitLabel, submitName, cancelName } = {
    add: {
      title: `Add a driver to ${plate}`,
      submitLabel: 'Add driver',
      submitName: `Add driver to ${plate}`,
      cancelName: `Cancel adding a driver to ${plate}`,
    },
    edit: {
      title: `Edit ${driver?.nickname}`,
      submitLabel: 'Save changes',
      submitName: `Save changes to ${driver?.nickname}`,
      cancelName: `Cancel editing ${driver?.nickname}`,
    },
    change: {
      title: `Change the driver of ${plate}`,
      submitLabel: 'Change driver',
      submitName: `Change driver of ${plate}`,
      cancelName: `Cancel changing the driver of ${plate}`,
    },
  }[kind];

  const submit = (event) => {
    event.preventDefault();
    if (busy || isPreparing) return;
    const nickname = nicknameBox.current.value.trim();
    if (!nickname) {
      setNicknameProblem('Enter a nickname.');
      nicknameBox.current.focus();
      return;
    }
    const body = {};
    if (nickname !== saved?.nickname) body.nickname = nickname;
    if (photo !== undefined) body.photo = photo && photo.base64;
    onSubmit(body);
  };

  return (
    <form aria-labelledby={titleId} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <h3 id={titleId} tabIndex={-1} className="orbit-h3">{title}</h3>
      {kind !== 'edit' && <p>Add a driver only after they agree to it.</p>}
      {kind === 'change' && (
        <p>{driver.nickname}’s profile will be deleted, with the photo and all ratings. You are asked once more before that.</p>
      )}
      <Field
        ref={nicknameBox}
        label="Nickname"
        name="nickname"
        autoComplete="off"
        maxLength={NICKNAME_MAX}
        defaultValue={saved?.nickname}
        problem={nicknameProblem}
        onChange={() => setNicknameProblem('')}
        hint="Everyone can see this, so do not use the full name."
      />
      <PhotoField
        savedUrl={saved?.photoUrl ?? null}
        name={saved?.nickname ?? 'the new driver'}
        photo={photo}
        onChange={setPhoto}
        isPreparing={isPreparing}
        onPreparing={setIsPreparing}
        announce={announce}
      />
      {problem}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          aria-disabled={busy || isPreparing}
          aria-label={submitName}
          className="orbit-btn orbit-btn-primary"
        >
          {submitLabel}
        </button>
        <button type="button" aria-label={cancelName} onClick={onCancel} className="orbit-btn orbit-btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Chooses, replaces or removes a photo, and shows how it will look. savedUrl: the photo the driver has now, or null */
function PhotoField({ savedUrl, name, photo, onChange, isPreparing, onPreparing, announce }) {
  const [problem, setProblem] = useState('');
  const input = useRef(null);
  // Counts the choices, so that a slow picture cannot replace one that was chosen after it.
  const latest = useRef(0);
  const shown = photo === undefined ? savedUrl : (photo?.preview ?? null);

  // Closing the form counts as a new choice, so nothing is announced afterwards.
  useEffect(() => () => { latest.current += 1; }, []);

  const choose = async (event) => {
    const [file] = event.target.files;
    const turn = ++latest.current;
    setProblem('');
    // Some browsers empty the box when their file window is cancelled.
    if (!file) {
      onPreparing(false);
      onChange(undefined);
      return;
    }
    onPreparing(true);
    announce('Preparing the photo…');
    try {
      const result = await shrinkPhoto(file);
      if (turn !== latest.current) return;
      onChange(result);
      announce('Photo ready.');
    } catch (error) {
      if (turn !== latest.current) return;
      input.current.value = ''; // The file's name would look as if it was accepted
      setProblem(error.message);
      announce(error.message);
    }
    onPreparing(false);
  };

  const remove = () => {
    latest.current += 1;
    input.current.value = '';
    input.current.focus(); // This button is about to go
    setProblem('');
    onPreparing(false);
    onChange(savedUrl ? null : undefined);
    announce('Photo removed.');
  };

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start">
      <DriverPhoto src={shown} className="w-24 rounded-2xl" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <div className="w-full">
          <Field
            ref={input}
            type="file"
            accept="image/*"
            label={savedUrl ? 'Replace the photo (optional)' : 'Photo (optional)'}
            problem={problem}
            hint={isPreparing ? 'Preparing the photo…' : 'The middle of the picture is used.'}
            onChange={choose}
            className="orbit-input file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-wash file:px-3 file:py-1 file:font-semibold file:text-ink"
          />
        </div>
        {shown && (
          <button type="button" aria-label={`Remove photo of ${name}`} onClick={remove} className="orbit-btn orbit-btn-secondary">
            Remove photo
          </button>
        )}
      </div>
    </div>
  );
}
