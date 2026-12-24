import { VEHICLE_TYPES } from '@shared/rules';
import Field from '@/ui/Field';
import CatalogAdmin from './CatalogAdmin';

const TYPE_LABELS = { ikot: 'Ikot jeep', toda: 'TODA' };

export default function AdminVehicles() {
  return (
    <CatalogAdmin
      list="vehicles"
      title="Vehicles"
      noun="vehicle"
      nameOf={(vehicle) => vehicle.plateNumber}
      describe={(vehicle) => `Body no. ${vehicle.bodyNumber} · ${TYPE_LABELS[vehicle.type]}`}
      Fields={VehicleFields}
      toBody={Object.fromEntries}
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
