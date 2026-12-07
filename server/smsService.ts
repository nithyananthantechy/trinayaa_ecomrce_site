import crypto from "crypto";

/**
 * TRINAYAA Provider-Independent SMS Gateway Service
 * Supports:
 * 1. MSG91 (Indian transactional DLT-compliant SMS)
 * 2. 2Factor (Indian SMS/OTP gateway)
 * 3. Safe Development / Preview fallback (zero third-party dependency)
 */

export interface SmsSendResult {
  success: boolean;
  provider: "MSG91" | "2FACTOR" | "FAST2SMS" | "DEVELOPMENT_SIMULATION";
  message: string;
  isTestMode: boolean;
  resendCooldownSeconds: number;
  /** In development/test mode only, for automated testing and local preview */
  devOtp?: string;
}

/**
 * Normalizes Indian phone numbers:
 * Strips whitespace, hyphens, and leading +91 / 0 to yield 10-digit format (e.g. 9843212345)
 */
export function normalizeIndianPhone(phone: string): string {
  const cleaned = phone.replace(/[\s\-\(\)\+]/g, "");
  if (cleaned.startsWith("91") && cleaned.length === 12) {
    return cleaned.slice(2);
  }
  if (cleaned.startsWith("0") && cleaned.length === 11) {
    return cleaned.slice(1);
  }
  return cleaned;
}

/**
 * Validates whether string is a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9
 */
export function isValidIndianPhone(phone: string): boolean {
  const normalized = normalizeIndianPhone(phone);
  return /^[6-9]\d{9}$/.test(normalized);
}

/**
 * Generates cryptographically secure 6-digit numeric OTP
 */
export function generateSecureOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Computes SHA-256 hash of OTP for safe database storage
 */
export function hashOtp(otp: string): string {
  return crypto.createHash("sha256").update(otp.trim()).digest("hex");
}

function isConfiguredSecret(val?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return !trimmed.toLowerCase().includes("placeholder");
}

/**
 * Dispatches OTP via configured SMS gateway or safe local development simulator
 */
export async function sendOtpSms(phone: string, otp: string, _purpose = "LOGIN"): Promise<SmsSendResult> {
  const normalized = normalizeIndianPhone(phone);
  if (!isValidIndianPhone(normalized)) {
    throw new Error("Invalid Indian mobile number. Must be 10 digits starting with 6-9.");
  }

  const isProduction = process.env.NODE_ENV === "production";
  const msg91Key = isConfiguredSecret(process.env.MSG91_AUTH_KEY) ? process.env.MSG91_AUTH_KEY!.trim() : "";
  const msg91TemplateId = isConfiguredSecret(process.env.MSG91_TEMPLATE_ID) ? process.env.MSG91_TEMPLATE_ID!.trim() : "";
  const fast2SmsKey = isConfiguredSecret(process.env.FAST2SMS_API_KEY) ? process.env.FAST2SMS_API_KEY!.trim() : "";
  const twoFactorKey = isConfiguredSecret(process.env.TWOFACTOR_API_KEY) ? process.env.TWOFACTOR_API_KEY!.trim() : "";

  const hasExternalCredentials = Boolean(fast2SmsKey || (msg91Key && msg91TemplateId) || twoFactorKey);

  // In production, fail closed immediately if no SMS provider is configured
  if (isProduction && !hasExternalCredentials) {
    console.error("[SMS Service] Production OTP request blocked: no SMS gateway provider is configured.");
    throw new Error("Unable to send OTP. Please try again later.");
  }

  // 1. Check Fast2SMS Integration (Priority for Indian SMS)
  if (fast2SmsKey) {
    try {
      const route = process.env.FAST2SMS_ROUTE || "q";
      const payload: Record<string, any> = {
        route,
        numbers: normalized,
      };

      if (route === "otp") {
        payload.variables_values = otp;
      } else {
        // Quick SMS route (route: 'q')
        payload.message = `Your TRINAYAA verification code is ${otp}. Valid for 5 minutes.`;
      }

      const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2SmsKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as any;
      if (response.ok && (data?.return === true || data?.status_code === 200)) {
        console.log(`[Fast2SMS] ✅ OTP sent to +91 ${normalized} via route "${route}". Request ID: ${data?.request_id || JSON.stringify(data?.message)}`);
        return {
          success: true,
          provider: "FAST2SMS",
          message: "OTP sent successfully to your mobile number via SMS.",
          isTestMode: false,
          resendCooldownSeconds: 60,
        };
      }
      console.warn(`[Fast2SMS Gateway Notice] Code: ${data?.status_code || "N/A"}, Message: ${data?.message || JSON.stringify(data)}`);
    } catch (err) {
      console.error("[Fast2SMS Exception]", err);
    }
  }

  // 2. Check MSG91 Integration
  if (msg91Key && msg91TemplateId) {
    try {
      const response = await fetch("https://control.msg91.com/api/v5/otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authkey: msg91Key,
        },
        body: JSON.stringify({
          template_id: msg91TemplateId,
          mobile: `91${normalized}`,
          otp,
          expiry: 5,
        }),
      });

      const data = (await response.json()) as any;
      if (response.ok && data?.type === "success") {
        return {
          success: true,
          provider: "MSG91",
          message: "OTP sent successfully via MSG91",
          isTestMode: false,
          resendCooldownSeconds: 60,
        };
      }
      console.error("[MSG91 Error]", data);
    } catch (err) {
      console.error("[MSG91 Exception]", err);
    }
  }

  // 2. Check 2Factor Integration
  if (twoFactorKey) {
    try {
      // Use configured template or 2Factor's universal pre-approved DLT template "OTP1"
      const template = process.env.TWOFACTOR_TEMPLATE_NAME || "OTP1";
      const url = `https://2factor.in/API/V1/${twoFactorKey}/SMS/91${normalized}/${otp}/${encodeURIComponent(template)}`;

      const response = await fetch(url, { method: "GET" });
      const data = (await response.json()) as any;
      if (response.ok && data?.Status === "Success") {
        console.log(`[2Factor SMS] ✅ OTP sent to +91 ${normalized} using template "${template}". Gateway ID: ${data?.Details}`);
        return {
          success: true,
          provider: "2FACTOR",
          message: "OTP sent successfully to your mobile number via SMS.",
          isTestMode: false,
          resendCooldownSeconds: 60,
        };
      }
      console.error("[2Factor Error]", data);
    } catch (err) {
      console.error("[2Factor Exception]", err);
    }
  }

  // 4. Production fail-closed when all configured providers fail
  if (isProduction) {
    console.error("[SMS Service] All configured SMS providers failed in production.");
    throw new Error("Unable to send OTP. Please try again later.");
  }

  // 5. Explicit Non-Production Development / Testing Simulation Mode
  // Only reachable when NODE_ENV !== "production"
  console.log(`[SMS Gateway Simulation] Verification OTP for +91 ${normalized}: ${otp} (valid for 5 mins)`);

  return {
    success: true,
    provider: "DEVELOPMENT_SIMULATION",
    message: `Verification code dispatched (Test mode active: ${otp})`,
    isTestMode: true,
    resendCooldownSeconds: 60,
    devOtp: otp,
  };
}
