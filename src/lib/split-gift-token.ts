import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function getEncryptionKey() {
  const secret = process.env.COASTAL_GIFT_LINK_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("COASTAL_GIFT_LINK_SECRET must be set to at least 32 characters.");
  }
  return createHash("sha256").update(secret).digest();
}

export function hashGiftToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createGiftToken() {
  const token = randomBytes(32).toString("base64url");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const encrypted = [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
  return { token, tokenHash: hashGiftToken(token), tokenEncrypted: encrypted };
}

export function decryptGiftToken(encrypted: string) {
  const [encodedIv, encodedTag, encodedCiphertext] = encrypted.split(".");
  if (!encodedIv || !encodedTag || !encodedCiphertext) {
    throw new Error("The stored gift link is invalid.");
  }
  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(encodedIv, "base64url"));
  decipher.setAuthTag(Buffer.from(encodedTag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encodedCiphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
