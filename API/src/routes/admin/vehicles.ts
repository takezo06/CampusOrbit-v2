import { z } from 'zod';
import { VEHICLE_TYPES } from '../../../../SHARED/rules';
import { catalogRoutes } from './catalog';

/** Plates are typed by hand, so "vfk 307" and "VFK307" must be the same vehicle. */
const plate = z
  .string()
  .transform((s) => s.replace(/\s+/g, '').toUpperCase())
  .pipe(z.string().min(2, 'must be 2 to 10 characters').max(10, 'must be 2 to 10 characters'));

export const vehicles = catalogRoutes({
  table: 'vehicles',
  fields: {
    plateNumber: plate,
    bodyNumber: z.string().trim().min(1).max(10),
    type: z.enum(VEHICLE_TYPES),
  },
  orderBy: 'type, body_number, id',
  duplicateMessage: 'Another vehicle already uses this plate number.',
});
