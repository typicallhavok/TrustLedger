// Client-side AES-256-GCM. Sealed layout: [16 salt][12 iv][ciphertext]

export async function sha256(data: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 310_000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encrypt(data: BufferSource, password: string): Promise<Uint8Array<ArrayBuffer>> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await deriveKey(password, salt), data);

  const sealed = new Uint8Array(28 + body.byteLength);
  sealed.set(salt, 0);
  sealed.set(iv, 16);
  sealed.set(new Uint8Array(body), 28);
  return sealed;
}

export async function decrypt(sealed: Uint8Array<ArrayBuffer>, password: string): Promise<ArrayBuffer> {
  const key = await deriveKey(password, sealed.slice(0, 16));
  try {
    return await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.slice(16, 28) }, key, sealed.slice(28));
  } catch {
    throw new Error("Wrong password or damaged file");
  }
}
