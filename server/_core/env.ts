import crypto from "node:crypto";

// Ephemeral per-process fallback used ONLY in non-production development if JWT_SECRET is unset.
const _ephemeralDevSecret = crypto.randomBytes(32).toString("hex");

// Platform values are read at use time. See the Webdev service/authentication skills.
export const ENV = {
  get appId() { return process.env.MANUS_PROJECT_ID || process.env.VITE_APP_ID || "trinayaa-ecommerce"; },
  get cookieSecret() {
    const secret = process.env.MANUS_JWT_SECRET || process.env.JWT_SECRET || "";
    if (process.env.NODE_ENV === "production") {
      if (!secret || secret.length < 32 || secret === "trinayaa_jwt_secret_token_key_2026") {
        throw new Error("Security Error: JWT_SECRET (or MANUS_JWT_SECRET) must be configured with at least 32 characters in production.");
      }
      return secret;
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
