import { Hono } from 'hono';
import type { AppEnv } from '../../http';
import { adminOnly } from '../../session';
import { sightings } from './sightings';
import { stops } from './stops';
import { users } from './users';
import { vehicles } from './vehicles';

export const admin = new Hono<AppEnv>();

admin.use(adminOnly);
admin.route('/vehicles', vehicles);
admin.route('/stops', stops);
admin.route('/sightings', sightings);
admin.route('/users', users);
