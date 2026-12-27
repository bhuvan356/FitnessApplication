import { z } from "zod";

const CONTROL_CHARS_SINGLE_LINE = /[\u0000-\u001F\u007F]/g;
const CONTROL_CHARS_MULTILINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SCRIPT_BLOCK_RE = /<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi;
const HTML_TAG_RE = /<[^>]*>/g;
const DANGEROUS_SCHEME_RE = /\b(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;
const CSV_FORMULA_PREFIX_RE = /^[\s\t\r]*[=+\-@]+/;

/**
 * Client-side live sanitizer for `onChange` handlers.
 * Strips control characters, HTML/script tags, angle brackets, and dangerous
 * URI schemes without stripping normal typing spaces.
 */
export function sanitizeInputLive(
  value: string,
  options?: { multiline?: boolean }
): string {
  const controlRe = options?.multiline
    ? CONTROL_CHARS_MULTILINE
    : CONTROL_CHARS_SINGLE_LINE;

  return value
    .replace(SCRIPT_BLOCK_RE, "")
    .replace(HTML_TAG_RE, "")
    .replace(/[<>]/g, "")
    .replace(DANGEROUS_SCHEME_RE, "")
    .replace(controlRe, "");
}

/**
 * Full text sanitizer used on the server (all API routes & Zod schemas) and on
 * client submit/blur. Trims whitespace and enforces optional maxLength.
 */
export function sanitizeText(
  value: string,
  options?: { multiline?: boolean; maxLength?: number }
): string {
  let cleaned = sanitizeInputLive(value, options).trim();
  if (options?.maxLength && cleaned.length > options.maxLength) {
    cleaned = cleaned.slice(0, options.maxLength);
  }
  return cleaned;
}

/**
 * Threat Model Control T10: Neutralize spreadsheet formula injection in CSV
 * import/export cells by stripping leading formula trigger characters
 * (`=`, `+`, `-`, `@`, tab, CR) after standard text sanitization.
 */
export function sanitizeCsvCell(value: unknown, maxLength = 2000): string {
  if (value === null || value === undefined) return "";
  const cleaned = sanitizeText(String(value), { maxLength });
  return cleaned.replace(CSV_FORMULA_PREFIX_RE, "").trim();
}

/**
 * Safe CSV export cell formatter: neutralizes formula injection and escapes quotes.
 */
export function formatSafeCsvCell(value: unknown): string {
  const safe = sanitizeCsvCell(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function sanitizedRequiredString(
  maxLength: number,
  message = "This field is required.",
  options?: { minLength?: number; multiline?: boolean }
) {
  const minLength = options?.minLength ?? 1;
  return z.preprocess(
    (val) =>
      typeof val === "string"
        ? sanitizeText(val, { multiline: options?.multiline })
        : val,
    z.string().min(minLength, message).max(maxLength)
  );
}

export function sanitizedOptionalString(
  maxLength: number,
  options?: { multiline?: boolean }
) {
  return z.preprocess((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === "string") {
      const cleaned = sanitizeText(val, { multiline: options?.multiline });
      return cleaned.length === 0 ? null : cleaned;
    }
    return val;
  }, z.string().max(maxLength).optional().nullable());
}
