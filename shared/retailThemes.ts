export type RetailThemeKey =
  | "classic_botanical"
  | "crimson_charcoal"
  | "terracotta_obsidian"
  | "indigo_coral"
  | `custom:${string}`;

export interface RetailBranchTheme {
  key: RetailThemeKey;
  label: string;
  subtitle: string;
  fontLabel: string;
  fontFamily: string;
  swatches: [string, string, string, string, string];
  primary: string;
  primaryHover: string;
  secondary: string;
  dark: string;
  muted: string;
  surface: string;
  pageBg: string;
  cardBg: string;
  border: string;
  headerBg: string;
  headerText: string;
  badgeBg: string;
  badgeText: string;
}

export const RETAIL_BRANCH_THEMES: Record<
  "classic_botanical" | "crimson_charcoal" | "terracotta_obsidian" | "indigo_coral",
  RetailBranchTheme
> = {
  classic_botanical: {
    key: "classic_botanical",
    label: "TRINAYAA Botanical (Head Store)",
    subtitle: "Heritage Forest Green & Warm Sand",
    fontLabel: "Inter & Serif",
    fontFamily: "inherit",
    swatches: ["#123D28", "#E2BA89", "#0B2D1D", "#64748B", "#FAF8F2"],
    primary: "#123D28",
    primaryHover: "#1E5638",
    secondary: "#E2BA89",
    dark: "#0B2D1D",
    muted: "#64748B",
    surface: "#FAF8F2",
    pageBg: "#F8FAFC",
    cardBg: "#FFFFFF",
    border: "#E2E8F0",
    headerBg: "#123D28",
    headerText: "#FBF8F0",
    badgeBg: "#065F46",
    badgeText: "#D1FAE5",
  },
  crimson_charcoal: {
    key: "crimson_charcoal",
    label: "Crimson & Charcoal",
    subtitle: "Modern Crimson, Peach & Obsidian",
    fontLabel: "Space Grotesk",
    fontFamily: "'Space Grotesk', system-ui, sans-serif",
    swatches: ["#C92C2E", "#FF9D73", "#1F2124", "#979797", "#FFFFFF"],
    primary: "#C92C2E",
    primaryHover: "#A82224",
    secondary: "#FF9D73",
    dark: "#1F2124",
    muted: "#979797",
    surface: "#F4F4F5",
    pageBg: "#F5F5F6",
    cardBg: "#FFFFFF",
    border: "#E4E4E7",
    headerBg: "#1F2124",
    headerText: "#FFFFFF",
    badgeBg: "#C92C2E",
    badgeText: "#FFFFFF",
  },
  terracotta_obsidian: {
    key: "terracotta_obsidian",
    label: "Terracotta & Obsidian",
    subtitle: "Warm Amber, Burnt Copper & Charcoal",
    fontLabel: "Space Grotesk",
    fontFamily: "'Space Grotesk', system-ui, sans-serif",
    swatches: ["#B45309", "#F59E0B", "#1C1917", "#78716C", "#FFFFFF"],
    primary: "#B45309",
    primaryHover: "#92400E",
    secondary: "#F59E0B",
    dark: "#1C1917",
    muted: "#78716C",
    surface: "#FAF5F0",
    pageBg: "#F7F5F2",
    cardBg: "#FFFFFF",
    border: "#E7E5E4",
    headerBg: "#1C1917",
    headerText: "#FFFFFF",
    badgeBg: "#B45309",
    badgeText: "#FEF3C7",
  },
  indigo_coral: {
    key: "indigo_coral",
    label: "Royal Indigo & Coral",
    subtitle: "Deep Indigo, Coral Accent & Slate",
    fontLabel: "Space Grotesk",
    fontFamily: "'Space Grotesk', system-ui, sans-serif",
    swatches: ["#312E81", "#FB7185", "#111827", "#6B7280", "#FFFFFF"],
    primary: "#312E81",
    primaryHover: "#252269",
    secondary: "#FB7185",
    dark: "#111827",
    muted: "#6B7280",
    surface: "#F3F4F6",
    pageBg: "#F8FAFC",
    cardBg: "#FFFFFF",
    border: "#E5E7EB",
    headerBg: "#111827",
    headerText: "#FFFFFF",
    badgeBg: "#312E81",
    badgeText: "#FFE4E6",
  },
};

export const RETAIL_THEME_LIST: RetailBranchTheme[] = [
  RETAIL_BRANCH_THEMES.crimson_charcoal,
  RETAIL_BRANCH_THEMES.terracotta_obsidian,
  RETAIL_BRANCH_THEMES.indigo_coral,
  RETAIL_BRANCH_THEMES.classic_botanical,
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    const color = light - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [31, 33, 36];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function darkenHex(hex: string, amount = 18): string {
  const [r, g, b] = hexToRgb(hex);
  const toHex = (v: number) => clamp(v - amount, 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

export function isValidHexColor(hex: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(hex.trim());
}

export function buildCustomRetailTheme(params: {
  primary: string;
  secondary: string;
  dark?: string;
  label?: string;
}): RetailBranchTheme {
  const primary = isValidHexColor(params.primary) ? params.primary.toUpperCase() : "#3D5A58";
  const secondary = isValidHexColor(params.secondary) ? params.secondary.toUpperCase() : "#D9B99B";
  const dark = params.dark && isValidHexColor(params.dark) ? params.dark.toUpperCase() : "#1F2124";
  const safeLabel = (params.label || "Bespoke Elegant Palette").replace(/[|:]/g, " ").trim();
  const key: RetailThemeKey = `custom:${primary}:${secondary}:${dark}:${safeLabel}`;

  return {
    key,
    label: safeLabel,
    subtitle: "AI-Curated Unique Branch Palette",
    fontLabel: "Space Grotesk",
    fontFamily: "'Space Grotesk', system-ui, sans-serif",
    swatches: [primary, secondary, dark, "#8C8F94", "#FFFFFF"],
    primary,
    primaryHover: darkenHex(primary, 20),
    secondary,
    dark,
    muted: "#71757A",
    surface: "#F6F6F4",
    pageBg: "#F4F5F6",
    cardBg: "#FFFFFF",
    border: "#E4E4E7",
    headerBg: dark,
    headerText: "#FFFFFF",
    badgeBg: primary,
    badgeText: "#FFFFFF",
  };
}

export function parseCustomRetailTheme(themeKey: string): RetailBranchTheme | null {
  if (!themeKey.startsWith("custom:")) return null;
  const parts = themeKey.split(":");
  if (parts.length < 4) return null;
  const [, primary, secondary, dark, ...labelParts] = parts;
  return buildCustomRetailTheme({
    primary,
    secondary,
    dark,
    label: labelParts.join(" ") || "Bespoke Elegant Palette",
  });
}

export function getRetailTheme(
  themeKey?: string | null,
  branchCode?: string | null
): RetailBranchTheme {
  if (themeKey) {
    if (themeKey in RETAIL_BRANCH_THEMES) {
      return RETAIL_BRANCH_THEMES[
        themeKey as keyof typeof RETAIL_BRANCH_THEMES
      ];
    }
    if (themeKey.startsWith("custom:")) {
      const parsed = parseCustomRetailTheme(themeKey);
      if (parsed) return parsed;
    }
  }
  if (branchCode && branchCode.toUpperCase().trim() === "ERODE_HQ") {
    return RETAIL_BRANCH_THEMES.classic_botanical;
  }
  return RETAIL_BRANCH_THEMES.crimson_charcoal;
}

const ELEGANT_PALETTE_NAMES = [
  "Sage & Warm Linen",
  "Oceanic Slate & Sand",
  "Mulberry & Champagne",
  "Tealwood & Ivory",
  "Espresso & Rose Gold",
  "Nordic Pine & Mist",
  "Burgundy & Cashmere",
  "Cobalt & Soft Apricot",
  "Olive & Travertine",
  "Plum & Pearl",
  "Bronze & Alabaster",
  "Steel Blue & Clay",
  "Eucalyptus & Oat",
  "Garnet & Silk",
  "Cedar & Sandstone",
  "Midnight & Blush",
];

/**
 * Generates a subtle, refined, high-contrast retail theme that does not repeat
 * any primary color already used by existing branches (supports 30–100+ branches).
 */
export function generateUniqueElegantTheme(
  existingBranches: Array<{ code?: string; themeKey?: string | null } | null | undefined>,
  seedOffset = 0
): RetailBranchTheme {
  const usedPrimaries = existingBranches
    .filter((b): b is { code?: string; themeKey?: string | null } => Boolean(b))
    .map((b) => getRetailTheme(b.themeKey, b.code).primary);

  const darkBases = ["#1F2124", "#1C1E22", "#1E1D20", "#1B2021", "#201E1C"];

  // Try up to 160 golden-angle steps to find a perceptually distinct, subtle & elegant color
  let bestCandidate: RetailBranchTheme | null = null;
  let bestMinDistance = -1;

  for (let i = 0; i < 160; i++) {
    const idx = i + seedOffset + usedPrimaries.length;
    // Golden angle distribution across the color wheel
    const hue = (idx * 137.508 + 18) % 360;
    // Subtle, refined saturation (36% - 54%) and deep professional lightness (27% - 37%)
    const sat = 38 + ((idx * 11) % 16);
    const light = 28 + ((idx * 7) % 10);
    const primary = hslToHex(hue, sat, light);

    // Harmonious warm/soft muted accent
    const secHue = (hue + 38 + ((idx * 17) % 24)) % 360;
    const secondary = hslToHex(secHue, 48, 76);
    const dark = darkBases[idx % darkBases.length];
    const label = `${ELEGANT_PALETTE_NAMES[idx % ELEGANT_PALETTE_NAMES.length]} #${usedPrimaries.length + 1}`;

    const minDist =
      usedPrimaries.length === 0
        ? 999
        : Math.min(...usedPrimaries.map((usedHex) => colorDistance(primary, usedHex)));

    if (minDist >= 42) {
      return buildCustomRetailTheme({ primary, secondary, dark, label });
    }

    if (minDist > bestMinDistance) {
      bestMinDistance = minDist;
      bestCandidate = buildCustomRetailTheme({ primary, secondary, dark, label });
    }
  }

  return (
    bestCandidate ||
    buildCustomRetailTheme({
      primary: "#3D5A58",
      secondary: "#D9B99B",
      dark: "#1F2124",
      label: "Sage & Warm Linen",
    })
  );
}

export function pickNextRetailThemeKey(
  existingBranches: Array<{ code?: string; themeKey?: string | null } | null | undefined>
): RetailThemeKey {
  const usedKeys = new Set(
    existingBranches
      .filter((b): b is { code?: string; themeKey?: string | null } => Boolean(b))
      .map((b) => getRetailTheme(b.themeKey, b.code).key)
  );
  const presets: Array<"crimson_charcoal" | "terracotta_obsidian" | "indigo_coral"> = [
    "crimson_charcoal",
    "terracotta_obsidian",
    "indigo_coral",
  ];
  const unusedPreset = presets.find((key) => !usedKeys.has(key));
  if (unusedPreset) return unusedPreset;
  return generateUniqueElegantTheme(existingBranches).key;
}
