const DB_NAME = "trail-pins";
const STORE = "keys";
const KEY_ID = "dpop";

interface StoredKey {
  readonly privateKey: CryptoKey;
  readonly publicJwk: JsonWebKey;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open Trail Pins keys."));
  });
}

async function readKey(): Promise<StoredKey | null> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(KEY_ID);
    request.onsuccess = () => resolve((request.result as StoredKey | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error("Could not read the DPoP key."));
  });
}

async function writeKey(value: StoredKey): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, KEY_ID);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not store the DPoP key."));
  });
}

export async function clearDpopKey(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(KEY_ID);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not clear the DPoP key."));
  });
}

async function loadOrCreateKey(): Promise<StoredKey> {
  const existing = await readKey();
  if (existing !== null) return existing;
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
    "verify",
  ]);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const stored = { privateKey: pair.privateKey, publicJwk };
  await writeKey(stored);
  return stored;
}

function base64Url(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (const byte of view) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function encodeJson(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function normalizeHtu(url: string): string {
  const parsed = new URL(url);
  parsed.hash = "";
  parsed.search = "";
  return parsed.toString();
}

async function sha256Base64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return base64Url(digest);
}

export async function createDpopProof(input: {
  readonly method: string;
  readonly url: string;
  readonly accessToken?: string;
}): Promise<string> {
  const key = await loadOrCreateKey();
  const header = encodeJson({
    typ: "dpop+jwt",
    alg: "ES256",
    jwk: {
      kty: key.publicJwk.kty,
      crv: key.publicJwk.crv,
      x: key.publicJwk.x,
      y: key.publicJwk.y,
    },
  });
  const payload = encodeJson({
    htm: input.method.toUpperCase(),
    htu: normalizeHtu(input.url),
    jti: crypto.randomUUID(),
    iat: Math.floor(Date.now() / 1000),
    ...(input.accessToken === undefined ? {} : { ath: await sha256Base64Url(input.accessToken) }),
  });
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key.privateKey,
    new TextEncoder().encode(`${header}.${payload}`),
  );
  return `${header}.${payload}.${base64Url(signature)}`;
}
