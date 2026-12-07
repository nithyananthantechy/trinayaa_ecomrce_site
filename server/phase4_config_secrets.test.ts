import { describe, expect, it, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ENV, isInsecureProductionSecret, validateProductionEnv } from "./_core/env";
import { publicPlatformConfig, publicPlatformScript } from "./_core/publicConfig";
import * as db from "./db";

describe("TRINAYAA Phase 4 — Production Secrets & Database/Config Hardening", () => {
  const origEnv = {
    NODE_ENV: process.env.NODE_ENV,
    JWT_SECRET: process.env.JWT_SECRET,
    MANUS_JWT_SECRET: process.env.MANUS_JWT_SECRET,
    SESSION_SECRET: process.env.SESSION_SECRET,
    DATABASE_URL: process.env.DATABASE_URL,
  };

  afterEach(() => {
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = v;
      }
    }
  });

  it("A. Production config rejects missing JWT_SECRET", () => {
    expect(() =>
      validateProductionEnv({
        NODE_ENV: "production",
        SESSION_SECRET: "a_valid_random_production_session_secret_64_chars_1234567890",
      } as NodeJS.ProcessEnv)
    ).toThrow(/JWT_SECRET/i);

    (process.env as any).NODE_ENV = "production";
    delete process.env.JWT_SECRET;
    delete process.env.MANUS_JWT_SECRET;
    expect(() => ENV.cookieSecret).toThrow(/JWT_SECRET/i);
  });

  it("B. Production config rejects placeholder and known-insecure JWT_SECRET values", () => {
    const badSecrets = [
      "short",
      "trinayaa_jwt_secret_token_key_2026",
      "trinayaa_production_session_secret_2026",
      "change_this_to_a_secure_random_64_char_secret_string_in_production",
      "placeholder_jwt_secret_with_at_least_32_characters",
      "dev-secret-do-not-use-in-production-123456",
    ];

    for (const bad of badSecrets) {
      expect(isInsecureProductionSecret(bad)).toBe(true);
      expect(() =>
        validateProductionEnv({
          NODE_ENV: "production",
          JWT_SECRET: bad,
          SESSION_SECRET: "valid_random_production_session_secret_64_chars_1234567890",
        } as NodeJS.ProcessEnv)
      ).toThrow(/JWT_SECRET/i);
    }
  });

  it("C & D. Production config rejects missing or placeholder SESSION_SECRET", () => {
    const validJwt = "9f8e7d6c5b4a3210fedcba98765432109f8e7d6c5b4a3210fedcba9876543210";

    expect(() =>
      validateProductionEnv({
        NODE_ENV: "production",
        JWT_SECRET: validJwt,
      } as NodeJS.ProcessEnv)
    ).toThrow(/SESSION_SECRET/i);

    expect(() =>
      validateProductionEnv({
        NODE_ENV: "production",
        JWT_SECRET: validJwt,
        SESSION_SECRET: "trinayaa_production_session_secret_2026",
      } as NodeJS.ProcessEnv)
    ).toThrow(/SESSION_SECRET/i);

    expect(() =>
      validateProductionEnv({
        NODE_ENV: "production",
        JWT_SECRET: validJwt,
        SESSION_SECRET: "change-me-session-secret-with-32-plus-characters",
      } as NodeJS.ProcessEnv)
    ).toThrow(/SESSION_SECRET/i);
  });

  it("E. Valid production secrets pass and non-production continues to work without production credentials", () => {
    const validJwt = "9f8e7d6c5b4a3210fedcba98765432109f8e7d6c5b4a3210fedcba9876543210";
    const validSession = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809";

    expect(() =>
      validateProductionEnv({
        NODE_ENV: "production",
        JWT_SECRET: validJwt,
        SESSION_SECRET: validSession,
        DATABASE_URL: "file:./data/trinayaa.db",
      } as NodeJS.ProcessEnv)
    ).not.toThrow();

    (process.env as any).NODE_ENV = "test";
    delete process.env.JWT_SECRET;
    delete process.env.MANUS_JWT_SECRET;
    expect(() => validateProductionEnv()).not.toThrow();
    expect(ENV.cookieSecret.length).toBeGreaterThanOrEqual(32);
  });

  it("G. Public platform config never exposes server secrets", () => {
    const testEnv = {
      MANUS_PROJECT_ID: "trinayaa-prod",
      MANUS_API_KEY: "secret_manus_key_do_not_expose",
      JWT_SECRET: "secret_jwt_do_not_expose_98765432109876543210",
      SESSION_SECRET: "secret_session_do_not_expose_98765432109876543210",
      RAZORPAY_KEY_SECRET: "secret_rzp_do_not_expose",
      FAST2SMS_API_KEY: "secret_sms_do_not_expose",
    } as unknown as NodeJS.ProcessEnv;

    const cfg = publicPlatformConfig(testEnv);
    const script = publicPlatformScript(testEnv);

    expect((cfg as any).jwtSecret).toBeUndefined();
    expect((cfg as any).sessionSecret).toBeUndefined();
    for (const secret of [
      testEnv.MANUS_API_KEY,
      testEnv.JWT_SECRET,
      testEnv.SESSION_SECRET,
      testEnv.RAZORPAY_KEY_SECRET,
      testEnv.FAST2SMS_API_KEY,
    ]) {
      expect(script).not.toContain(secret);
    }
  });

  it("H. Runtime resolves to SQLite and rejects incompatible mysql/postgres DATABASE_URL in production", () => {
    const rawDb = db.getDatabase();
    const row = rawDb.prepare("SELECT sqlite_version() as v").get() as any;
    expect(row?.v).toBeTruthy();

    const validJwt = "9f8e7d6c5b4a3210fedcba98765432109f8e7d6c5b4a3210fedcba9876543210";
    const validSession = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809";

    expect(() =>
      validateProductionEnv({
        NODE_ENV: "production",
        JWT_SECRET: validJwt,
        SESSION_SECRET: validSession,
        DATABASE_URL: "mysql://user:pass@localhost:3306/trinayaa",
      } as NodeJS.ProcessEnv)
    ).toThrow(/incompatible DATABASE_URL/i);

    expect(() =>
      validateProductionEnv({
        NODE_ENV: "production",
        JWT_SECRET: validJwt,
        SESSION_SECRET: validSession,
        DATABASE_URL: "postgresql://user:pass@localhost:5432/trinayaa",
      } as NodeJS.ProcessEnv)
    ).toThrow(/incompatible DATABASE_URL/i);
  });

  it("I. docker-compose.yml has no hardcoded secret fallbacks and drizzle.config.ts blocks SQLite targets", () => {
    const compose = fs.readFileSync(path.resolve(process.cwd(), "docker-compose.yml"), "utf-8");
    expect(compose).not.toContain("trinayaa_production_session_secret_2026");
    expect(compose).toContain("SESSION_SECRET=${SESSION_SECRET:?");
    expect(compose).toContain("JWT_SECRET=${JWT_SECRET:?");

    const drizzleCfg = fs.readFileSync(path.resolve(process.cwd(), "drizzle.config.ts"), "utf-8");
    expect(drizzleCfg).toContain('connectionString.startsWith("file:")');
    expect(drizzleCfg).toContain("Incompatible Drizzle target");
  });
});
