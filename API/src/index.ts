import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { ApiError, type AppEnv } from './http';
import { runNightly } from './nightly';
import { admin } from './routes/admin';
import { auth } from './routes/auth';
import { me } from './routes/me';
import { sightings } from './routes/sightings';
import { transit } from './routes/transit';
import { loadUser, sameOriginWrites } from './session';

const app = new Hono<AppEnv>().basePath('/api');

app.use(secureHeaders());
app.use(async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
});
app.use(sameOriginWrites);
app.use(loadUser);

app.get('/health', (c) => c.json({ ok: true }));
app.route('/', auth);
app.route('/', transit);
app.route('/', sightings);
app.route('/', me);
app.route('/admin', admin);

app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Not found.' } }, 404));
app.onError((err, c) => {
  if (err instanceof ApiError) return c.json({ error: { code: err.code, message: err.message } }, err.status);
  if (err instanceof HTTPException) return err.getResponse();
  console.error(err);
  return c.json({ error: { code: 'SERVER_ERROR', message: 'Something went wrong. Please try again.' } }, 500);
});

export default {
  fetch: app.fetch,
  scheduled: (controller, env) => runNightly(env, controller.scheduledTime),
} satisfies ExportedHandler<Env>;
