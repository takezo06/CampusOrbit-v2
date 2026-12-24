import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { ApiError, errorResponse, notFound, type AppEnv } from './http';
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

app.route('/', auth);
app.route('/', transit);
app.route('/', sightings);
app.route('/', me);
app.route('/admin', admin);

app.notFound((c) => errorResponse(c, notFound()));
app.onError((err, c) => {
  if (err instanceof ApiError) return errorResponse(c, err);
  console.error(err);
  return errorResponse(c, new ApiError(500, 'SERVER_ERROR', 'Something went wrong. Please try again.'));
});

export default {
  fetch: app.fetch,
  scheduled: (controller, env) => runNightly(env, controller.scheduledTime),
} satisfies ExportedHandler<Env>;
