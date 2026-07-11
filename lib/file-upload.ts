/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * File Upload Utility — Server Side
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Decodes base64 data URLs from the client and writes them to temp files
 * so Playwright can upload them to form fields.
 *
 * Flow:
 *   1. Client converts File → base64 data URL (using fileToBase64)
 *   2. Sends base64 data in API request JSON body
 *   3. Server decodes base64 → writes to temp file
 *   4. Passes temp file path to autoFillJobForm() / submitFormAfterApproval()
 *   5. Server cleans up temp files after completion
 *
 * @example
 * ```ts
 * import { saveBase64Files, cleanupTempFiles } from "@/lib/file-upload";
 *
 * const tempFiles = await saveBase64Files(body.files);
 * // Use tempFiles (has resume, photo, certificates paths)
 * const result = await autoFillJobForm(url, fields, profile, tempFiles);
 * cleanupTempFiles(tempFiles);
 * ```
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { logger } from "@/lib/logger";

// ─── Types ───────────────────────────────────────────────────────────────────

/** Map of file categories to local filesystem paths */
export interface LocalFilePaths {
  resume?: string;
  photo?: string;
  transcript?: string;
  coverLetter?: string;
  certificates?: string[];
  documents?: string[];
  [key: string]: string | string[] | undefined;
}

// ─── Temp Directory ──────────────────────────────────────────────────────────

const TEMP_DIR = path.resolve(process.cwd(), "temp-uploads");

function ensureTempDir(): void {
  if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Extract the file extension from a data URL or filename.
 */
function getExtension(dataUrlOrName: string): string {
  // Try data URL MIME type first
  const mimeMatch = dataUrlOrName.match(/^data:([^;]+);/);
  if (mimeMatch) {
    const mime = mimeMatch[1];
    const mimeMap: Record<string, string> = {
      "application/pdf": ".pdf",
      "application/msword": ".doc",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/gif": ".gif",
      "text/plain": ".txt",
    };
    return mimeMap[mime] || ".bin";
  }
  // Try file extension
  const ext = path.extname(dataUrlOrName);
  if (ext) return ext;
  return ".bin";
}

/**
 * Decode a base64 data URL to a buffer.
 * Supports both: "data:application/pdf;base64,XXXX" and raw base64.
 */
function decodeBase64DataUrl(dataUrl: string): { buffer: Buffer; mimeType: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return {
      mimeType: match[1],
      buffer: Buffer.from(match[2], "base64"),
    };
  }
  // Treat as raw base64
  return {
    mimeType: "application/octet-stream",
    buffer: Buffer.from(dataUrl, "base64"),
  };
}

/**
 * Write a buffer to a temp file and return the path.
 */
function writeTempFile(buffer: Buffer, ext: string): string {
  ensureTempDir();
  const filename = `${crypto.randomUUID()}${ext}`;
  const filePath = path.join(TEMP_DIR, filename);
  fs.writeFileSync(filePath, buffer);
  return filePath;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Save base64-encoded files from the client to temp files on the server.
 *
 * Accepts a map of category → base64 data URL (or array of data URLs for certificates).
 * Returns a LocalFilePaths map with filesystem paths.
 *
 * @param filesMap - Map of file categories to base64 data URLs
 * @returns LocalFilePaths with actual filesystem paths
 */
export function saveBase64Files(
  filesMap: Record<string, string | string[]>,
): LocalFilePaths {
  const result: LocalFilePaths = {};

  for (const [key, value] of Object.entries(filesMap)) {
    if (key === "certificates" && Array.isArray(value)) {
      const paths: string[] = [];
      for (const dataUrl of value) {
        try {
          const { buffer } = decodeBase64DataUrl(dataUrl);
          const ext = getExtension(dataUrl);
          paths.push(writeTempFile(buffer, ext));
        } catch (err) {
          logger.error(`[file-upload] Failed to decode certificate:`, err);
        }
      }
      if (paths.length > 0) result.certificates = paths;
    } else if (typeof value === "string") {
      try {
        const { buffer } = decodeBase64DataUrl(value);
        const ext = getExtension(value);
        result[key] = writeTempFile(buffer, ext);
      } catch (err) {
        logger.error(`[file-upload] Failed to decode ${key}:`, err);
      }
    }
  }

  // Also populate 'documents' from certificates for compatibility
  if (result.certificates && !result.documents) {
    result.documents = result.certificates;
  }

  return result;
}

/**
 * Delete temp files created by saveBase64Files.
 * Call this after the auto-fill / submit operation completes.
 */
export function cleanupTempFiles(files: LocalFilePaths): void {
  const allPaths = new Set<string>();

  for (const value of Object.values(files)) {
    if (Array.isArray(value)) {
      value.forEach((p) => allPaths.add(p));
    } else if (typeof value === "string") {
      allPaths.add(value);
    }
  }

  for (const filePath of allPaths) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (err) {
      logger.warn(`[file-upload] Failed to clean up ${filePath}:`, err);
    }
  }
}

/**
 * Clean up ALL files in the temp directory.
 * Useful for periodic maintenance.
 */
export function cleanupAllTempFiles(): void {
  if (!fs.existsSync(TEMP_DIR)) return;
  try {
    const files = fs.readdirSync(TEMP_DIR);
    for (const file of files) {
      const filePath = path.join(TEMP_DIR, file);
      try {
        fs.unlinkSync(filePath);
      } catch { /* skip */ }
    }
  } catch { /* skip */ }
}

/**
 * Get the temp directory path.
 */
export function getTempDir(): string {
  return TEMP_DIR;
}
