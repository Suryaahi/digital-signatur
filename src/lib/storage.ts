import { createClient } from "@supabase/supabase-js";
import fs from "fs/promises";
import path from "path";

const STORAGE_ROOT = path.resolve(process.cwd(), "storage");
const UPLOADS_DIR = path.join(STORAGE_ROOT, "uploads");
const SIGNED_DIR = path.join(STORAGE_ROOT, "signed");

function getSupabaseStorageConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "dokumen";

  if (url && serviceKey) {
    return {
      client: createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
      bucket,
    };
  }

  if (process.env.VERCEL) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di Vercel."
    );
  }

  return null;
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
  if (getSupabaseStorageConfig()) return;
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(SIGNED_DIR, { recursive: true });
}

export async function saveOriginalPdf(
  documentId: string,
  bytes: Buffer
): Promise<string> {
  const objectKey = `uploads/${documentId}.pdf`;
  const supabase = getSupabaseStorageConfig();

  if (supabase) {
    const { error } = await supabase.client.storage
      .from(supabase.bucket)
      .upload(objectKey, bytes, {
        contentType: "application/pdf",
        upsert: true,
      });
    if (error) {
      throw new Error(`Supabase Storage upload gagal: ${error.message}`);
    }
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
  const supabase = getSupabaseStorageConfig();

  if (supabase) {
    const { error } = await supabase.client.storage
      .from(supabase.bucket)
      .upload(objectKey, Buffer.from(bytes), {
        contentType: "application/pdf",
        upsert: true,
      });
    if (error) {
      throw new Error(`Supabase Storage signed upload gagal: ${error.message}`);
    }
    return objectKey;
  }

  await ensureStorageDirs();
  await fs.writeFile(resolveSafeLocalPath(objectKey), bytes);
  return objectKey;
}

export async function readStorageFile(relativePath: string): Promise<Buffer> {
  const objectKey = normalizeObjectKey(relativePath);
  const supabase = getSupabaseStorageConfig();

  if (supabase) {
    const { data, error } = await supabase.client.storage
      .from(supabase.bucket)
      .download(objectKey);
    if (error || !data) {
      throw new Error(
        `Supabase Storage download gagal: ${error?.message ?? "File tidak ditemukan"}`
      );
    }
    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  return fs.readFile(resolveSafeLocalPath(objectKey));
}

export async function deleteStorageFile(
  relativePath: string | null
): Promise<void> {
  if (!relativePath) return;
  const objectKey = normalizeObjectKey(relativePath);
  const supabase = getSupabaseStorageConfig();

  if (supabase) {
    await supabase.client.storage.from(supabase.bucket).remove([objectKey]);
    return;
  }

  try {
    await fs.unlink(resolveSafeLocalPath(objectKey));
  } catch {
    // Ignore missing file errors on cleanup
  }
}
