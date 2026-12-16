import fs from "fs/promises";
import path from "path";

const STORAGE_ROOT = path.resolve(process.cwd(), "storage");
const UPLOADS_DIR = path.join(STORAGE_ROOT, "uploads");
const SIGNED_DIR = path.join(STORAGE_ROOT, "signed");

export async function ensureStorageDirs(): Promise<void> {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(SIGNED_DIR, { recursive: true });
}

function resolveSafePath(relativePath: string): string {
  const resolved = path.resolve(STORAGE_ROOT, relativePath);
  if (!resolved.startsWith(STORAGE_ROOT + path.sep)) {
    throw new Error("Invalid storage path.");
  }
  return resolved;
}

export async function saveOriginalPdf(
  documentId: string,
  bytes: Buffer
): Promise<string> {
  await ensureStorageDirs();
  const relPath = path.join("uploads", `${documentId}.pdf`);
  await fs.writeFile(resolveSafePath(relPath), bytes);
  return relPath;
}

export async function saveSignedPdf(
  documentId: string,
  bytes: Uint8Array
): Promise<string> {
  await ensureStorageDirs();
  const relPath = path.join("signed", `${documentId}-signed.pdf`);
  await fs.writeFile(resolveSafePath(relPath), bytes);
  return relPath;
}

export async function readStorageFile(relativePath: string): Promise<Buffer> {
  return fs.readFile(resolveSafePath(relativePath));
}

export async function deleteStorageFile(relativePath: string | null): Promise<void> {
  if (!relativePath) return;
  try {
    await fs.unlink(resolveSafePath(relativePath));
  } catch {
    // Ignore missing file errors on cleanup
  }
}
