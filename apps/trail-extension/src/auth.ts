import { clearDpopKey, createDpopProof } from "./dpop";

const STORAGE_KEY = "trailPinsSession";
const CLIENT_LABEL = "Trail Pins (Chrome)";
const GRANT = "urn:ietf:params:oauth:grant-type:token-exchange";
const BOOTSTRAP = "urn:t3:params:oauth:token-type:environment-bootstrap";
const ACCESS = "urn:ietf:params:oauth:token-type:access_token";
const SCOPES = "orchestration:read orchestration:operate";

export interface TrailPinsSession {
  readonly serverUrl: string;
  readonly accessToken: string;
  readonly expiresAt: number;
  readonly environmentId: string;
}

export class TrailPinsAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TrailPinsAuthError";
  }
}

async function restrictStorage(): Promise<void> {
  await chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
}

export async function readSession(): Promise<TrailPinsSession | null> {
  await restrictStorage();
  const raw = await chrome.storage.local.get(STORAGE_KEY);
  const value = raw[STORAGE_KEY];
  if (typeof value !== "object" || value === null) return null;
  const session = value as Partial<TrailPinsSession>;
  if (
    typeof session.serverUrl !== "string" ||
    typeof session.accessToken !== "string" ||
    typeof session.expiresAt !== "number" ||
    typeof session.environmentId !== "string"
  ) {
    return null;
  }
  return session as TrailPinsSession;
}

async function writeSession(session: TrailPinsSession): Promise<void> {
  await restrictStorage();
  await chrome.storage.local.set({ [STORAGE_KEY]: session });
}

export async function clearSession(): Promise<void> {
  await restrictStorage();
  await chrome.storage.local.remove(STORAGE_KEY);
  await clearDpopKey();
}

/** A full pairing link, or a bare code from Trail plus the address Trail answers on. */
export function pairingLinkFor(input: string, address: string): string {
  const trimmed = input.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  const base = (address.trim() || "http://127.0.0.1:3773").replace(/\/+$/, "");
  return `${base}/pair#token=${encodeURIComponent(trimmed)}`;
}

function parsePairingLink(link: string): { origin: string; token: string } {
  const url = new URL(link.trim());
  const token = new URLSearchParams(url.hash.replace(/^#/, "")).get("token");
  if (token === null || token.trim() === "") {
    throw new TrailPinsAuthError("That pairing link has no token.");
  }
  return { origin: url.origin, token };
}

async function readEnvironmentId(origin: string): Promise<string> {
  const response = await fetch(`${origin}/.well-known/t3/environment`);
  if (!response.ok) throw new TrailPinsAuthError("Trail did not answer on that address.");
  const body = (await response.json()) as { environmentId?: unknown };
  if (typeof body.environmentId !== "string" || body.environmentId.trim() === "") {
    throw new TrailPinsAuthError("Trail did not return an environment id.");
  }
  return body.environmentId;
}

async function exchange(
  origin: string,
  body: URLSearchParams,
): Promise<{
  accessToken: string;
  expiresAt: number;
}> {
  const url = `${origin}/oauth/token`;
  const proof = await createDpopProof({ method: "POST", url });
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      dpop: proof,
    },
    body,
  });
  if (!response.ok) {
    throw new TrailPinsAuthError("Trail rejected the pairing request.");
  }
  const result = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof result.access_token !== "string") {
    throw new TrailPinsAuthError("Trail did not return an access token.");
  }
  const expiresIn = typeof result.expires_in === "number" ? result.expires_in : 3600;
  return { accessToken: result.access_token, expiresAt: Date.now() + expiresIn * 1000 };
}

export async function pairWithLink(link: string): Promise<TrailPinsSession> {
  const parsed = parsePairingLink(link);
  const environmentId = await readEnvironmentId(parsed.origin);
  const body = new URLSearchParams({
    grant_type: GRANT,
    subject_token: parsed.token,
    subject_token_type: BOOTSTRAP,
    requested_token_type: ACCESS,
    scope: SCOPES,
    client_label: CLIENT_LABEL,
    client_device_type: "desktop",
    client_os: navigator.userAgent.includes("Mac") ? "macOS" : "unknown",
  });
  const issued = await exchange(parsed.origin, body);
  const session = {
    serverUrl: parsed.origin,
    accessToken: issued.accessToken,
    expiresAt: issued.expiresAt,
    environmentId,
  };
  await writeSession(session);
  return session;
}

async function renew(session: TrailPinsSession): Promise<TrailPinsSession> {
  const body = new URLSearchParams({
    grant_type: GRANT,
    subject_token: session.accessToken,
    subject_token_type: ACCESS,
    requested_token_type: ACCESS,
  });
  const url = `${session.serverUrl}/oauth/token`;
  const proof = await createDpopProof({
    method: "POST",
    url,
    accessToken: session.accessToken,
  });
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      dpop: proof,
    },
    body,
  });
  if (!response.ok) throw new TrailPinsAuthError("Trail could not renew this session.");
  const result = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof result.access_token !== "string") {
    throw new TrailPinsAuthError("Trail did not return a renewed token.");
  }
  const expiresIn = typeof result.expires_in === "number" ? result.expires_in : 3600;
  const next = {
    ...session,
    accessToken: result.access_token,
    expiresAt: Date.now() + expiresIn * 1000,
  };
  await writeSession(next);
  return next;
}

async function originAnswers(origin: string, environmentId: string): Promise<boolean> {
  try {
    return (await readEnvironmentId(origin)) === environmentId;
  } catch {
    return false;
  }
}

async function recoverOrigin(session: TrailPinsSession): Promise<TrailPinsSession> {
  if (await originAnswers(session.serverUrl, session.environmentId)) return session;
  const url = new URL(session.serverUrl);
  const port = Number.parseInt(url.port || (url.protocol === "https:" ? "443" : "80"), 10);
  for (let offset = 1; offset <= 12; offset += 1) {
    for (const candidatePort of [port - offset, port + offset]) {
      if (candidatePort <= 0) continue;
      const origin = `${url.protocol}//${url.hostname}:${candidatePort}`;
      if (await originAnswers(origin, session.environmentId)) {
        const next = { ...session, serverUrl: origin };
        await writeSession(next);
        return next;
      }
    }
  }
  throw new TrailPinsAuthError("Trail is not answering. Open Trail and try again.");
}

export async function requireSession(): Promise<TrailPinsSession> {
  const stored = await readSession();
  if (stored === null) throw new TrailPinsAuthError("Pair with Trail first.");
  const reachable = await recoverOrigin(stored);
  if (reachable.expiresAt - Date.now() > 60_000) return reachable;
  return await renew(reachable);
}

export async function authorizedFetch(
  path: string,
  init: RequestInit & { readonly method: string },
): Promise<Response> {
  const session = await requireSession();
  const url = `${session.serverUrl}${path}`;
  const proof = await createDpopProof({
    method: init.method,
    url,
    accessToken: session.accessToken,
  });
  const headers = new Headers(init.headers);
  headers.set("authorization", `DPoP ${session.accessToken}`);
  headers.set("dpop", proof);
  return await fetch(url, { ...init, headers });
}
