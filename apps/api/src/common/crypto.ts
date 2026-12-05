import { createHash, randomBytes, timingSafeEqual } from "crypto";

/** Token aleatorio de alta entropía, apto para URL. */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/** Los tokens aleatorios se guardan con SHA-256 (no hace falta argon2: no son contraseñas). */
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export function safeEqualHex(a: string, b: string) {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
