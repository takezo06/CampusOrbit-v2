import { Hono } from 'hono';
import type { AppEnv } from '../http';

export const auth = new Hono<AppEnv>();
