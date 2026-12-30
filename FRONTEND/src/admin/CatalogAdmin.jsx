import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import ErrorMessage from '@/ui/ErrorMessage';
import Section from '@/ui/Section';
import AdminList, { AdminRow } from './AdminList';
import Announcement from './Announcement';
import { useAdminChange } from './useAdminChange';

/**
 * Lists, adds, edits and switches off the entries of an admin-managed list.
 * list: its name in the API, such as 'vehicles'; noun: one entry, such as 'vehicle'
 * nameOf(entry): what to call an entry; describe(entry): its details
 * Fields: the form fields, given the entry being edited or undefined
 * toBody(formData): what to send to the API
 * note: optional, shown above the list unless it is empty
 * renderRow(entry, { status, actions, announce }): optional, an <li> with a key for a list whose entries show more.
 *   status is the entry's badge, actions its buttons, and announce(message) tells screen readers a result
 */
export default function CatalogAdmin({ list, title, noun, nameOf, describe, Fields, toBody, note, renderRow }) {
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');
  const editForm = useRef(null);
  // The entry whose Edit button gets focus back once its form has closed.
  const returnTo = useRef(null);
  const query = useQuery({ queryKey: queryKeys.admin(list), queryFn: () => api(`/admin/${list}`) });
  const change = useAdminChange(list);

  useEffect(() => {
    if (editingId !== null) editForm.current?.querySelector('input, select, textarea')?.focus();
  }, [editingId]);

  const closeForm = (id) => {
    returnTo.current = id;
    // Another entry may have been opened while this one was being saved.
    setEditingId((current) => (current === id ? null : current));
  };

  const focusIfReturning = (id) => (button) => {
    if (button && returnTo.current === id) {
      returnTo.current = null;
      button.focus();
    }
  };

  const send = (variables, message, then) => {
    setNotice('');
    change.mutate(variables, {
      onSuccess: () => {
        setNotice(message);
        then?.();
      },
    });
  };

  const submit = (entry) => (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = toBody(new FormData(form));
    if (entry) send({ id: entry.id, body }, `Changes to ${nameOf(entry)} saved.`, () => closeForm(entry.id));
    else send({ body }, `New ${noun} added.`, () => form.reset());
  };

  // A failure is shown beside what caused it, since the add form can be far below the list.
  const failedId = change.variables?.id;
  const isAddError = change.isError && failedId === undefined;
  const isEditError = change.isError && editingId !== null && failedId === editingId;

  return (
    <Section title={title}>
      {!isAddError && !isEditError && <ErrorMessage error={change.error} />}
      <Announcement message={notice} />
      {query.data?.[list].length > 0 && note}

      <AdminList
        query={query}
        items={query.data?.[list]}
        loadingText={`Loading ${list}…`}
        emptyText={`No ${list} yet. Add the first one below.`}
      >
        {(entry) => {
          if (entry.id === editingId) {
            return (
              <li key={entry.id} className="orbit-row">
                <form
                  ref={editForm}
                  aria-label={`Edit ${nameOf(entry)}`}
                  onSubmit={submit(entry)}
                  noValidate
                  className="flex flex-col gap-4"
                >
                  <Fields entry={entry} />
                  {isEditError && <ErrorMessage error={change.error} />}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      aria-disabled={change.isPending}
                      className="orbit-btn orbit-btn-primary"
                    >
                      Save changes
                    </button>
                    <button type="button" onClick={() => closeForm(entry.id)} className="orbit-btn orbit-btn-secondary">
                      Cancel
                    </button>
                  </div>
                </form>
              </li>
            );
          }
          const switchLabel = entry.isActive ? 'Switch off' : 'Switch on';
          const actions = (
            <>
              <button
                type="button"
                ref={focusIfReturning(entry.id)}
                onClick={() => setEditingId(entry.id)}
                aria-label={`Edit ${nameOf(entry)}`}
                className="orbit-btn orbit-btn-secondary"
              >
                Edit
              </button>
              <button
                type="button"
                aria-disabled={change.isPending}
                onClick={() =>
                  send(
                    { id: entry.id, body: { isActive: !entry.isActive } },
                    `${nameOf(entry)} switched ${entry.isActive ? 'off' : 'on'}.`,
                  )
                }
                aria-label={`${switchLabel} ${nameOf(entry)}`}
                className="orbit-btn orbit-btn-secondary"
              >
                {switchLabel}
              </button>
            </>
          );
          const status = <p className="orbit-badge">{entry.isActive ? 'On the route' : 'Switched off'}</p>;
          if (renderRow) return renderRow(entry, { status, actions, announce: setNotice });
          return (
            <AdminRow key={entry.id} actions={actions}>
              <h3 className="orbit-h3">{nameOf(entry)}</h3>
              <p className="tabular-nums text-muted">{describe(entry)}</p>
              {status}
            </AdminRow>
          );
        }}
      </AdminList>

      <section aria-labelledby="add-heading" className="orbit-card flex flex-col gap-4">
        <h3 id="add-heading" className="orbit-h3">Add a {noun}</h3>
        <form onSubmit={submit(undefined)} noValidate className="flex flex-col gap-4">
          <Fields />
          {isAddError && <ErrorMessage error={change.error} />}
          <button type="submit" aria-disabled={change.isPending} className="orbit-btn orbit-btn-primary md:self-start">
            Add {noun}
          </button>
        </form>
      </section>
    </Section>
  );
}
