import { useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FARE_MAX, FARE_MIN } from '@shared/rules';
import { fareBetween, inPesos } from '@/fares/fares';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import Dialog from '@/ui/Dialog';
import ErrorMessage, { Problem } from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import Section from '@/ui/Section';
import { SkeletonRows } from '@/ui/Skeleton';
import { wrapAtSlash } from '@/ui/wrapAtSlash';
import Announcement from './Announcement';
import { useAdminChange } from './useAdminChange';

const BAD_PRICE = `Enter whole pesos, from ${FARE_MIN} to ${FARE_MAX}.`;

/** The price in a text box, or null when it is not one. The box takes any text, so "12.50" is refused, not cut short. */
function readPrice(text) {
  const pesos = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
  return pesos >= FARE_MIN && pesos <= FARE_MAX ? pesos : null;
}

/** The regular fare, and the fare of every pair of stops that are on. */
export default function AdminFares() {
  const [notice, setNotice] = useState('');
  const stops = useQuery({ queryKey: queryKeys.admin('stops'), queryFn: () => api('/admin/stops') });
  const { data: fares, error, isError, isPending, refetch } = useQuery({
    queryKey: queryKeys.admin('fares'),
    queryFn: () => api('/admin/fares'),
  });
  const shown = stops.data?.stops.filter((stop) => stop.isActive);

  // The list of stops below says what went wrong with it.
  if (stops.isError && !shown) return null;

  return (
    <Section title="Fares">
      <Announcement message={notice} />
      {(isPending || !shown) && !isError && <SkeletonRows label="Loading fares…" />}
      {isError && (
        <div role="alert" className="orbit-card flex flex-col items-start gap-3">
          <Problem>The fares could not be loaded. {error.message}</Problem>
          <button type="button" onClick={() => refetch()} className="orbit-btn orbit-btn-secondary">
            Try again
          </button>
        </div>
      )}
      {fares && shown && (
        <>
          <RegularFare pesos={fares.regular} onNotice={setNotice} />
          {shown.length < 2 ? (
            <p className="orbit-card text-muted">Switch on at least two stops to see the fares between them.</p>
          ) : (
            <Matrix stops={shown} fares={fares} onNotice={setNotice} />
          )}
        </>
      )}
    </Section>
  );
}

function RegularFare({ pesos, onNotice }) {
  const change = useAdminChange('fares');
  const box = useRef(null);
  // What was typed and not saved yet, or null to show the saved fare.
  const [draft, setDraft] = useState(null);
  const [isRefused, setIsRefused] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    const price = readPrice(draft ?? String(pesos));
    setIsRefused(price === null);
    if (price === null) {
      box.current.focus();
      return;
    }
    onNotice('');
    change.mutate({ id: 'regular', body: { pesos: price } }, {
      onSuccess: () => {
        // Something else may have been typed while this was being saved.
        setDraft((current) => (current === draft ? null : current));
        onNotice(`Regular fare is now ${inPesos(price)}.`);
      },
    });
  };

  return (
    <form onSubmit={submit} noValidate className="orbit-card flex flex-col items-start gap-4">
      <Field
        ref={box}
        label="Regular fare in pesos"
        inputMode="numeric"
        autoComplete="off"
        value={draft ?? pesos}
        onChange={(event) => {
          setDraft(event.target.value);
          setIsRefused(false);
        }}
        problem={isRefused && BAD_PRICE}
        hint="For every pair of stops without its own price."
      />
      <ErrorMessage error={change.error} />
      <button type="submit" aria-disabled={change.isPending} className="orbit-btn orbit-btn-primary">
        Save regular fare
      </button>
    </form>
  );
}

function Matrix({ stops, fares, onNotice }) {
  // The pair stays after closing, so the dialog does not change while it leaves.
  const [{ pair, isOpen }, setDialog] = useState({ pair: null, isOpen: false });
  const close = (closing) => setDialog((current) => (current.pair === closing ? { ...current, isOpen: false } : current));

  return (
    <>
      <p className="text-muted">
        Press a fare to change it. Both directions change together. Bold, outlined fares have their own price, and stay the same when
        the regular fare changes.
      </p>
      <div className="orbit-card scroll-pl-28 overflow-x-auto !p-0 md:scroll-pl-40">
        <table aria-label="Fares between stops" className="isolate border-separate border-spacing-1 p-2 text-sm tabular-nums md:p-4">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-card p-1 text-left align-bottom font-normal text-muted">From / to</th>
              {stops.map((stop) => (
                <th key={stop.id} scope="col" className="p-1 align-bottom font-semibold">
                  {/* The widths are inside the cells, because a table may ignore those of the cells themselves. */}
                  <div className="w-20">{wrapAtSlash(stop.name)}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stops.map((from) => (
              <tr key={from.id}>
                <th scope="row" className="sticky left-0 z-10 bg-card p-1 text-left font-semibold">
                  <div className="w-20 md:w-28">{wrapAtSlash(from.name)}</div>
                </th>
                {stops.map((to) => (
                  <td key={to.id} className="p-0 text-center">
                    {from.id === to.id ? (
                      <span className="text-muted">-</span>
                    ) : (
                      <Fare from={from} to={to} fare={fareBetween(fares, from.id, to.id)} onPress={() => setDialog({ pair: [from, to], isOpen: true })} />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FareDialog pair={pair} isOpen={isOpen} fares={fares} onClose={() => close(pair)} onSaved={close} onNotice={onNotice} />
    </>
  );
}

function Fare({ from, to, fare: { pesos, isSpecial }, onPress }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={`${from.name} to ${to.name}, ${inPesos(pesos)}${isSpecial ? ', own price' : ''}`}
      className={`orbit-btn w-full !px-1 ${isSpecial ? 'orbit-btn-secondary !border-2 !border-accent !font-bold' : '!font-normal hover:bg-wash'}`}
    >
      {inPesos(pesos)}
    </button>
  );
}

const namesOf = (pair) => (pair ? `${pair[0].name} and ${pair[1].name}` : '');

/**
 * Changes the fare of one pair. Keep it mounted and change isOpen.
 * pair: the two stops, or null before the first time; onSaved(pair) is called once the server has it
 */
function FareDialog({ pair, isOpen, fares, onClose, onSaved, onNotice }) {
  const formId = useId();
  const change = useAdminChange('fares');
  // What was typed, and for which pair, so that another pair starts with its own fare.
  const [draft, setDraft] = useState({});
  const [refused, setRefused] = useState(null);

  const [from, to] = pair ?? [];
  const { pesos, isSpecial } = pair ? fareBetween(fares, from.id, to.id) : {};
  const text = draft.pair === pair && draft.text !== undefined ? draft.text : String(pesos ?? '');
  const names = namesOf(pair);
  const isOwnChange = change.variables?.pair === pair;

  const save = (price) => {
    onNotice('');
    change.mutate({ id: 'special', body: { stopIds: [from.id, to.id], pesos: price }, pair }, {
      onSuccess: () => {
        onNotice(price === null ? `${names} now have the regular fare.` : `The fare between ${names} is now ${inPesos(price)}.`);
        onSaved(pair);
      },
    });
  };

  const close = () => {
    // A failure for another pair is still to be shown on the page.
    if (change.isError && isOwnChange) change.reset();
    onClose();
  };

  const submit = (event) => {
    event.preventDefault();
    const price = readPrice(text);
    setRefused(price === null ? pair : null);
    if (price === null) event.currentTarget.querySelector('input').focus();
    // Saving without a change must not take the pair off the regular fare.
    else if (price === pesos) close();
    else save(price);
  };

  const dialog = (
    <Dialog
      open={isOpen}
      title={names}
      onClose={close}
      actions={
        <>
          <button type="button" onClick={close} className="orbit-btn orbit-btn-secondary">Cancel</button>
          {isSpecial && (
            <button type="button" aria-disabled={change.isPending} onClick={() => save(null)} className="orbit-btn orbit-btn-secondary">
              Use regular fare ({inPesos(fares.regular)})
            </button>
          )}
          <button type="submit" form={formId} aria-disabled={change.isPending} className="orbit-btn orbit-btn-primary">
            Save price
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          label="Fare in pesos"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            setDraft({ pair, text: event.target.value });
            setRefused(null);
          }}
          problem={refused !== null && refused === pair && BAD_PRICE}
          hint="The same in both directions."
        />
        {/* Not a failure from another pair. */}
        {isOpen && isOwnChange && <ErrorMessage error={change.error} />}
      </form>
    </Dialog>
  );

  return (
    <>
      {/* The dialog may have been closed before the answer came. */}
      {!isOpen && change.isError && (
        <Problem role="alert">The fare between {namesOf(change.variables.pair)} was not saved. {change.error.message}</Problem>
      )}
      {dialog}
    </>
  );
}
