import { z } from 'zod';
import { DESCRIPTION_MAX, LATITUDE_MAX, LONGITUDE_MAX } from '../../../../SHARED/rules';
import { catalogRoutes } from './catalog';

export const stops = catalogRoutes({
  table: 'stops',
  fields: {
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().max(DESCRIPTION_MAX),
    lat: z.number().min(-LATITUDE_MAX).max(LATITUDE_MAX).nullable(),
    lng: z.number().min(-LONGITUDE_MAX).max(LONGITUDE_MAX).nullable(),
    sortOrder: z.number().int().min(0),
  },
  defaults: { description: '', lat: null, lng: null },
  rule: {
    // Both numbers, both null, or (when editing) both left out.
    check: ({ lat, lng }) => typeof lat === typeof lng,
    message: 'give both latitude and longitude, or neither',
    path: ['lat'],
  },
  orderBy: 'sort_order, id',
  duplicateMessage: 'A stop with this name already exists.',
});
