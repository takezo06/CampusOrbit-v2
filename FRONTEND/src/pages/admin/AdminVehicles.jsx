import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const TYPES = [
  { value: 'ikot', label: 'Ikot jeep' },
  { value: 'toda', label: 'TODA' },
];

const smallButton = 'min-h-11 rounded-lg border border-[#840000] px-4 font-semibold text-[#840000] hover:bg-[#840000]/5 disabled:opacity-60';

export default function AdminVehicles() {
  const client = useQueryClient();
  const [editingId, setEditingId] = useState(null);

  const list = useQuery({ queryKey: ['admin', 'vehicles'], queryFn: () => api('/admin/vehicles') });

  const invalidate = () =>
    Promise.all([client.invalidateQueries({ queryKey: ['admin'] }), client.invalidateQueries({ queryKey: ['transit'] })]);

  const save = useMutation({
    mutationFn: ({ id, body }) =>
      id ? api(`/admin/vehicles/${id}`, { method: 'PATCH', body }) : api('/admin/vehicles', { method: 'POST', body }),
    onSuccess: invalidate,
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }) => api(`/admin/vehicles/${id}`, { method: 'PATCH', body: { isActive } }),
    onSuccess: invalidate,
  });

  const submit = (id) => (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = {
      plateNumber: data.get('plateNumber'),
      bodyNumber: data.get('bodyNumber'),
      type: data.get('type'),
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
      <h2 className="text-2xl font-bold text-[#1e1e1e]">Vehicles</h2>

      {error && <p role="alert" className="break-words text-[#840000]">{error.message}</p>}

      {list.isPending && <p className="text-[#5f5c5c]">Loading vehicles...</p>}
      {list.isError && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[#840000]">{list.error.message}</p>
          <button type="button" onClick={() => list.refetch()} className={smallButton}>Try again</button>
        </div>
      )}

      {list.data && (
        list.data.vehicles.length === 0 ? (
          <p className="text-[#5f5c5c]">No vehicles yet. Add the first one below.</p>
        ) : (
          <ul className="flex list-none flex-col gap-4 p-0">
            {list.data.vehicles.map((vehicle) =>
              editingId === vehicle.id ? (
                <li key={vehicle.id} className="orbit-card">
                  <VehicleForm
                    key={`edit-${vehicle.id}-${vehicle.plateNumber}`}
                    vehicle={vehicle}
                    onSubmit={submit(vehicle.id)}
                    onCancel={() => setEditingId(null)}
                    busy={save.isPending}
                    label="Save changes"
                  />
                </li>
              ) : (
                <li key={vehicle.id} className="orbit-card flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <p className="break-words text-xl font-bold text-[#1e1e1e]">{vehicle.plateNumber}</p>
                    <p className="text-[#5f5c5c]">
                      Body no. {vehicle.bodyNumber} · {TYPES.find((type) => type.value === vehicle.type)?.label ?? vehicle.type} ·{' '}
                      {vehicle.isActive ? 'On the route' : 'Switched off'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setEditingId(vehicle.id)} className={smallButton}>
                      Edit {vehicle.plateNumber}
                    </button>
                    <button
                      type="button"
                      disabled={toggle.isPending}
                      onClick={() => toggle.mutate({ id: vehicle.id, isActive: !vehicle.isActive })}
                      aria-label={`${vehicle.isActive ? 'Switch off' : 'Switch on'} ${vehicle.plateNumber}`}
                      className={smallButton}
                    >
                      {vehicle.isActive ? 'Switch off' : 'Switch on'}
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
        )
      )}

      <section aria-labelledby="add-vehicle-heading" className="orbit-card flex flex-col gap-4">
        <h3 id="add-vehicle-heading" className="text-xl font-bold text-[#1e1e1e]">Add a vehicle</h3>
        <VehicleForm onSubmit={submit(null)} busy={save.isPending} label="Add vehicle" />
      </section>
    </div>
  );
}

function VehicleForm({ vehicle, onSubmit, onCancel, busy, label }) {
  const id = vehicle ? `vehicle-${vehicle.id}` : 'vehicle-new';
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 md:grid-cols-4 md:items-end">
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-plate`} className="font-semibold text-[#1e1e1e]">Plate number</label>
        <input id={`${id}-plate`} name="plateNumber" defaultValue={vehicle?.plateNumber ?? ''} className="orbit-input" />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-body`} className="font-semibold text-[#1e1e1e]">Body number</label>
        <input id={`${id}-body`} name="bodyNumber" defaultValue={vehicle?.bodyNumber ?? ''} className="orbit-input" />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-type`} className="font-semibold text-[#1e1e1e]">Type</label>
        <select id={`${id}-type`} name="type" defaultValue={vehicle?.type ?? 'ikot'} className="orbit-input">
          {TYPES.map((type) => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="orbit-btn-maroon disabled:opacity-60">{label}</button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={smallButton}>Cancel</button>
        )}
      </div>
    </form>
  );
}
