import { useQuery } from '@tanstack/react-query';
import { VEHICLE_TYPES } from '@shared/rules';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { Problem } from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import CatalogAdmin from './CatalogAdmin';
import VehicleRow from './VehicleRow';

const TYPE_LABELS = { ikot: 'Ikot jeep', toda: 'TODA' };

const describe = (vehicle) => `Body no. ${vehicle.bodyNumber} · ${TYPE_LABELS[vehicle.type]}`;

/** The vehicles, each with its driver. Without the drivers, the vehicles still work. */
export default function AdminVehicles() {
  // Taken apart here, because React Query only draws this again for what was read while drawing it.
  const { data, error, isError, isPending, refetch } = useQuery({
    queryKey: queryKeys.admin('drivers'),
    queryFn: () => api('/admin/drivers'),
  });

  const driverOf = (vehicle) => {
    const driver = data?.drivers.find(({ vehicleId }) => vehicleId === vehicle.id);
    if (driver) return { state: 'known', driver };
    // An old list cannot say that a vehicle still has nobody.
    if (isError) return { state: 'failed' };
    return { state: isPending ? 'loading' : 'none' };
  };

  return (
    <CatalogAdmin
      list="vehicles"
      title="Vehicles"
      noun="vehicle"
      nameOf={(vehicle) => vehicle.plateNumber}
      describe={describe}
      Fields={VehicleFields}
      toBody={Object.fromEntries}
      note={isError && (
        <div role="alert" className="orbit-card flex flex-col items-start gap-3">
          <Problem>The drivers could not be loaded, so they may be missing or out of date here. {error.message}</Problem>
          <button type="button" onClick={() => refetch()} className="orbit-btn orbit-btn-secondary">
            Try again
          </button>
        </div>
      )}
      renderRow={(vehicle, parts) => (
        <VehicleRow key={vehicle.id} vehicle={vehicle} details={describe(vehicle)} {...driverOf(vehicle)} {...parts} />
      )}
    />
  );
}

function VehicleFields({ entry }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Field label="Plate number" name="plateNumber" defaultValue={entry?.plateNumber} />
      <Field label="Body number" name="bodyNumber" defaultValue={entry?.bodyNumber} />
      <Field as="select" label="Type" name="type" defaultValue={entry?.type}>
        {VEHICLE_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
      </Field>
    </div>
  );
}
