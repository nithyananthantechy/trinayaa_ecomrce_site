import crypto from "node:crypto";

// Ephemeral per-process fallback used ONLY in non-production development if JWT_SECRET is unset.
const _ephemeralDevSecret = crypto.randomBytes(32).toString("hex");

const KNOWN_INSECURE_SECRETS = new Set([
  "trinayaa_jwt_secret_token_key_2026",
  "trinayaa_production_session_secret_2026",
  "change_this_to_a_secure_random_64_char_secret_string_in_production",
  "change_this_to_a_secure_random_32_char_secret_for_production",
]);

const INSECURE_SECRET_PATTERNS = [
  "placeholder",
  "change_this",
  "change-me",
  "dev-secret",
  "dev_secret",
  "test-secret",
  "test_secret",
  "your-secret",
  "your_secret",
  "development-secret",
  "admin123",
];

export function isInsecureProductionSecret(secret?: string): boolean {
  if (!secret) return true;
  const trimmed = secret.trim();
  if (trimmed.length < 32) return true;
  if (KNOWN_INSECURE_SECRETS.has(trimmed)) return true;
  const lower = trimmed.toLowerCase();
  return INSECURE_SECRET_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function validateProductionEnv(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== "production") return;

  const jwtSecret = env.MANUS_JWT_SECRET || env.JWT_SECRET || "";
  if (isInsecureProductionSecret(jwtSecret)) {
    throw new Error(
      "Security Error: JWT_SECRET (or MANUS_JWT_SECRET) must be a non-placeholder secret with at least 32 characters in production."
    );
  }

  const sessionSecret = env.SESSION_SECRET || "";
  if (!env.MANUS_JWT_SECRET && isInsecureProductionSecret(sessionSecret)) {
    throw new Error(
      "Security Error: SESSION_SECRET must be a non-placeholder secret with at least 32 characters in production."
    );
  }

  const dbUrl = (env.DATABASE_URL || "").trim().toLowerCase();
  if (
    dbUrl &&
    (dbUrl.startsWith("mysql://") ||
      dbUrl.startsWith("postgres://") ||
      dbUrl.startsWith("postgresql://"))
  ) {
    throw new Error(
      "Database Configuration Error: Runtime uses SQLite (node:sqlite). Incompatible DATABASE_URL scheme provided."
    );
  }
}

// Platform values are read at use time. See the Webdev service/authentication skills.
export const ENV = {
  get appId() { return process.env.MANUS_PROJECT_ID || process.env.VITE_APP_ID || "trinayaa-ecommerce"; },
  get cookieSecret() {
    const secret = process.env.MANUS_JWT_SECRET || process.env.JWT_SECRET || "";
    if (process.env.NODE_ENV === "production") {
      if (isInsecureProductionSecret(secret)) {
        throw new Error(
          "Security Error: JWT_SECRET (or MANUS_JWT_SECRET) must be a non-placeholder secret with at least 32 characters in production."
        );
      }
      return secret.trim();
    }
    return secret || _ephemeralDevSecret;
  },
  get databaseUrl() { return process.env.DATABASE_URL ?? ""; },
  get oAuthServerUrl() { return process.env.MANUS_OAUTH_API_URL ?? ""; },
  // Preserve the legacy hint when supplied; otherwise roles remain application data.
  get ownerOpenId() { return process.env.OWNER_OPEN_ID ?? ""; },
  get isProduction() { return process.env.NODE_ENV === "production"; },
  get forgeApiUrl() { return process.env.MANUS_API_URL ?? ""; },
  get forgeApiKey() { return process.env.MANUS_API_KEY ?? ""; },
};
