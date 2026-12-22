import { del, get, put } from "@vercel/blob";
import fs from "fs/promises";
import path from "path";

const STORAGE_ROOT = path.resolve(process.cwd(), "storage");
const UPLOADS_DIR = path.join(STORAGE_ROOT, "uploads");
const SIGNED_DIR = path.join(STORAGE_ROOT, "signed");

function shouldUseVercelBlob(): boolean {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return true;
  }
  if (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID) {
    return true;
  }
  if (process.env.VERCEL) {
    throw new Error(
      "Vercel Blob belum terkonfigurasi (BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID tidak ditemukan)."
    );
  }
  return false;
}

function normalizeObjectKey(relativePath: string): string {
  return relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
}

function resolveSafeLocalPath(relativePath: string): string {
  const resolved = path.resolve(STORAGE_ROOT, normalizeObjectKey(relativePath));
  if (!resolved.startsWith(STORAGE_ROOT + path.sep)) {
    throw new Error("Invalid storage path.");
  }
  return resolved;
}

export async function ensureStorageDirs(): Promise<void> {
  if (shouldUseVercelBlob()) return;
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(SIGNED_DIR, { recursive: true });
}

export async function saveOriginalPdf(
  documentId: string,
  bytes: Buffer
): Promise<string> {
  const objectKey = `uploads/${documentId}.pdf`;

  if (shouldUseVercelBlob()) {
    await put(objectKey, bytes, {
      access: "private",
      contentType: "application/pdf",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return objectKey;
  }

  await ensureStorageDirs();
  await fs.writeFile(resolveSafeLocalPath(objectKey), bytes);
  return objectKey;
}

export async function saveSignedPdf(
  documentId: string,
  bytes: Uint8Array
): Promise<string> {
  const objectKey = `signed/${documentId}-signed.pdf`;

  if (shouldUseVercelBlob()) {
    await put(objectKey, Buffer.from(bytes), {
      access: "private",
      contentType: "application/pdf",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return objectKey;
  }

  await ensureStorageDirs();
  await fs.writeFile(resolveSafeLocalPath(objectKey), bytes);
  return objectKey;
}

export async function readStorageFile(relativePath: string): Promise<Buffer> {
  const objectKey = normalizeObjectKey(relativePath);

  if (shouldUseVercelBlob()) {
    const result = await get(objectKey, {
      access: "private",
      useCache: false,
    });
    if (!result || result.statusCode !== 200 || !result.stream) {
      throw new Error("File PDF tidak ditemukan di Vercel Blob.");
    }
    const arrayBuffer = await new Response(result.stream).arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  return fs.readFile(resolveSafeLocalPath(objectKey));
}

export async function deleteStorageFile(
  relativePath: string | null
): Promise<void> {
  if (!relativePath) return;
  const objectKey = normalizeObjectKey(relativePath);

  if (shouldUseVercelBlob()) {
    try {
      await del(objectKey);
    } catch {
      // Ignore missing blob errors on cleanup
    }
    return;
  }

  try {
    await fs.unlink(resolveSafeLocalPath(objectKey));
  } catch {
    // Ignore missing file errors on cleanup
  }
}
