/**
 * Verschlüsselt kleine JSON-Werte für Cookies (Sitzung, Zustand des OAuth-Ablaufs) mit AES-256-GCM. Der Schlüssel
 * kommt per HKDF aus SESSION_SECRET, je Zweck ein eigener (`purpose`), damit sich ein Cookie nicht als das andere
 * ausgeben lässt. GCM erkennt jede Änderung; ein verändertes, abgelaufenes oder fremdes Cookie ergibt null.
 */

const VERSION = "v1";
const encoder = new TextEncoder();

async function keyFor(secret: string, purpose: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", encoder.encode(secret), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: encoder.encode("verzweigt"), info: encoder.encode(purpose) },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

/** Verschlüsselt `value` als Text für ein Cookie: v1.<iv>.<ciphertext>, beides base64url */
export async function seal(value: unknown, secret: string, purpose: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(secret, purpose);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(JSON.stringify(value)));
  return `${VERSION}.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(data))}`;
}

/** Entschlüsselt, was `seal` mit demselben Geheimnis und Zweck erzeugt hat; sonst null */
export async function unseal<T>(text: string | undefined, secret: string, purpose: string): Promise<T | null> {
  const [version, ivText, dataText, ...rest] = (text ?? "").split(".");
  if (version !== VERSION || !ivText || !dataText || rest.length > 0) return null;
  const iv = fromBase64Url(ivText);
  const data = fromBase64Url(dataText);
  if (!iv || !data || iv.length !== 12) return null;
  try {
    const key = await keyFor(secret, purpose);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    return JSON.parse(new TextDecoder().decode(plain)) as T;
  } catch {
    return null;
  }
}
