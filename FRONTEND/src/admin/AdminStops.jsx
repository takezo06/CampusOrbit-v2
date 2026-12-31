import { DESCRIPTION_MAX, LATITUDE_MAX, LONGITUDE_MAX } from '@shared/rules';
import Field from '@/ui/Field';
import AdminFares from './AdminFares';
import CatalogAdmin from './CatalogAdmin';

// An empty coordinate box means "not set", which the API stores as null.
const coordinate = (text) => (text === '' ? null : Number(text));

function toBody(data) {
  const { name, description, lat, lng, sortOrder } = Object.fromEntries(data);
  return { name, description, lat: coordinate(lat), lng: coordinate(lng), sortOrder: Number(sortOrder) };
}

export default function AdminStops() {
  return (
    <>
      <AdminFares />
      <CatalogAdmin
        list="stops"
        title="Stops"
        noun="stop"
        nameOf={(stop) => stop.name}
        describe={(stop) => (
          <>
            {stop.description && <span className="block">{stop.description}</span>}
            Order {stop.sortOrder} · {stop.lat === null ? 'No map location' : `${stop.lat}, ${stop.lng}`}
          </>
        )}
        Fields={StopFields}
        toBody={toBody}
      />
    </>
  );
}

function StopFields({ entry }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field label="Stop name" name="name" defaultValue={entry?.name} />
      <Field label="Order on the route" name="sortOrder" type="number" min="0" step="1" defaultValue={entry?.sortOrder ?? 0} />
      <Field wide as="textarea" label="Description" name="description" maxLength={DESCRIPTION_MAX} rows={2} defaultValue={entry?.description} />
      <Field label="Latitude (optional)" name="lat" type="number" step="any" min={-LATITUDE_MAX} max={LATITUDE_MAX} defaultValue={entry?.lat} />
      <Field label="Longitude (optional)" name="lng" type="number" step="any" min={-LONGITUDE_MAX} max={LONGITUDE_MAX} defaultValue={entry?.lng} />
    </div>
  );
}
