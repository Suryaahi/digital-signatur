import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";

function getMasterEncryptionKey(): Buffer {
  const secret = process.env.KEY_ENCRYPTION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("KEY_ENCRYPTION_SECRET environment variable is missing or too short.");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export interface RsaKeyPair {
  publicKey: string;
  privateKey: string;
}

/**
 * Generates an RSA-2048 key pair in PEM format (SPKI public, PKCS#8 private).
 */
export function generateRsaKeyPair(): RsaKeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: "spki",
      format: "pem",
    },
    privateKeyEncoding: {
      type: "pkcs8",
      format: "pem",
    },
  });

  return { publicKey, privateKey };
}

/**
 * Encrypts a PEM private key using AES-256-GCM before storing in database.
 * Format: ivHex:authTagHex:ciphertextHex
 */
export function encryptPrivateKey(privateKeyPem: string): string {
  const key = getMasterEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(privateKeyPem, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts an AES-256-GCM encrypted private key back to PEM format.
 */
export function decryptPrivateKey(encryptedPayload: string): string {
  const parts = encryptedPayload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted private key format.");
  }

  const [ivHex, authTagHex, ciphertextHex] = parts;
  const key = getMasterEncryptionKey();
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const ciphertext = Buffer.from(ciphertextHex, "hex");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}

/**
 * Computes SHA-256 hex digest of a file buffer.
 */
export function computeSha256(data: Buffer | Uint8Array): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

/**
 * Signs file bytes using RSA-SHA256 with the signer's private key (Base64 output).
 */
export function signPdfBytes(data: Buffer | Uint8Array, privateKeyPem: string): string {
  const signature = crypto.sign("RSA-SHA256", Buffer.from(data), privateKeyPem);
  return signature.toString("base64");
}

/**
 * Verifies RSA-SHA256 signature against file bytes using the signer's public key.
 */
export function verifyPdfBytesSignature(
  data: Buffer | Uint8Array,
  signatureBase64: string,
  publicKeyPem: string
): boolean {
  try {
    const signatureBuf = Buffer.from(signatureBase64, "base64");
    return crypto.verify(
      "RSA-SHA256",
      Buffer.from(data),
      publicKeyPem,
      signatureBuf
    );
  } catch {
    return false;
  }
}
