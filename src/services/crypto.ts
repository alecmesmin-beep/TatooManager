import { invariant } from "../domain/ledger";
export const utf8 = new TextEncoder();
export const iterations = 600_000;
export const random = (size: number) =>
  crypto.getRandomValues(new Uint8Array(size));
export function validatePhrase(secret: string, repeat: string) {
  invariant(secret === repeat, "Les deux phrases diffèrent.");
  invariant(
    secret.trim().length >= 15 && secret.length <= 512,
    "Utilisez une phrase unique de 15 à 512 caractères.",
  );
}
async function material(secret: string) {
  invariant(secret.length > 0 && secret.length <= 512, "Phrase requise.");
  return crypto.subtle.importKey("raw", utf8.encode(secret), "PBKDF2", false, [
    "deriveKey",
    "deriveBits",
  ]);
}
function params(salt: Uint8Array<ArrayBuffer>) {
  return { name: "PBKDF2", hash: "SHA-256", iterations, salt };
}
export async function verifier(secret: string, salt: Uint8Array<ArrayBuffer>) {
  return new Uint8Array(
    await crypto.subtle.deriveBits(params(salt), await material(secret), 256),
  );
}
async function key(secret: string, salt: Uint8Array<ArrayBuffer>) {
  return crypto.subtle.deriveKey(
    params(salt),
    await material(secret),
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
const magic = utf8.encode("TMBAK");
const headerBytes = 34;
export const limit = 64 * 1024 * 1024;
export async function seal(plain: ArrayBuffer, secret: string) {
  const salt = random(16),
    iv = random(12);
  const header = new Uint8Array([...magic, 1, ...salt, ...iv]);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: header },
    await key(secret, salt),
    plain,
  );
  return new Blob([header, cipher], { type: "application/octet-stream" });
}
export async function unseal(file: Blob, secret: string) {
  invariant(
    file.size > headerBytes + 16 && file.size <= limit,
    "Taille invalide ou supérieure à 64 Mio.",
  );
  const header = new Uint8Array(await file.slice(0, headerBytes).arrayBuffer());
  invariant(
    magic.every((b, i) => header[i] === b),
    "Format TatooManager attendu.",
  );
  invariant(header[5] === 1, "Version de fichier incompatible.");
  const aes = await key(secret, header.slice(6, 22));
  const cipher = await file.slice(headerBytes).arrayBuffer();
  try {
    return await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: header.slice(22), additionalData: header },
      aes,
      cipher,
    );
  } catch {
    throw new Error("Phrase incorrecte ou fichier endommagé.");
  }
}
