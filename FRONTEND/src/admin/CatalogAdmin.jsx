import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import ErrorMessage from '@/ui/ErrorMessage';
import AdminList, { AdminRow } from './AdminList';
import { useAdminChange } from './useAdminChange';

/**
 * Lists, adds, edits and switches off the entries of an admin-managed list.
 * list: its name in the API, such as 'vehicles'; noun: one entry, such as 'vehicle'
 * nameOf(entry): what to call an entry; describe(entry): its details
 * Fields: the form fields, given the entry being edited or undefined
 * toBody(formData): what to send to the API
 */
export default function CatalogAdmin({ list, title, noun, nameOf, describe, Fields, toBody }) {
  const [editingId, setEditingId] = useState(null);
  const query = useQuery({ queryKey: queryKeys.admin(list), queryFn: () => api(`/admin/${list}`) });
  const change = useAdminChange(list);

  const submit = (id) => (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    change.mutate({ id, body: toBody(new FormData(form)) }, {
      onSuccess: () => {
        if (id === undefined) form.reset();
        else setEditingId(null);
      },
    });
  };

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-2xl font-bold">{title}</h2>
      <ErrorMessage error={change.error} />

      <AdminList
        query={query}
        items={query.data?.[list]}
        loadingText={`Loading ${list}...`}
        emptyText={`No ${list} yet. Add the first one below.`}
      >
        {(entry) => {
          if (entry.id === editingId) {
            return (
              <li key={entry.id} className="orbit-card">
                <form onSubmit={submit(entry.id)} noValidate className="flex flex-col gap-4">
                  <Fields entry={entry} />
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={change.isPending} className="orbit-btn-maroon">Save changes</button>
                    <button type="button" onClick={() => setEditingId(null)} className="orbit-btn-outline">Cancel</button>
                  </div>
                </form>
              </li>
            );
          }
          const switchLabel = entry.isActive ? 'Switch off' : 'Switch on';
          return (
            <AdminRow
              key={entry.id}
              actions={
                <>
                  <button type="button" onClick={() => setEditingId(entry.id)} className="orbit-btn-outline">
                    Edit {nameOf(entry)}
                  </button>
                  <button
                    type="button"
                    disabled={change.isPending}
                    onClick={() => change.mutate({ id: entry.id, body: { isActive: !entry.isActive } })}
                    aria-label={`${switchLabel} ${nameOf(entry)}`}
                    className="orbit-btn-outline"
                  >
                    {switchLabel}
                  </button>
                </>
              }
            >
              <p className="break-words text-xl font-bold">{nameOf(entry)}</p>
              <p className="break-words text-muted">
                {describe(entry)} · {entry.isActive ? 'On the route' : 'Switched off'}
              </p>
            </AdminRow>
          );
        }}
      </AdminList>

      <section aria-labelledby="add-heading" className="orbit-card flex flex-col gap-4">
        <h3 id="add-heading" className="text-xl font-bold">Add a {noun}</h3>
        <form onSubmit={submit(undefined)} noValidate className="flex flex-col gap-4">
          <Fields />
          <button type="submit" disabled={change.isPending} className="orbit-btn-maroon self-start">Add {noun}</button>
        </form>
      </section>
    </div>
  );
}
