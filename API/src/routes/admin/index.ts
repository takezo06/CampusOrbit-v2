import { Hono } from 'hono';
import type { AppEnv } from '../../http';
import { adminOnly } from '../../session';
import { drivers } from './drivers';
import { fares } from './fares';
import { reviews } from './reviews';
import { sightings } from './sightings';
import { stops } from './stops';
import { users } from './users';
import { vehicles } from './vehicles';

export const admin = new Hono<AppEnv>();

admin.use(adminOnly);
admin.route('/vehicles', vehicles);
admin.route('/stops', stops);
admin.route('/fares', fares);
admin.route('/sightings', sightings);
admin.route('/users', users);
admin.route('/drivers', drivers);
admin.route('/reviews', reviews);
