import "dotenv/config";

// Detect launch mode accurately:
if (process.env.npm_lifecycle_event === "start" || (process.argv[1] && process.argv[1].includes("dist"))) {
  process.env.NODE_ENV = "production";
} else if (process.env.npm_lifecycle_event === "dev" || process.argv.some(arg => arg.includes("tsx"))) {
  process.env.NODE_ENV = "development";
}
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { validateProductionEnv } from "./env";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { sdk } from "./sdk";
import { handleTelegramUpdate, initTelegramNotifications, startTelegramPolling } from "../telegram";
import * as db from "../db";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";

// Simple in-memory rate limiter for sensitive endpoints
interface RateLimitRecord {
  count: number;
  resetAt: number;
}
const rateLimitStore = new Map<string, RateLimitRecord>();

function createRateLimiter(maxRequests: number, windowMs = 60000) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || "127.0.0.1";
    const key = `${ip}:${req.baseUrl || ""}${req.path}`;
    const now = Date.now();
    const record = rateLimitStore.get(key);

    if (!record || now > record.resetAt) {
      if (!record && rateLimitStore.size >= 10000) {
        const oldestKey = rateLimitStore.keys().next().value;
        if (oldestKey !== undefined) rateLimitStore.delete(oldestKey);
      }
      rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    record.count++;
    if (record.count > maxRequests) {
      res.setHeader("Retry-After", Math.ceil((record.resetAt - now) / 1000));
      return res.status(429).json({ error: "Too many requests. Please wait a moment before trying again." });
    }

    return next();
  };
}

function isValidImageMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === ".png") {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === ".webp") {
    return buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startServer() {
  validateProductionEnv();
  initTelegramNotifications();
  startTelegramPolling();
  const app = express();
  const server = createServer(app);

  // Security: Disable express server banner & trust reverse proxy for accurate client IP rate limiting
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Security: Standard HTTP protection headers
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'self'; object-src 'none'; base-uri 'self'");
    if (process.env.NODE_ENV === "production" || req.secure || req.headers["x-forwarded-proto"] === "https") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
  });

  // Configure bounded body parser globally (2MB) — dedicated 15MB parser used only for /api/upload
  app.use(
    express.json({
      limit: "2mb",
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ limit: "2mb", extended: true }));

  // Serve static uploads with strict non-executable headers and caching
  const uploadsDir = path.resolve(process.cwd(), "client", "public", "uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use(
    "/uploads",
    express.static(uploadsDir, {
      maxAge: "1d",
      setHeaders: (res) => {
        res.setHeader("Content-Security-Policy", "default-src 'none'");
        res.setHeader("X-Content-Type-Options", "nosniff");
      },
    })
  );

  // Serve static images (including AI generated product images)
  const imagesDir = path.resolve(process.cwd(), "client", "public", "images");
  if (!fs.existsSync(imagesDir)) {
    fs.mkdirSync(imagesDir, { recursive: true });
  }
  app.use("/images", express.static(imagesDir, { maxAge: "1d" }));

  // Health check endpoints (Liveness & Readiness probe)
  const healthCheckHandler = (_req: express.Request, res: express.Response) => {
    res.json({
      status: "ok",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      service: "trinayaa-storefront-api",
      version: "1.0.0"
    });
  };
  app.get("/health", healthCheckHandler);
  app.get("/api/health", healthCheckHandler);

  // Platform config
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });

  // Rate limiter instances for sensitive endpoints & API flood protection
  const uploadLimiter = createRateLimiter(30, 60000); // 30 uploads/min
  const webhookLimiter = createRateLimiter(120, 60000); // 120 webhook calls/min
  const apiLimiter = createRateLimiter(1200, 60000); // 1200 API requests/min per IP
  const uploadJsonParser = express.json({ limit: "15mb" });

  // ==========================================
  // IMAGE UPLOAD API WITH AUTH, MAGIC-BYTE VALIDATION & RATE LIMITING
  // ==========================================
  app.post("/api/upload", uploadLimiter, uploadJsonParser, async (req, res) => {
    try {
      const authedUser = await sdk.authenticateRequest(req).catch(() => null);
      if (!authedUser) {
        return res.status(401).json({ error: "Authentication required to upload files." });
      }

      const { fileName, fileData, mimeType } = req.body;
      if (!fileData || typeof fileData !== "string") {
        return res.status(400).json({ error: "No file data provided." });
      }

      // Allowed MIME types & extensions
      const allowedMimes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
      if (mimeType && !allowedMimes.includes(String(mimeType).toLowerCase())) {
        return res.status(400).json({ error: "Invalid image format. Allowed: PNG, JPEG, WEBP." });
      }

      const rawExt = path.extname(String(fileName || "image.png")).toLowerCase() || ".png";
      const allowedExts = [".png", ".jpg", ".jpeg", ".webp"];
      if (!allowedExts.includes(rawExt)) {
        return res.status(400).json({ error: "Invalid file extension. Allowed: .png, .jpg, .jpeg, .webp." });
      }

      // Convert base64 data to buffer
      const base64Data = fileData.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(base64Data, "base64");

      // Validate size (max 10MB) & image magic bytes
      if (buffer.length > 10 * 1024 * 1024) {
        return res.status(400).json({ error: "Image file exceeds maximum allowed size (10 MB)." });
      }
      if (!isValidImageMagicBytes(buffer, rawExt)) {
        return res.status(400).json({ error: "Uploaded file content does not match a valid PNG, JPEG, or WEBP image." });
      }

      // Generate sanitized unique filename
      const cleanName = `trn_${Date.now()}_${crypto.randomBytes(4).toString("hex")}${rawExt}`;
      const filePath = path.join(uploadsDir, cleanName);

      fs.writeFileSync(filePath, buffer);

      return res.json({
        success: true,
        url: `/uploads/${cleanName}`,
        fileName: cleanName,
        size: buffer.length,
      });
    } catch (err: any) {
      console.error("[Upload Error]:", err);
      return res.status(500).json({ error: "File upload failed: " + err.message });
    }
  });

  // ==========================================
  // TELEGRAM BOT WEBHOOK (RATE LIMITED)
  // ==========================================
  app.post("/api/webhooks/telegram", webhookLimiter, async (req, res) => {
    try {
      const secret = process.env.TELEGRAM_WEBHOOK_SECRET || "";
      const hasSecret = Boolean(secret && !secret.includes("placeholder") && !secret.includes("PLACEHOLDER"));
      if (hasSecret || process.env.NODE_ENV === "production") {
        const headerToken = String(req.headers["x-telegram-bot-api-secret-token"] || "");
        if (!hasSecret || !headerToken || !timingSafeStringEqual(headerToken, secret)) {
          return res.status(401).json({ ok: false, error: "Unauthorized: Invalid webhook secret token" });
        }
      }
      const result = await handleTelegramUpdate(req.body);
      return res.json(result);
    } catch (err: any) {
      console.error("[Telegram Webhook Error]:", err);
      return res.status(200).json({ ok: false, error: err.message });
    }
  });

  // ==========================================
  // RAZORPAY PAYMENT WEBHOOK (IDEMPOTENT & RATE LIMITED)
  // ==========================================
  app.post("/api/webhooks/razorpay", webhookLimiter, (req, res) => {
    try {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET || "placeholder_webhook_secret_value";
      const signature = String(req.headers["x-razorpay-signature"] || "");
      const hasSecret = Boolean(secret && !secret.includes("placeholder") && !secret.includes("PLACEHOLDER"));

      // Verify webhook HMAC (always required when secret is configured or in production)
      if (hasSecret || process.env.NODE_ENV === "production") {
        if (!hasSecret || !signature) {
          return res.status(400).json({ error: "Missing webhook signature or secret configuration" });
        }
        const rawBody = (req as any).rawBody;
        if (!rawBody || !Buffer.isBuffer(rawBody)) {
          return res.status(400).json({ error: "Missing raw request body for webhook verification" });
        }
        const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
        if (!timingSafeStringEqual(signature, expected)) {
          return res.status(400).json({ error: "Invalid webhook signature" });
        }
      }

      const event = req.body?.event;
      const paymentEntity = req.body?.payload?.payment?.entity;
      const razorpayOrderId = paymentEntity?.order_id || req.body?.payload?.order?.entity?.id;
      const razorpayPaymentId = paymentEntity?.id;

      if (!razorpayOrderId) {
        return res.json({ status: "ignored", reason: "No order ID in payload" });
      }

      const dbInstance = db.getDatabase();
      const order = dbInstance.prepare("SELECT id, total, paymentStatus, orderStatus FROM orders WHERE razorpayOrderId = ?").get(razorpayOrderId) as any;
      if (!order) {
        return res.json({ status: "ignored", reason: "Order not found" });
      }

      if (event === "order.paid" || event === "payment.captured") {
        if (typeof paymentEntity?.amount === "number") {
          const expectedPaise = Math.round(Number(order.total || 0) * 100);
          if (paymentEntity.amount !== expectedPaise) {
            return res.status(400).json({ error: "Webhook payment amount mismatch" });
          }
        }
        // Idempotent: confirm payment & deduct stock
        db.ordersRepo.confirmPayment(order.id, {
          gatewayPaymentId: razorpayPaymentId,
          rawResponse: req.body,
        });
      } else if (event === "payment.failed") {
        const errorDesc = paymentEntity?.error_description || "Payment failed at Razorpay gateway";
        db.ordersRepo.recordPaymentFailure(order.id, {
          reason: errorDesc,
          rawResponse: req.body,
        });
      } else if (event === "refund.processed") {
        db.ordersRepo.updateStatus(order.id, "Refunded", "Refund processed via Razorpay Webhook", "Razorpay Webhook");
      }

      return res.json({ status: "ok", event });
    } catch (err: any) {
      console.error("[Razorpay Webhook Error]:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // ==========================================
  // TECHNICAL SEO: DYNAMIC SITEMAP.XML
  // ==========================================
  app.get("/sitemap.xml", (_req, res) => {
    try {
      const dbInstance = db.getDatabase();
      const products = dbInstance.prepare("SELECT slug, updatedAt, status FROM products WHERE status = 'Published'").all() as any[];
      const categories = dbInstance.prepare("SELECT slug FROM categories WHERE isVisible = 1").all() as any[];
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://trinayaa.in";
      const now = new Date().toISOString().split("T")[0];

      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
      xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

      // Static indexable routes
      const staticPages = [
        { path: "/", priority: "1.0", changefreq: "daily" },
        { path: "/products", priority: "0.9", changefreq: "daily" },
        { path: "/about", priority: "0.8", changefreq: "monthly" },
        { path: "/contact", priority: "0.8", changefreq: "monthly" },
        { path: "/track-order", priority: "0.8", changefreq: "weekly" },
        { path: "/policies/shipping", priority: "0.7", changefreq: "monthly" },
        { path: "/policies/returns", priority: "0.7", changefreq: "monthly" },
        { path: "/policies/privacy", priority: "0.6", changefreq: "monthly" },
        { path: "/policies/terms", priority: "0.6", changefreq: "monthly" },
      ];

      for (const p of staticPages) {
        xml += `  <url>\n    <loc>${baseUrl}${p.path}</loc>\n    <lastmod>${now}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>\n`;
      }

      // Categories (clean path URLs)
      for (const cat of categories) {
        xml += `  <url>\n    <loc>${baseUrl}/categories/${cat.slug}</loc>\n    <lastmod>${now}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
      }

      // Products (clean path URLs for all 162 published items)
      for (const prod of products) {
        const lastMod = prod.updatedAt ? prod.updatedAt.split("T")[0] : now;
        xml += `  <url>\n    <loc>${baseUrl}/products/${prod.slug}</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.9</priority>\n  </url>\n`;
      }

      xml += `</urlset>`;
      res.header("Content-Type", "application/xml; charset=utf-8").send(xml);
    } catch (err) {
      console.error("[Sitemap Error]:", err);
      res.status(500).send("Error generating sitemap");
    }
  });

  // ==========================================
  // TECHNICAL SEO: ROBOTS.TXT
  // ==========================================
  app.get("/robots.txt", (_req, res) => {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://trinayaa.in";
    const robots = `User-agent: *
Allow: /
Allow: /products
Allow: /products/*
Allow: /categories/*
Allow: /about
Allow: /contact
Allow: /track-order
Allow: /policies/*
Allow: /images/*
Allow: /assets/*
Allow: /uploads/*
Disallow: /admin
Disallow: /admin/*
Disallow: /cart
Disallow: /checkout
Disallow: /account
Disallow: /api/
Disallow: /api/*

Sitemap: ${baseUrl}/sitemap.xml
`;
    res.header("Content-Type", "text/plain; charset=utf-8").send(robots);
  });

  // ==========================================
  // ANSWER ENGINE OPTIMIZATION (AEO): LLMS.TXT
  // ==========================================
  app.get("/llms.txt", (_req, res) => {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://trinayaa.in";
    const content = `# TRINAYAA ENTERPRISES — Pure Seeds · Raw Powders · True Herbs

> TRINAYAA Enterprises is a premier botanical wellness brand and traditional apothecary rooted in Erode, Tamil Nadu, India.
> Official Website: ${baseUrl}
> Brand Philosophy: "Pure Seeds. Raw Powders. True Herbs. Good ingredients need nothing extra."

## About the Brand
TRINAYAA provides authentic single-ingredient botanicals, traditional herbal powders, and whole natural seeds sourced directly through ethical grower partnerships across Tamil Nadu. All ingredients are meticulously cleaned, naturally sun-dried, stone-ground where applicable, and hygienically packaged with zero artificial colors, synthetic fragrances, chemical preservatives, or fillers.

## Canonical Website Entry Points
- Homepage: ${baseUrl}/
- Complete Catalogue (162 Botanicals): ${baseUrl}/products
- About TRINAYAA: ${baseUrl}/about
- Customer Support & Contact: ${baseUrl}/contact
- Live Order Tracking: ${baseUrl}/track-order

## Core Product Categories
1. Natural Seeds: Pure aromatic cumin, kalonji (black seed), peepal seeds, fenugreek seeds, and unadulterated botanical seeds (${baseUrl}/categories/natural-seeds)
2. Raw Powders: Pure stone-ground herbal powders including Moringa leaf powder, Amla powder, Ashwagandha, and Licorice (${baseUrl}/categories/raw-powders)
3. True Herbs: Whole botanical roots, stems, and petals including Licorice Root (அதிமதுரம்), Dried Hibiscus Flower petals, and single-origin plants (${baseUrl}/categories/herbs)
4. Health Care: Vitality botanicals and traditional tonics (${baseUrl}/categories/health-care)
5. Hair Care: Herbal hair nourishing ingredients including Shikakai, Bringharaj, and Amla (${baseUrl}/categories/hair-care)
6. Skin Care: Natural botanical clays and purifying powders (${baseUrl}/categories/skin-care)
7. Wellness Drinks: Traditional herbal teas and rejuvenating infusions (${baseUrl}/categories/welness-drinks)
8. Spices & Culinary: Single-origin natural culinary herbs (${baseUrl}/categories/spices-culinary)
9. Aromatherapy & Incense: Pure botanical resins and aromatic woods (${baseUrl}/categories/aromatherapy-incense)

## Sourcing & Quality Standards
- Origin: Small-batch direct farm sourcing in Tamil Nadu, India.
- Processing: Traditional slow-drying and fine stone-milling.
- Safety: Natural packaging with tamper-evident individual food-grade pouches.
- Medical Disclaimer: TRINAYAA botanicals are traditional single-ingredient dietary and wellness products. They are not intended to diagnose, treat, cure, or prevent any medical condition.

## Ordering, Shipping & Customer Service Policies
- Delivery Coverage: Pan-India tracked delivery across all Indian pin codes.
- Shipping Fee: Free tracked delivery on orders above ₹799; standard delivery fee ₹60 for orders below ₹799.
- Dispatch Location: Erode, Tamil Nadu – 638002.
- Delivery Time: 2–5 business days via standard courier partners.
- Payment Methods: 100% secure payments via Razorpay (UPI, Google Pay, PhonePe, Paytm, Debit/Credit Cards, NetBanking).
- Return Policy: 7-day replacement guarantee on damaged or defective items.
- Full Policies:
  - Shipping Policy: ${baseUrl}/policies/shipping
  - Return & Refund Policy: ${baseUrl}/policies/returns
  - Privacy Policy: ${baseUrl}/policies/privacy
  - Terms & Conditions: ${baseUrl}/policies/terms

## Contact Details
- Entity: TRINAYAA ENTERPRISES
- Headquarters: Erode, Tamil Nadu – 638002, India
- Email: support@trinayaa.in
- Telephone: +91 98765 43210
- Languages Supported: English, Tamil (தமிழ்)
`;
    res.header("Content-Type", "text/markdown; charset=utf-8").send(content);
  });

  registerOAuthRoutes(app);

  // tRPC API (with bounded rate limiting)
  app.use(
    "/api/trpc",
    apiLimiter,
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // Development vs Production
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", (error) => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => {
    console.log(`\n🌿 TRINAYAA Server is running in ${process.env.NODE_ENV || "production"} mode!`);
    console.log(`   ➜ Local:   http://localhost:${port}/`);
    console.log(`   ➜ Admin:   http://localhost:${port}/admin`);
    console.log(`   ➜ Health:  http://localhost:${port}/health\n`);
  });
}

startServer().catch((error) => {
  console.error(error);
  process.exit(1);
});
