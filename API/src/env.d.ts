// Adds secrets to the settings type that `wrangler types` generates from wrangler.jsonc.
interface __BaseEnv_Env {
  /** Comma-separated admin emails. Unset means there are no admins. */
  ADMIN_EMAILS?: string;
}
