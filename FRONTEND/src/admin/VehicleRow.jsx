import { useEffect, useId, useRef, useState } from 'react';
import DriverPhoto from '@/drivers/DriverPhoto';
import { plural } from '@/lib/text';
import Dialog from '@/ui/Dialog';
import ErrorMessage from '@/ui/ErrorMessage';
import DriverForm from './DriverForm';
import { useAdminChange } from './useAdminChange';

const CLOSED = { open: false, driver: null, body: null };

const ratingText = ({ average, ratingCount }) =>
  average === null ? 'No ratings yet' : `${average.toFixed(1)} from ${plural(ratingCount, 'rating')}`;

/**
 * A vehicle with its driver, whose nickname comes first, and what an admin can do with both.
 * details: the vehicle's body number and type
 * state: whether the driver is 'known', still 'loading', 'none', or 'failed' to load
 * status, actions, announce: from CatalogAdmin
 */
export default function VehicleRow({ vehicle, details, state, driver, status, actions, announce }) {
  const plate = vehicle.plateNumber;
  // Which form is open, with the driver as they were then: 'add', 'edit' or 'change'.
  const [form, setForm] = useState(null);
  // What is about to be deleted stays after closing, so the words do not vanish while the dialog goes away.
  // body: what to send about the new driver, or null to only remove the old one
  const [confirmation, setConfirmation] = useState(CLOSED);
  const change = useAdminChange('drivers');
  const row = useRef(null);
  // The button that gets the focus once a form or the dialog has closed: 'main' or 'change'.
  const returnTo = useRef(null);
  const isOpen = form !== null || confirmation.open;

  useEffect(() => {
    if (isOpen || returnTo.current === null) return;
    // The buttons are missing when the new list of drivers did not arrive.
    const target = row.current.querySelector(`[data-focus="${returnTo.current}"]`) ?? row.current.querySelector('h3');
    returnTo.current = null;
    target.focus();
  }, [isOpen]);

  const openForm = (kind) => {
    if (change.isPending) return;
    change.reset();
    setForm({ kind, driver });
  };

  const closeForm = (focus) => {
    returnTo.current = focus;
    setForm(null);
    // Resetting during a request would lose its result.
    if (!change.isPending) change.reset();
  };

  const ask = (oldDriver, body) => {
    if (change.isPending) return;
    change.reset();
    setConfirmation({ open: true, driver: oldDriver, body });
  };

  const closeDialog = () => {
    if (change.isPending) return; // Too late to cancel, and closing would look as if it worked
    setConfirmation((current) => ({ ...current, open: false }));
    change.reset();
  };

  const send = (variables, message) => {
    announce('');
    change.mutate(variables, {
      onSuccess: () => {
        returnTo.current = 'main';
        setForm(null);
        setConfirmation((current) => ({ ...current, open: false }));
        announce(message);
      },
    });
  };

  const submit = (body) => {
    if (form.kind === 'change') {
      ask(form.driver, body);
    } else if (form.kind === 'add') {
      send({ body: { vehicleId: vehicle.id, ...body } }, `${body.nickname} added to ${plate}.`);
    } else if (Object.keys(body).length === 0) {
      announce('Nothing was changed.');
      closeForm('main');
    } else {
      send({ id: form.driver.id, body }, `Changes to ${body.nickname ?? form.driver.nickname} saved.`);
    }
  };

  const confirm = () => {
    const { driver: oldDriver, body } = confirmation;
    if (body) {
      send(
        { body: { vehicleId: vehicle.id, ...body, replaces: oldDriver.id } },
        `${body.nickname} is now the driver of ${plate}. ${oldDriver.nickname} was removed.`,
      );
    } else {
      send({ id: oldDriver.id, remove: true }, `${oldDriver.nickname} removed from ${plate}.`);
    }
  };

  const old = confirmation.driver;
  const oldName = old?.nickname ?? 'this driver'; // Before the dialog first opens there is nobody to name
  const problem = <ErrorMessage error={change.error} />;

  return (
    <li ref={row} className="orbit-row">
      {form ? (
        <DriverForm
          {...form}
          plate={plate}
          busy={change.isPending}
          problem={!confirmation.open && problem}
          announce={announce}
          onSubmit={submit}
          onCancel={() => closeForm(form.kind === 'change' ? 'change' : 'main')}
        />
      ) : (
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="flex min-w-0 items-start gap-4">
            {driver && <DriverPhoto src={driver.photoUrl} className="w-16 rounded-2xl md:w-20" />}
            <div className="flex min-w-0 flex-col items-start gap-1">
              <h3 tabIndex={-1} className="orbit-h3">{driver?.nickname ?? plate}</h3>
              <p className="tabular-nums text-muted">{driver && `${plate} · `}{details}</p>
              {driver && <p className="tabular-nums text-muted">{ratingText(driver)}</p>}
              {state === 'none' && <p className="text-muted">No driver yet</p>}
              {state === 'loading' && <p className="text-muted">Loading driver…</p>}
              {state === 'failed' && <p className="text-muted">Driver could not be loaded</p>}
              {status}
              {!confirmation.open && problem}
            </div>
          </div>

          <div className="flex flex-col gap-3 md:shrink-0 md:items-end">
            {(driver || state === 'none') && (
              <ButtonGroup label="Driver">
                {/* One button for both states, so focus stays on it when the state changes. */}
                <button
                  type="button"
                  data-focus="main"
                  aria-disabled={change.isPending}
                  aria-label={driver ? `Edit driver ${driver.nickname} of ${plate}` : `Add driver to ${plate}`}
                  onClick={() => openForm(driver ? 'edit' : 'add')}
                  className="orbit-btn orbit-btn-secondary"
                >
                  {driver ? 'Edit' : 'Add driver'}
                </button>
                {driver && (
                  <>
                    <button
                      type="button"
                      data-focus="change"
                      aria-disabled={change.isPending}
                      aria-label={`Change driver ${driver.nickname} of ${plate}`}
                      onClick={() => openForm('change')}
                      className="orbit-btn orbit-btn-secondary"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      aria-disabled={change.isPending}
                      aria-label={`Remove driver ${driver.nickname} of ${plate}`}
                      onClick={() => ask(driver, null)}
                      className="orbit-btn orbit-btn-secondary"
                    >
                      Remove
                    </button>
                  </>
                )}
              </ButtonGroup>
            )}
            <ButtonGroup label="Vehicle">{actions}</ButtonGroup>
          </div>
        </div>
      )}

      <Dialog
        open={confirmation.open}
        title={confirmation.body ? `Replace ${oldName} with ${confirmation.body.nickname}?` : `Remove ${oldName}?`}
        onClose={closeDialog}
        actions={
          <>
            <button type="button" aria-disabled={change.isPending} onClick={closeDialog} className="orbit-btn orbit-btn-secondary">Cancel</button>
            <button type="button" aria-disabled={change.isPending} onClick={confirm} className="orbit-btn orbit-btn-primary">
              {change.isPending ? 'Sending…' : `Yes, ${confirmation.body ? 'replace' : 'remove'} ${oldName}`}
            </button>
          </>
        }
      >
        {old && (
          <p>
            This deletes {oldName}’s profile for good, with {old.photoUrl && 'the photo and '}
            {plural(old.ratingCount, 'rating')}. Hidden ratings are deleted too. You cannot undo this.
          </p>
        )}
        {confirmation.body && <p>{confirmation.body.nickname} starts without ratings.</p>}
        {confirmation.open && problem}
      </Dialog>
    </li>
  );
}

/** Buttons that share a line, under a word that says what they act on. */
function ButtonGroup({ label, children }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1 md:flex-row md:items-center md:gap-3">
      <p id={id} className="text-sm text-muted">{label}</p>
      {/* Tighter on phones, so that three buttons fit beside each other at 320 pixels. */}
      <div className="flex flex-wrap gap-2 max-md:[&>*]:flex-auto max-md:[&>*]:px-3">{children}</div>
    </div>
  );
}
