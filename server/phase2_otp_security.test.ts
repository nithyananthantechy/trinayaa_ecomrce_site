import { describe, expect, it, afterEach, vi } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";
import { generateSecureOtp, hashOtp, sendOtpSms } from "./smsService";

function createMockContext(ipSuffix = Math.floor(Math.random() * 200) + 1) {
  const cookies: Record<string, any> = {};
  return {
    ctx: {
      user: null,
      req: {
        protocol: "https",
        headers: {
          "x-forwarded-for": `10.20.30.${ipSuffix}`,
        },
        socket: { remoteAddress: `10.20.30.${ipSuffix}` },
      } as any,
      res: {
        cookie: (name: string, val: any, opts: any) => {
          cookies[name] = { val, opts };
        },
        clearCookie: (name: string) => {
          delete cookies[name];
        },
      } as any,
    },
    cookies,
  };
}

function makeTestPhone(seed: number): string {
  // Valid 10-digit Indian mobile number starting with 9
  return "9" + String(seed).slice(-9).padStart(9, "1");
}

describe("TRINAYAA Phase 2 — OTP Authentication Security Hardening", () => {
  const origEnv = {
    NODE_ENV: process.env.NODE_ENV,
    FAST2SMS_API_KEY: process.env.FAST2SMS_API_KEY,
    MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY,
    MSG91_TEMPLATE_ID: process.env.MSG91_TEMPLATE_ID,
    TWOFACTOR_API_KEY: process.env.TWOFACTOR_API_KEY,
    JWT_SECRET: process.env.JWT_SECRET,
    SESSION_SECRET: process.env.SESSION_SECRET,
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const [key, val] of Object.entries(origEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  function clearSmsEnv() {
    delete process.env.FAST2SMS_API_KEY;
    delete process.env.MSG91_AUTH_KEY;
    delete process.env.MSG91_TEMPLATE_ID;
    delete process.env.TWOFACTOR_API_KEY;
  }

  it("A. Production + no SMS credentials fails closed and never exposes devOtp", async () => {
    (process.env as any).NODE_ENV = "production";
    clearSmsEnv();

    const phone = makeTestPhone(Date.now() + 1);
    const { ctx } = createMockContext(11);
    const caller = appRouter.createCaller(ctx);

    await expect(sendOtpSms(phone, "123456", "LOGIN")).rejects.toThrow(/Unable to send OTP/i);
    await expect(caller.auth.requestOtp({ phone, purpose: "LOGIN" })).rejects.toThrow(
      /Unable to send OTP/i
    );
  });

  it("B & E. Production + configured SMS provider sends OTP and never exposes devOtp/otp/generatedOtp", async () => {
    (process.env as any).NODE_ENV = "production";
    clearSmsEnv();
    process.env.FAST2SMS_API_KEY = "live_fast2sms_secret_key_999";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ return: true, status_code: 200, request_id: "req_123" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const phone = makeTestPhone(Date.now() + 2);
    const { ctx } = createMockContext(12);
    const caller = appRouter.createCaller(ctx);

    const res = await caller.auth.requestOtp({ phone, purpose: "LOGIN" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.success).toBe(true);
    expect(res.isTestMode).toBe(false);
    expect("devOtp" in res).toBe(false);
    expect("otp" in res).toBe(false);
    expect("generatedOtp" in res).toBe(false);
    expect((res as any).devOtp).toBeUndefined();
    expect(res.message).not.toMatch(/\d{6}/);
  });

  it("C. Production + all configured SMS providers fail -> fails closed without returning OTP or secrets", async () => {
    (process.env as any).NODE_ENV = "production";
    clearSmsEnv();
    process.env.FAST2SMS_API_KEY = "secret_fast2sms_key_abc";
    process.env.TWOFACTOR_API_KEY = "secret_twofactor_key_xyz";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ message: "Provider internal error" }),
      })
    );

    const phone = makeTestPhone(Date.now() + 3);
    const { ctx } = createMockContext(13);
    const caller = appRouter.createCaller(ctx);

    let caught: any = null;
    try {
      await caller.auth.requestOtp({ phone, purpose: "LOGIN" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeTruthy();
    expect(caught.message).toBe("Unable to send OTP. Please try again later.");
    expect(caught.message).not.toContain("secret_fast2sms_key_abc");
    expect(caught.message).not.toContain("secret_twofactor_key_xyz");

    // Failed dispatch must invalidate the generated OTP so it cannot be used
    const active = db.authOtpsRepo.getLatestActive(phone, "LOGIN");
    expect(active).toBeUndefined();
  });

  it("D. Non-production + no SMS provider preserves explicit development/test simulation", async () => {
    (process.env as any).NODE_ENV = "test";
    clearSmsEnv();

    const phone = makeTestPhone(Date.now() + 4);
    const { ctx } = createMockContext(14);
    const caller = appRouter.createCaller(ctx);

    const res = await caller.auth.requestOtp({ phone, purpose: "LOGIN" });
    expect(res.success).toBe(true);
    expect(res.isTestMode).toBe(true);
    expect(res.devOtp).toMatch(/^\d{6}$/);
  });

  it("F. Expired OTP fails verification", async () => {
    const phone = makeTestPhone(Date.now() + 5);
    const otp = generateSecureOtp();
    db.authOtpsRepo.create(phone, hashOtp(otp), "LOGIN", -60); // already expired

    const { ctx } = createMockContext(15);
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.auth.verifyOtp({ phone, otp, purpose: "LOGIN" })
    ).rejects.toThrow(/invalid or has expired/i);
  });

  it("G & H. Invalid OTP fails and locks out after 5 failed attempts", async () => {
    const phone = makeTestPhone(Date.now() + 6);
    const validOtp = generateSecureOtp();
    db.authOtpsRepo.create(phone, hashOtp(validOtp), "LOGIN", 300);

    const { ctx } = createMockContext(16);
    const caller = appRouter.createCaller(ctx);

    for (let i = 0; i < 5; i++) {
      await expect(
        caller.auth.verifyOtp({ phone, otp: "000000", purpose: "LOGIN" })
      ).rejects.toThrow(/incorrect verification code/i);
    }

    // Even the valid OTP must now be rejected after 5 failed attempts
    await expect(
      caller.auth.verifyOtp({ phone, otp: validOtp, purpose: "LOGIN" })
    ).rejects.toThrow(/invalid or has expired|maximum verification attempts/i);
  });

  it("I & J. Successful OTP verification issues session and blocks OTP replay", async () => {
    (process.env as any).NODE_ENV = "production";
    process.env.JWT_SECRET = "trinayaa_test_jwt_secret_for_otp_phase2_32chars";
    process.env.SESSION_SECRET = "trinayaa_test_jwt_secret_for_otp_phase2_32chars";

    const phone = makeTestPhone(Date.now() + 7);
    const validOtp = generateSecureOtp();
    db.authOtpsRepo.create(phone, hashOtp(validOtp), "LOGIN", 300);

    const { ctx, cookies } = createMockContext(17);
    const caller = appRouter.createCaller(ctx);

    const verifyRes = await caller.auth.verifyOtp({
      phone,
      otp: validOtp,
      purpose: "LOGIN",
      name: "Phase2 OTP User",
    });

    expect(verifyRes.user.phone).toBe(phone);
    expect(verifyRes.token).toBeTruthy();
    expect(Object.keys(cookies).length).toBeGreaterThan(0);

    // Replay with the exact same OTP must fail
    await expect(
      caller.auth.verifyOtp({
        phone,
        otp: validOtp,
        purpose: "LOGIN",
      })
    ).rejects.toThrow(/invalid or has expired|already been used/i);
  });
});
