import { Hono } from 'hono';
import type { AppEnv } from '../http';

export const admin = new Hono<AppEnv>();
