import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const smallButton = 'min-h-11 rounded-lg border border-[#840000] px-4 font-semibold text-[#840000] hover:bg-[#840000]/5 disabled:opacity-60';

export default function AdminStops() {
  const client = useQueryClient();
  const [editingId, setEditingId] = useState(null);

  const list = useQuery({ queryKey: ['admin', 'stops'], queryFn: () => api('/admin/stops') });

  const invalidate = () =>
    Promise.all([client.invalidateQueries({ queryKey: ['admin'] }), client.invalidateQueries({ queryKey: ['transit'] })]);

  const save = useMutation({
    mutationFn: ({ id, body }) =>
      id ? api(`/admin/stops/${id}`, { method: 'PATCH', body }) : api('/admin/stops', { method: 'POST', body }),
    onSuccess: invalidate,
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }) => api(`/admin/stops/${id}`, { method: 'PATCH', body: { isActive } }),
    onSuccess: invalidate,
  });

  const submit = (id) => (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    // An empty coordinate box means "not set", which the API stores as null.
    const coordinate = (key) => (data.get(key) === '' ? null : Number(data.get(key)));
    const body = {
      name: data.get('name'),
      description: data.get('description'),
      lat: coordinate('lat'),
      lng: coordinate('lng'),
      sortOrder: Number(data.get('sortOrder')),
    };
    save.mutate({ id, body }, {
      onSuccess: () => {
        if (id) setEditingId(null);
        else form.reset();
      },
    });
  };

  const error = save.error ?? toggle.error;

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-2xl font-bold text-[#1e1e1e]">Stops</h2>

      {error && <p role="alert" className="break-words text-[#840000]">{error.message}</p>}

      {list.isPending && <p className="text-[#5f5c5c]">Loading stops...</p>}
      {list.isError && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[#840000]">{list.error.message}</p>
          <button type="button" onClick={() => list.refetch()} className={smallButton}>Try again</button>
        </div>
      )}

      {list.data && (
        list.data.stops.length === 0 ? (
          <p className="text-[#5f5c5c]">No stops yet. Add the first one below.</p>
        ) : (
          <ul className="flex list-none flex-col gap-4 p-0">
            {list.data.stops.map((stop) =>
              editingId === stop.id ? (
                <li key={stop.id} className="orbit-card">
                  <StopForm
                    key={`edit-${stop.id}-${stop.name}`}
                    stop={stop}
                    onSubmit={submit(stop.id)}
                    onCancel={() => setEditingId(null)}
                    busy={save.isPending}
                    label="Save changes"
                  />
                </li>
              ) : (
                <li key={stop.id} className="orbit-card flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <p className="break-words text-xl font-bold text-[#1e1e1e]">{stop.name}</p>
                    {stop.description && <p className="break-words text-[#5f5c5c]">{stop.description}</p>}
                    <p className="text-[#5f5c5c]">
                      Order {stop.sortOrder} · {stop.lat === null ? 'No map location' : `${stop.lat}, ${stop.lng}`} ·{' '}
                      {stop.isActive ? 'On the route' : 'Switched off'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setEditingId(stop.id)} className={smallButton}>
                      Edit {stop.name}
                    </button>
                    <button
                      type="button"
                      disabled={toggle.isPending}
                      onClick={() => toggle.mutate({ id: stop.id, isActive: !stop.isActive })}
                      aria-label={`${stop.isActive ? 'Switch off' : 'Switch on'} ${stop.name}`}
                      className={smallButton}
                    >
                      {stop.isActive ? 'Switch off' : 'Switch on'}
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
        )
      )}

      <section aria-labelledby="add-stop-heading" className="orbit-card flex flex-col gap-4">
        <h3 id="add-stop-heading" className="text-xl font-bold text-[#1e1e1e]">Add a stop</h3>
        <StopForm onSubmit={submit(null)} busy={save.isPending} label="Add stop" />
      </section>
    </div>
  );
}

function StopForm({ stop, onSubmit, onCancel, busy, label }) {
  const id = stop ? `stop-${stop.id}` : 'stop-new';
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 md:grid-cols-2">
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-name`} className="font-semibold text-[#1e1e1e]">Stop name</label>
        <input id={`${id}-name`} name="name" defaultValue={stop?.name ?? ''} className="orbit-input" />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-order`} className="font-semibold text-[#1e1e1e]">Order on the route</label>
        <input id={`${id}-order`} name="sortOrder" type="number" min="0" step="1" defaultValue={stop?.sortOrder ?? 0} className="orbit-input" />
      </div>
      <div className="flex flex-col gap-2 md:col-span-2">
        <label htmlFor={`${id}-description`} className="font-semibold text-[#1e1e1e]">Description</label>
        <textarea id={`${id}-description`} name="description" maxLength={200} rows={2} defaultValue={stop?.description ?? ''} className="orbit-input" />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-lat`} className="font-semibold text-[#1e1e1e]">Latitude (optional)</label>
        <input id={`${id}-lat`} name="lat" type="number" step="any" min="-90" max="90" defaultValue={stop?.lat ?? ''} className="orbit-input" />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-lng`} className="font-semibold text-[#1e1e1e]">Longitude (optional)</label>
        <input id={`${id}-lng`} name="lng" type="number" step="any" min="-180" max="180" defaultValue={stop?.lng ?? ''} className="orbit-input" />
      </div>
      <div className="flex flex-wrap gap-2 md:col-span-2">
        <button type="submit" disabled={busy} className="orbit-btn-maroon disabled:opacity-60">{label}</button>
        {onCancel && <button type="button" onClick={onCancel} className={smallButton}>Cancel</button>}
      </div>
    </form>
  );
}
