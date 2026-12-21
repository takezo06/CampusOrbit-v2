import { Hono } from 'hono';
import type { AppEnv } from '../http';

export const me = new Hono<AppEnv>();
