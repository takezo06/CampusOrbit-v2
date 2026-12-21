import { Hono } from 'hono';
import type { AppEnv } from '../http';

export const sightings = new Hono<AppEnv>();
