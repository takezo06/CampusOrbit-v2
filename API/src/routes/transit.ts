import { Hono } from 'hono';
import type { AppEnv } from '../http';

export const transit = new Hono<AppEnv>();
