import { useState } from 'react';
import Field from '@/ui/Field';
import Section from '@/ui/Section';
import { Bone, SectionBones } from '@/ui/Skeleton';
import { fareBetween, inPesos } from './fares';

/**
 * Looks up the fare between two stops, also without signal.
 * stops: in route order; fares: undefined on a phone that has not refreshed since the update that added them
 */
export default function FareCard({ stops, fares }) {
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  if (stops.length < 2) return null;

  // Not found when nothing is chosen, or when the chosen stop was switched off since.
  const from = stops.find((stop) => String(stop.id) === fromId);
  const to = stops.find((stop) => String(stop.id) === toId);

  return (
    <Section title="Fares">
      {fares ? (
        <div className="orbit-card flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <StopChoice label="From" stops={stops} chosen={from} onChange={setFromId} />
            <StopChoice label="To" stops={stops} chosen={to} onChange={setToId} />
          </div>
          <div role="status">
            <Answer from={from} to={to} fares={fares} />
          </div>
        </div>
      ) : (
        <p className="orbit-card text-muted">Connect to the internet once to download the fares.</p>
      )}
    </Section>
  );
}

/** The shapes of the card: two menus, and a line under them. */
export function FareBones() {
  return (
    <SectionBones>
      <div className="orbit-card flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          {['w-12', 'w-8'].map((width) => (
            <div key={width} className="flex flex-col gap-2">
              <Bone className={width} />
              <Bone className="!my-0 !h-11 !rounded-xl" />
            </div>
          ))}
        </div>
        <Bone className="w-3/5" />
      </div>
    </SectionBones>
  );
}

function StopChoice({ label, stops, chosen, onChange }) {
  return (
    <Field as="select" label={label} value={chosen?.id ?? ''} onChange={(event) => onChange(event.target.value)}>
      <option value="">Choose a stop</option>
      {stops.map((stop) => <option key={stop.id} value={stop.id}>{stop.name}</option>)}
    </Field>
  );
}

function Answer({ from, to, fares }) {
  if (!from || !to) return <p className="text-muted">Choose two stops to see the fare.</p>;
  if (from === to) return <p className="text-muted">Choose two different stops.</p>;
  return (
    <>
      <p className="orbit-stop tabular-nums">{inPesos(fareBetween(fares, from.id, to.id).pesos)}</p>
      <p className="text-muted">{from.name} to {to.name}</p>
    </>
  );
}
