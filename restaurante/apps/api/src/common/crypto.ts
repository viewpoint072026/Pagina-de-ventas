import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

/** Token aleatorio de alta entropía, apto para URL. */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/** Los tokens aleatorios se guardan con SHA-256 (no hace falta argon2: no son contraseñas). */
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export function safeEqualHex(a: string, b: string) {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Código corto legible (sin 0/O ni 1/I): para inscripciones y tarjetas de regalo. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function readableCode(length: number) {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/**
 * Enlace privado sin guardar nada: HMAC del identificador con el secreto de la API. Sirve para
 * ver o cancelar una inscripción o una compra sin cuenta, y se puede volver a generar para un correo.
 */
export const signedToken = (secret: string, purpose: string, id: string) => createHmac("sha256", secret).update(`${purpose}:${id}`).digest("base64url");

export function verifySignedToken(secret: string, purpose: string, id: string, token: string) {
  const a = Buffer.from(signedToken(secret, purpose, id));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
